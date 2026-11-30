import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { Prisma } from "@prisma/client";
import { auth } from "@/lib/auth";
import { analyzeDockerfile } from "@/lib/dockerfile-analysis";
import { getPrisma } from "@/lib/db";
import { NextResponse, type NextRequest } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const execFileAsync = promisify(execFile);
const encoder = new TextEncoder();

const MAX_UPLOAD_BYTES = 320_000;
const MAX_DOCKERFILE_BYTES = 256_000;
const MAX_DOCKERFILE_LINES = 500;
const BUILD_TIMEOUT_MS = 10 * 60 * 1000;
const SCAN_TIMEOUT_MS = 10 * 60 * 1000;

const DOCKERFILE_NAME_PATTERN = /^(Dockerfile(\.[A-Za-z0-9_-]+)?|[A-Za-z0-9_-]+\.dockerfile)$/i;

function localScanEnabled(): boolean {
  return (
    process.env.NODE_ENV === "development" &&
    !process.env.VERCEL &&
    process.env.VERCEL_ENV !== "production"
  );
}

function localRequest(request: NextRequest): boolean {
  const hostname = request.nextUrl.hostname.toLowerCase();
  return ["localhost", "127.0.0.1", "::1"].includes(hostname);
}

function json(body: unknown, status: number) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function redact(value: string): string {
  return value
    .replace(/((?:password|passwd|token|secret|api[_-]?key|access[_-]?key|private[_-]?key)\s*[=:]\s*)\S+/gi, "$1[redacted]")
    .slice(0, 400);
}

function safeProjectName(value: FormDataEntryValue | null, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const cleaned = value.trim().replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "");
  return cleaned.slice(0, 80) || fallback;
}

function scannerError(stdout: string, stderr: string, code: unknown): string {
  const match = stderr.match(/ERROR:[^\r\n]+/) ?? stdout.match(/ERROR:[^\r\n]+/);
  const detail = match ? redact(match[0]) : "";
  return `Local scan failed${code ? ` with code ${code}` : ""}${detail ? `: ${detail}` : "."}`;
}

function buildError(stdout: string, stderr: string, code: unknown, timedOut: boolean): string {
  if (timedOut) return `Docker build timed out after ${BUILD_TIMEOUT_MS / 1000} seconds.`;

  const match =
    stderr.match(/E:\s*(?:Failed to fetch|Unable to fetch)[^\r\n]+/) ??
    stderr.match(/ERROR:[^\r\n]+/) ??
    stdout.match(/ERROR:[^\r\n]+/);
  const detail = match ? redact(match[0].replace(/\s*\[IP:[^\]]+\]/g, "")) : "";

  return `Docker build failed (exit ${code ?? "unknown"}).${
    detail ? ` ${detail}` : " Ensure the Dockerfile builds using only the uploaded file as its context."
  }`;
}

interface ExecFailure extends Error {
  stdout?: string;
  stderr?: string;
  code?: number | string | null;
  killed?: boolean;
}

export async function POST(request: NextRequest) {
  if (!localScanEnabled() || !localRequest(request)) {
    return json({ error: "Local scanning is only available in local development." }, 404);
  }

  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return json({ error: "Sign in before starting a local scan." }, 401);
  }

  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (contentLength > MAX_UPLOAD_BYTES) {
    return json({ error: "The uploaded Dockerfile is too large." }, 413);
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json({ error: "The upload must be multipart form data." }, 400);
  }

  const authorization = form.get("authorization");
  if (authorization !== "on" && authorization !== "true") {
    return json(
      { error: "Confirm that you own or are authorized to assess this Dockerfile." },
      403,
    );
  }

  const file = form.get("dockerfile");
  if (!file || typeof file === "string" || typeof file.arrayBuffer !== "function") {
    return json({ error: "Choose a Dockerfile to analyze." }, 400);
  }

  const fileName = file.name.split(/[\\/]/).pop() ?? "";
  if (!DOCKERFILE_NAME_PATTERN.test(fileName)) {
    return json(
      { error: "Unsupported file name. Upload a Dockerfile or a *.dockerfile file." },
      400,
    );
  }
  if (file.size > MAX_DOCKERFILE_BYTES) {
    return json({ error: "The uploaded Dockerfile is too large." }, 413);
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.length > MAX_DOCKERFILE_BYTES || bytes.includes(0)) {
    return json({ error: "The uploaded Dockerfile is invalid." }, 400);
  }

  const content = bytes.toString("utf8");
  const lines = content.split(/\r?\n/);
  if (lines.length > MAX_DOCKERFILE_LINES || !/^\s*FROM\s+/im.test(content)) {
    return json(
      { error: "The Dockerfile must contain a FROM instruction and be at most 500 lines." },
      400,
    );
  }

  const configFindings = analyzeDockerfile(content);
  const projectName = safeProjectName(form.get("projectName"), fileName);

  let tempDir = "";
  let imageName = "";
  let cancelled = false;
  let closed = false;
  let controllerRef: ReadableStreamDefaultController<Uint8Array> | null = null;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controllerRef = controller;

      const send = (event: Record<string, unknown>) => {
        if (cancelled || closed || !controllerRef) return;
        controllerRef.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      };
      const close = () => {
        if (closed || !controllerRef) return;
        closed = true;
        controllerRef.close();
      };

      void (async () => {
        try {
          send({ stage: "validated", message: "Dockerfile validated." });

          tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "dockerguard-build-"));
          const dockerfilePath = path.join(tempDir, "Dockerfile");
          await fs.writeFile(dockerfilePath, content, { mode: 0o600 });

          imageName = `dockerguard-scan:${randomBytes(6).toString("hex")}`;

          send({
            stage: "analyzed",
            message: "Configuration analyzed.",
            configFindings,
          });

          send({ stage: "building", message: "Building container image..." });
          try {
            await execFileAsync("docker", ["build", "--tag", imageName, "--file", dockerfilePath, "."], {
              cwd: tempDir,
              env: process.env,
              shell: false,
              timeout: BUILD_TIMEOUT_MS,
              maxBuffer: 2_000_000,
            });
          } catch (error) {
            const failure = error as ExecFailure;
            const diagnostic = buildError(
              failure.stdout ?? "",
              failure.stderr ?? "",
              failure.code,
              Boolean(failure.killed),
            );
            console.error(`DockerGuard docker build failed: ${diagnostic}`);
            send({ stage: "error", error: diagnostic });
            close();
            return;
          }
          send({ stage: "built", message: "Container image built." });

          send({ stage: "scanning", message: "Scanning image with Trivy..." });
          const args = [
            path.join(process.cwd(), "scanner", "scan_image.py"),
            "--image",
            imageName,
            "--allow",
            imageName,
            "--api-url",
            `${request.nextUrl.origin}/api/scans`,
          ];
          if (process.env.TRIVY_BINARY?.trim()) {
            args.push("--trivy-binary", process.env.TRIVY_BINARY.trim());
          }

          let stdout = "";
          let stderr = "";
          try {
            const result = await execFileAsync(process.env.PYTHON_BIN?.trim() || "python3", args, {
              cwd: process.cwd(),
              env: process.env,
              shell: false,
              timeout: SCAN_TIMEOUT_MS,
              maxBuffer: 2_000_000,
            });
            stdout = result.stdout ?? "";
            stderr = result.stderr ?? "";
          } catch (error) {
            const failure = error as ExecFailure;
            stdout = failure.stdout ?? "";
            stderr = failure.stderr ?? "";
            console.error(
              `DockerGuard local scan failed: code=${failure.code ?? "unknown"} timedOut=${Boolean(failure.killed)}`,
            );
            send({
              stage: "error",
              error: failure.killed
                ? `Trivy scan timed out after ${SCAN_TIMEOUT_MS / 1000} seconds.`
                : scannerError(stdout, stderr, failure.code),
            });
            close();
            return;
          }

          const scanId = stdout.match(/Saved scan ID:\s*(\S+)/)?.[1];
          if (!scanId) {
            send({
              stage: "error",
              error: "Trivy finished but no saved report ID was returned.",
            });
            close();
            return;
          }
          send({ stage: "scanned", message: "Trivy scan completed." });

          send({ stage: "generating", message: "Generating security report..." });
          try {
            // The scan ID comes only from this request's own scanner child,
            // and the owner comes only from the verified Better Auth session.
            // Nothing from the browser can choose or change the owner.
            await getPrisma().scan.update({
              where: { id: scanId },
              data: {
                userId: session.user.id,
                projectName,
                configFindings: configFindings as unknown as Prisma.InputJsonValue,
              },
            });
          } catch (error) {
            console.error(
              "DockerGuard report metadata update failed:",
              error instanceof Error ? error.message : error,
            );
            send({
              stage: "error",
              error: "The scan was saved, but its Dockerfile findings could not be attached.",
            });
            close();
            return;
          }

          const scan = await getPrisma().scan.findFirst({
            where: { id: scanId, userId: session.user.id },
            include: { vulnerabilities: { take: 5, orderBy: { severity: "asc" } } },
          });
          if (!scan) {
            send({ stage: "error", error: "The saved report could not be read back." });
            close();
            return;
          }

          send({
            stage: "complete",
            message: "Security report generated.",
            result: {
              id: scan.id,
              imageName: scan.imageName,
              projectName,
              reportUrl: `/scans/${scan.id}`,
              totalVulnerabilities: scan.totalVulnerabilities,
              criticalCount: scan.criticalCount,
              highCount: scan.highCount,
              mediumCount: scan.mediumCount,
              lowCount: scan.lowCount,
              configFindingCount: configFindings.length,
              toolVersion: scan.toolVersion,
              findings: scan.vulnerabilities.map((item) => ({
                id: item.id,
                vulnerabilityId: item.vulnerabilityId,
                packageName: item.packageName,
                severity: item.severity,
              })),
            },
          });
          close();
        } catch (error) {
          console.error(
            "DockerGuard local scan pipeline failed:",
            error instanceof Error ? error.message : error,
          );
          send({
            stage: "error",
            error: error instanceof Error && error.message ? error.message : "The local scan failed.",
          });
          close();
        } finally {
          if (tempDir) {
            await fs.rm(tempDir, { recursive: true, force: true }).catch(() => undefined);
          }
          if (imageName) {
            try {
              await execFileAsync("docker", ["image", "rm", "-f", imageName], {
                shell: false,
                timeout: 30_000,
                maxBuffer: 100_000,
              });
            } catch {
              // Cleanup is best-effort; the scan result has already been saved.
            }
          }
        }
      })();
    },
    cancel() {
      cancelled = true;
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Accel-Buffering": "no",
    },
  });
}
