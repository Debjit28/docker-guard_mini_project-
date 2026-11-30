#!/usr/bin/env python3
"""Internal-only build/scan bridge for the local DockerGuard Compose stack.

This service is intentionally NOT published to the host. Only the DockerGuard
web service may call it, using a server-side shared token. It owns the host
Docker socket mount and reuses scanner/scan_image.py for the real Trivy scan
and the existing protected /api/scans upload.
"""

from __future__ import annotations

import hmac
import json
import os
import re
import secrets
import shutil
import subprocess
import sys
import tempfile
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

MAX_BODY_BYTES = 400_000
MAX_DOCKERFILE_BYTES = 256_000
MAX_DOCKERFILE_LINES = 500
BUILD_TIMEOUT_SECONDS = 600
SCAN_TIMEOUT_SECONDS = 600
IMAGE_PATTERN = re.compile(r"^dockerguard-scan:[a-f0-9]{12}$")
SCAN_ID_PATTERN = re.compile(r"Saved scan ID:\s*(\S+)")
FROM_PATTERN = re.compile(r"^\s*FROM\s+", re.IGNORECASE | re.MULTILINE)
SECRET_PATTERN = re.compile(
    r"((?:password|passwd|token|secret|api[_-]?key|access[_-]?key|private[_-]?key)\s*[=:]\s*)\S+",
    re.IGNORECASE,
)

SCANNER_TOKEN = os.environ.get("DOCKERGUARD_SCANNER_TOKEN", "")
TRIVY_BINARY = "/usr/local/bin/trivy"
SCANNER_SCRIPT = "/app/scanner/scan_image.py"


def trivy_version() -> str:
    try:
        completed = subprocess.run(
            [TRIVY_BINARY, "--version"],
            capture_output=True,
            text=True,
            timeout=10,
            check=False,
        )
        return (completed.stdout.splitlines() or ["unknown"])[0][:80]
    except (OSError, subprocess.SubprocessError):
        return "unknown"


TRIVY_VERSION = trivy_version()


def redact(value: str) -> str:
    return SECRET_PATTERN.sub(r"\1[redacted]", value)[:400]


def controlled_error(stdout: str, stderr: str, code: object, timed_out: bool, stage: str) -> str:
    if timed_out:
        return f"{stage} timed out after {BUILD_TIMEOUT_SECONDS if stage == 'Build' else SCAN_TIMEOUT_SECONDS} seconds."
    match = (
        re.search(r"ERROR:[^\r\n]+", stderr)
        or re.search(r"E:\s*(?:Failed to fetch|Unable to fetch)[^\r\n]+", stderr)
        or re.search(r"ERROR:[^\r\n]+", stdout)
    )
    detail = redact(match.group(0)) if match else ""
    suffix = "" if detail else " Check the scanner container logs."
    return f"{stage} failed (exit {code if code is not None else 'unknown'}).{(' ' + detail) if detail else suffix}"


class ScannerHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    server_version = "DockerGuardLocalScanner/1.0"

    def log_message(self, format: str, *args: object) -> None:
        # Request logging stays minimal: never log headers or payloads.
        print("local-scanner: %s - %s" % (self.address_string(), format % args), flush=True)

    def _json(self, status: int, body: dict[str, object]) -> None:
        payload = (json.dumps(body) + "\n").encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(payload)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(payload)

    def _authorized(self) -> bool:
        header = self.headers.get("Authorization", "").split(" ")
        if len(header) != 2 or header[0] != "Bearer" or not SCANNER_TOKEN:
            return False
        return hmac.compare_digest(header[1], SCANNER_TOKEN)

    def do_GET(self) -> None:
        if self.path != "/healthz":
            self._json(404, {"error": "Not found."})
            return
        self._json(200, {"ok": True, "trivy": TRIVY_VERSION})

    def do_POST(self) -> None:
        if self.path != "/scan":
            self._json(404, {"error": "Not found."})
            return
        if not self._authorized():
            self._json(401, {"error": "A valid scanner service token is required."})
            return

        length_header = self.headers.get("Content-Length")
        try:
            length = int(length_header or "0")
        except ValueError:
            self._json(400, {"error": "Invalid Content-Length."})
            return
        if length <= 0 or length > MAX_BODY_BYTES:
            self._json(413, {"error": "The scan request is too large."})
            return

        try:
            body = json.loads(self.rfile.read(length).decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            self._json(400, {"error": "The scan request must be valid JSON."})
            return
        if not isinstance(body, dict) or set(body) - {"dockerfile", "projectName"}:
            self._json(400, {"error": "Unexpected scan request fields."})
            return
        content = body.get("dockerfile")
        if not isinstance(content, str):
            self._json(400, {"error": "A Dockerfile is required."})
            return
        raw = content.encode("utf-8")
        if not raw or len(raw) > MAX_DOCKERFILE_BYTES or b"\0" in raw:
            self._json(413, {"error": "The uploaded Dockerfile is too large or invalid."})
            return
        if len(content.split("\n")) > MAX_DOCKERFILE_LINES or not FROM_PATTERN.search(content):
            self._json(400, {"error": "The Dockerfile needs FROM and at most 500 lines."})
            return

        self._run_scan(content)

    def _event(self, event: dict[str, object]) -> None:
        payload = (json.dumps(event) + "\n").encode("utf-8")
        self.wfile.write(f"{len(payload):X}\r\n".encode("ascii") + payload + b"\r\n")
        self.wfile.flush()

    def _run_scan(self, content: str) -> None:
        image_name = ""
        temp_dir = ""
        self.send_response(200)
        self.send_header("Content-Type", "application/x-ndjson; charset=utf-8")
        self.send_header("Transfer-Encoding", "chunked")
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Accel-Buffering", "no")
        self.end_headers()

        try:
            temp_dir = tempfile.mkdtemp(prefix="dockerguard-scan-", dir="/tmp")
            dockerfile_path = Path(temp_dir) / "Dockerfile"
            dockerfile_path.write_text(content, encoding="utf-8")
            dockerfile_path.chmod(0o600)
            image_name = "dockerguard-scan:" + secrets.token_hex(6)
            if not IMAGE_PATTERN.fullmatch(image_name):
                raise RuntimeError("Generated image name failed validation")

            self._event({"stage": "building", "message": "Building container image..."})
            build = subprocess.run(
                ["docker", "build", "--tag", image_name, "--file", str(dockerfile_path), "."],
                cwd=temp_dir,
                env=os.environ.copy(),
                shell=False,
                capture_output=True,
                text=True,
                timeout=BUILD_TIMEOUT_SECONDS,
            )
            if build.returncode != 0:
                self._event(
                    {
                        "stage": "error",
                        "error": controlled_error(
                            build.stdout or "", build.stderr or "", build.returncode, False, "Docker build"
                        ),
                    }
                )
                return
            self._event({"stage": "built", "message": "Container image built."})

            self._event({"stage": "scanning", "message": "Scanning image with Trivy..."})
            api_url = os.environ.get("DOCKERGUARD_API_URL", "http://web:3000/api/scans")
            command = [
                sys.executable,
                SCANNER_SCRIPT,
                "--image",
                image_name,
                "--allow",
                image_name,
                "--api-url",
                api_url,
                "--timeout",
                str(SCAN_TIMEOUT_SECONDS),
                "--trivy-binary",
                TRIVY_BINARY,
            ]
            scan = subprocess.run(
                command,
                cwd="/app",
                env=os.environ.copy(),
                shell=False,
                capture_output=True,
                text=True,
                timeout=SCAN_TIMEOUT_SECONDS + 30,
            )
            if scan.returncode != 0:
                self._event(
                    {
                        "stage": "error",
                        "error": controlled_error(
                            scan.stdout or "", scan.stderr or "", scan.returncode, False, "Trivy scan"
                        ),
                    }
                )
                return

            match = SCAN_ID_PATTERN.search(scan.stdout or "")
            if not match:
                self._event(
                    {"stage": "error", "error": "Trivy finished but no saved report ID was returned."}
                )
                return

            self._event({"stage": "scanned", "message": "Trivy scan completed."})
            self._event({"stage": "complete", "scanId": match.group(1)})
        except subprocess.TimeoutExpired:
            self._event({"stage": "error", "error": "The local scan pipeline timed out."})
        except Exception as exc:  # noqa: BLE001 - the stream must always close cleanly
            print(f"local-scanner pipeline error: {exc}", file=sys.stderr, flush=True)
            self._event({"stage": "error", "error": "The local scanner failed. Check scanner logs."})
        finally:
            if temp_dir:
                shutil.rmtree(temp_dir, ignore_errors=True)
            if image_name:
                try:
                    subprocess.run(
                        ["docker", "image", "rm", "-f", image_name],
                        shell=False,
                        capture_output=True,
                        timeout=30,
                        check=False,
                    )
                except (OSError, subprocess.SubprocessError):
                    pass
            try:
                self.wfile.write(b"0\r\n\r\n")
                self.wfile.flush()
            except (BrokenPipeError, ConnectionResetError):
                pass


def main() -> int:
    if len(SCANNER_TOKEN) < 16 or SCANNER_TOKEN.startswith("replace-with-"):
        print("SCANNER_SERVICE_TOKEN must be a random 16+ character secret.", file=sys.stderr)
        return 1
    port = int(os.environ.get("SCANNER_PORT", "8080"))
    server = ThreadingHTTPServer(("0.0.0.0", port), ScannerHandler)
    server.daemon_threads = True
    print(f"DockerGuard local scanner listening on 0.0.0.0:{port} (Trivy: {TRIVY_VERSION})", flush=True)
    server.serve_forever()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
