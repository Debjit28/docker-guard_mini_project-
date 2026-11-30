#!/usr/bin/env python3
"""DockerGuard local Trivy scanner.

Runs Trivy on your own machine, parses its JSON output and uploads the result to
the DockerGuard API. The API never executes Trivy.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import shlex
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from urllib.parse import urlparse
from pathlib import Path
from typing import Any

IMAGE_PATTERN = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._/:@-]{0,254}$")
DIGEST_PATTERN = re.compile(r"^.+@sha256:[a-f0-9]{64}$")
SEVERITIES = {"CRITICAL", "HIGH", "MEDIUM", "LOW", "UNKNOWN"}


class ScannerError(Exception):
    """A user-facing scanner error."""


def load_env_file(path: Path) -> None:
    if not path.is_file():
        return

    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#"):
            continue
        if line.startswith("export "):
            line = line[len("export ") :]
        if "=" not in line:
            continue

        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = value


def validate_image(image: str) -> str:
    value = image.strip()
    if not value or not IMAGE_PATTERN.fullmatch(value):
        raise ScannerError(
            "Invalid image name. Use letters, digits, '.', '_', '/', ':', '@' or '-' only."
        )
    if ".." in value or "//" in value:
        raise ScannerError("Invalid image name. Path traversal sequences are not allowed.")
    if "@" in value and not DIGEST_PATTERN.fullmatch(value):
        raise ScannerError("Invalid digest. Only @sha256:<64 hex characters> is supported.")
    return value


def is_authorized(image: str, prefixes: list[str]) -> bool:
    for prefix in prefixes:
        prefix = prefix.strip()
        if not prefix:
            continue
        if image == prefix or image.startswith(prefix + "/") or image.startswith(prefix + ":"):
            return True
        if image.startswith(prefix + "@") or (prefix.endswith("/") and image.startswith(prefix)):
            return True
    return False


def clean_text(value: Any, fallback: str, limit: int) -> str:
    text = str(value).strip() if value is not None else ""
    return (text or fallback)[:limit]


def clean_identifier(value: Any, fallback: str, limit: int) -> str:
    text = clean_text(value, fallback, limit)
    return re.sub(r"[^A-Za-z0-9._:-]+", "-", text).strip("-") or fallback


def format_timeout(seconds: int) -> str:
    if seconds >= 60 and seconds % 60 == 0:
        return f"{seconds // 60}m"
    return f"{seconds}s"


def parse_trivy_json(path: Path) -> list[dict[str, Any]]:
    try:
        with path.open("r", encoding="utf-8") as handle:
            document = json.load(handle)
    except (OSError, json.JSONDecodeError) as exc:
        raise ScannerError(f"Could not read Trivy JSON output: {exc}") from exc

    if not isinstance(document, dict):
        raise ScannerError("Trivy JSON output must be an object.")

    results = document.get("Results") or []
    if not isinstance(results, list):
        raise ScannerError("Trivy JSON 'Results' field must be an array.")

    findings: list[dict[str, Any]] = []
    seen: set[tuple[str, str, str, str]] = set()

    for result in results:
        if not isinstance(result, dict):
            continue
        vulnerabilities = result.get("Vulnerabilities") or []
        if not isinstance(vulnerabilities, list):
            continue

        for item in vulnerabilities:
            if not isinstance(item, dict):
                continue

            vulnerability_id = clean_identifier(
                item.get("VulnerabilityID"), "UNKNOWN-FINDING", 80
            )
            package_name = clean_identifier(item.get("PkgName"), "unknown-package", 200)
            installed_version = clean_text(item.get("InstalledVersion"), "unknown", 200)
            fixed_version_raw = item.get("FixedVersion")
            fixed_version = (
                clean_text(fixed_version_raw, "", 200) if fixed_version_raw else None
            ) or None

            severity = str(item.get("Severity") or "UNKNOWN").upper()
            if severity not in SEVERITIES:
                severity = "UNKNOWN"

            primary_url_raw = item.get("PrimaryURL")
            primary_url = (
                clean_text(primary_url_raw, "", 500) if primary_url_raw else None
            ) or None
            if primary_url and not primary_url.startswith(("https://", "http://")):
                primary_url = None

            key = (vulnerability_id, package_name, installed_version, fixed_version or "")
            if key in seen:
                continue
            seen.add(key)

            findings.append(
                {
                    "id": vulnerability_id[:80],
                    "vulnerabilityId": vulnerability_id,
                    "packageName": package_name,
                    "installedVersion": installed_version,
                    "fixedVersion": fixed_version,
                    "severity": severity,
                    "title": clean_text(item.get("Title"), "", 500) or None,
                    "description": clean_text(item.get("Description"), "", 4000) or None,
                    "primaryUrl": primary_url,
                }
            )

    return findings


def detect_trivy_version(trivy_binary: str) -> str:
    try:
        completed = subprocess.run(
            [trivy_binary, "--version"],
            capture_output=True,
            text=True,
            timeout=10,
            check=False,
        )
    except (OSError, subprocess.SubprocessError):
        return "Trivy (version unknown)"

    first_line = completed.stdout.splitlines()[0] if completed.stdout else ""
    return clean_text(first_line, "Trivy (version unknown)", 80)


def run_trivy(
    image: str,
    timeout_seconds: int,
    trivy_binary: str | None,
    save_json: Path | None,
) -> tuple[list[dict[str, Any]], float, str]:
    binary = trivy_binary or shutil.which("trivy")
    if not binary:
        raise ScannerError(
            "Trivy was not found. Install it with: winget install --id AquaSecurity.Trivy -e"
        )

    with tempfile.TemporaryDirectory(prefix="dockerguard-") as temp_dir:
        output_path = Path(temp_dir) / "trivy.json"
        command = [
            binary,
            "image",
            "--format",
            "json",
            "--output",
            str(output_path),
            "--timeout",
            format_timeout(timeout_seconds),
            "--scanners",
            "vuln",
            image,
        ]

        print(f"Running: {shlex.join(command)}")
        started = time.monotonic()
        try:
            completed = subprocess.run(
                command,
                capture_output=True,
                text=True,
                timeout=timeout_seconds + 30,
                check=False,
            )
        except subprocess.TimeoutExpired as exc:
            raise ScannerError(
                f"Trivy timed out after {timeout_seconds + 30} seconds. Increase --timeout or check network access."
            ) from exc
        except OSError as exc:
            raise ScannerError(f"Could not start Trivy: {exc}") from exc

        duration = time.monotonic() - started

        if completed.returncode != 0:
            details = clean_text(completed.stderr, "No error details provided.", 1200)
            raise ScannerError(f"Trivy exited with code {completed.returncode}: {details}")

        if not output_path.is_file():
            raise ScannerError("Trivy did not create a JSON output file.")

        if save_json is not None:
            try:
                save_json.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(output_path, save_json)
                print(f"Raw Trivy JSON saved to: {save_json}")
            except OSError as exc:
                raise ScannerError(f"Could not save raw JSON: {exc}") from exc

        findings = parse_trivy_json(output_path)

    return findings, duration, detect_trivy_version(binary)


def build_payload(
    image: str,
    findings: list[dict[str, Any]],
    duration: float,
    tool_version: str,
) -> dict[str, Any]:
    return {
        "imageName": image,
        "scannedAt": datetime.now(timezone.utc).isoformat(),
        "durationSeconds": round(duration, 2),
        "toolVersion": tool_version,
        "vulnerabilities": findings,
    }


def print_summary(findings: list[dict[str, Any]]) -> None:
    counts = {severity: 0 for severity in SEVERITIES}
    for item in findings:
        counts[item["severity"]] = counts[item["severity"]] + 1

    print("Findings by severity:")
    for severity in ("CRITICAL", "HIGH", "MEDIUM", "LOW", "UNKNOWN"):
        print(f"  {severity:<8} {counts[severity]}")
    print(f"  TOTAL    {len(findings)}")


def normalize_api_url(api_url: str) -> str:
    value = api_url.strip().rstrip("/")
    parsed = urlparse(value)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        raise ScannerError("API URL must start with http:// or https://")
    # Local loopback is always allowed. DOCKERGUARD_INSECURE_API_HOSTS is a
    # narrow opt-in for internal Compose hostnames only; it must never be set
    # on a public deployment because the bearer token would cross an
    # unencrypted network. The default behaviour is unchanged.
    plain_http_hosts = {"localhost", "127.0.0.1", "::1"}
    for host in os.environ.get("DOCKERGUARD_INSECURE_API_HOSTS", "").split(","):
        host = host.strip().lower()
        if host:
            plain_http_hosts.add(host)
    if parsed.scheme != "https" and (parsed.hostname or "").lower() not in plain_http_hosts:
        raise ScannerError("A deployed API URL must use https:// so the bearer token is protected in transit.")
    if parsed.path in {"", "/"}:
        return f"{value}/api/scans"
    if not value.endswith("/api/scans"):
        print("WARNING: the API URL does not end with /api/scans.", file=sys.stderr)
    return value


def upload_payload(api_url: str, token: str, payload: dict[str, Any]) -> dict[str, Any]:
    api_url = normalize_api_url(api_url)
    body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    request = urllib.request.Request(
        api_url,
        data=body,
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
            "Accept": "application/json",
            "User-Agent": "DockerGuard-Scanner/1.0",
        },
        method="POST",
    )

    last_error = ""
    for attempt in range(2):
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                response_body = response.read().decode("utf-8", errors="replace")
                return json.loads(response_body) if response_body else {}
        except urllib.error.HTTPError as exc:
            details = exc.read().decode("utf-8", errors="replace")[:1000]
            last_error = f"HTTP {exc.code}: {details}"
            if exc.code not in {500, 502, 503, 504}:
                break
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            last_error = str(exc)
        except json.JSONDecodeError as exc:
            last_error = f"The server returned invalid JSON: {exc}"
            break

        if attempt == 0:
            print("Upload failed; retrying once...", file=sys.stderr)

    raise ScannerError(f"Upload failed: {last_error}")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Scan a Docker image locally with Trivy and upload the report to DockerGuard."
    )
    parser.add_argument("--image", required=True, help="Docker image to scan.")
    parser.add_argument(
        "--allow",
        action="append",
        default=None,
        help="Authorized image or prefix; repeat for multiple. Defaults to DOCKERGUARD_ALLOWED_PREFIXES.",
    )
    parser.add_argument("--api-url", help="DockerGuard upload endpoint.")
    parser.add_argument(
        "--token", help="Upload token. Prefer the SCANNER_API_TOKEN environment variable."
    )
    parser.add_argument("--timeout", type=int, default=300, help="Trivy timeout in seconds (default: 300).")
    parser.add_argument("--trivy-binary", help="Full path to the Trivy binary if it is not on PATH.")
    parser.add_argument("--save-json", type=Path, help="Copy the raw Trivy JSON to this file.")
    parser.add_argument("--from-json", type=Path, help="Parse an existing Trivy JSON file instead of running Trivy.")
    parser.add_argument("--dry-run", action="store_true", help="Parse and summarize without uploading.")
    parser.add_argument("--env-file", type=Path, help="Path to a .env file (default: project root .env).")
    return parser.parse_args()


def main() -> int:
    args = parse_args()

    project_root = Path(__file__).resolve().parent.parent
    env_file = args.env_file or (project_root / ".env")
    load_env_file(env_file)

    try:
        image = validate_image(args.image)
        timeout_seconds = int(args.timeout)
        if timeout_seconds < 30 or timeout_seconds > 3600:
            raise ScannerError("--timeout must be between 30 and 3600 seconds.")

        allowed = args.allow
        if allowed is None:
            allowed = os.environ.get("DOCKERGUARD_ALLOWED_PREFIXES", "").split(",")
        allowed = [item.strip() for item in allowed if item and item.strip()]

        if not allowed:
            raise ScannerError(
                "No authorized image prefixes configured. Pass --allow IMAGE or set DOCKERGUARD_ALLOWED_PREFIXES."
            )
        if not is_authorized(image, allowed):
            raise ScannerError(
                f"Refusing to scan '{image}'. It is not in your authorized prefix list: {', '.join(allowed)}"
            )

        print(f"Authorized image: {image}")

        if args.from_json is not None:
            findings = parse_trivy_json(args.from_json)
            duration = 0.0
            tool_version = "manual JSON import"
        else:
            findings, duration, tool_version = run_trivy(
                image, timeout_seconds, args.trivy_binary, args.save_json
            )

        print_summary(findings)
        payload = build_payload(image, findings, duration, tool_version)

        if args.dry_run:
            print("Dry run: parsed successfully. Nothing was uploaded.")
            return 0

        token = (
            args.token
            or os.environ.get("SCANNER_API_TOKEN")
            or os.environ.get("DOCKERGUARD_UPLOAD_TOKEN")
            or os.environ.get("SCAN_UPLOAD_TOKEN", "")
        )
        if not token:
            raise ScannerError(
                "No upload token found. Set SCANNER_API_TOKEN in .env or pass --token."
            )

        api_url = normalize_api_url(
            args.api_url
            or os.environ.get("DOCKERGUARD_API_URL", "http://localhost:3000/api/scans")
        )
        print(f"Uploading parsed report to {api_url} ...")
        response = upload_payload(api_url, token, payload)

        report_url = response.get("reportUrl")
        report_id = response.get("id", "unknown")
        print(f"Upload complete. Saved scan ID: {report_id}")
        if report_url:
            print(f"Report: {api_url.split('/api/scans')[0]}{report_url}")
        return 0
    except ScannerError as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 2
    except KeyboardInterrupt:
        print("ERROR: interrupted by user.", file=sys.stderr)
        return 130
    except Exception as exc:  # noqa: BLE001 - final safety net for a CLI tool
        print(f"UNEXPECTED ERROR: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
