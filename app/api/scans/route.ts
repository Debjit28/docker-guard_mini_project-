import { timingSafeEqual } from "node:crypto";
import { auth } from "@/lib/auth";
import {
  authConfigured,
  databaseConfigured,
  getPrisma,
  scannerApiToken,
  uploadTokenConfigured,
} from "@/lib/db";
import { getOverview } from "@/lib/scans";
import type { Severity } from "@/lib/types";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 2_000_000;
const ALLOWED_SEVERITIES = ["CRITICAL", "HIGH", "MEDIUM", "LOW", "UNKNOWN"] as const;

const vulnerabilitySchema = z
  .object({
    id: z.string().trim().min(1).max(80),
    vulnerabilityId: z
      .string()
      .trim()
      .min(1)
      .max(80)
      .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/, "Invalid vulnerability ID"),
    packageName: z
      .string()
      .trim()
      .min(1)
      .max(200)
      .regex(/^[A-Za-z0-9][A-Za-z0-9._+:-]*$/, "Invalid package name"),
    installedVersion: z.string().trim().min(1).max(200),
    fixedVersion: z.string().trim().max(200).nullable(),
    severity: z.enum(ALLOWED_SEVERITIES),
    title: z.string().trim().max(500).nullable(),
    description: z.string().trim().max(4000).nullable(),
    primaryUrl: z.string().trim().max(500).nullable(),
  })
  .strict();

const uploadSchema = z
  .object({
    imageName: z
      .string()
      .trim()
      .min(1)
      .max(255)
      .regex(/^[A-Za-z0-9][A-Za-z0-9._/:@-]*$/, "Invalid Docker image name")
      .refine(
        (value) =>
          !value.includes("..") &&
          !value.includes("//") &&
          (!value.includes("@") || /@sha256:[a-f0-9]{64}$/.test(value)),
        "Invalid Docker image reference",
      ),
    scannedAt: z.string().trim().min(1),
    durationSeconds: z.number().finite().min(0).max(86400).nullable(),
    toolVersion: z.string().trim().max(80).nullable(),
    vulnerabilities: z.array(vulnerabilitySchema).max(1000),
  })
  .strict();

function error(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}

async function sessionUserId(request: NextRequest): Promise<string | null> {
  if (!databaseConfigured() || !authConfigured()) return null;

  try {
    const session = await auth.api.getSession({ headers: request.headers });
    return session?.user.id ?? null;
  } catch (error) {
    console.error("DockerGuard API auth check failed:", error instanceof Error ? error.message : error);
    return null;
  }
}

function hasValidBearerToken(request: NextRequest): boolean {
  const header = request.headers.get("authorization") ?? "";
  const [scheme, token, extra] = header.split(" ");

  if (scheme !== "Bearer" || !token || extra || !uploadTokenConfigured()) return false;

  const expected = scannerApiToken();
  const receivedBuffer = Buffer.from(token, "utf8");
  const expectedBuffer = Buffer.from(expected, "utf8");

  if (receivedBuffer.length !== expectedBuffer.length) return false;
  return timingSafeEqual(receivedBuffer, expectedBuffer);
}

function countSeverities(
  vulnerabilities: Array<{ severity: Severity }>,
): Record<"critical" | "high" | "medium" | "low", number> {
  return vulnerabilities.reduce(
    (counts, item) => {
      if (item.severity === "CRITICAL") counts.critical += 1;
      if (item.severity === "HIGH") counts.high += 1;
      if (item.severity === "MEDIUM") counts.medium += 1;
      if (item.severity === "LOW") counts.low += 1;
      return counts;
    },
    { critical: 0, high: 0, medium: 0, low: 0 },
  );
}

export async function GET(request: NextRequest) {
  // This endpoint is user-visible scan history, so it requires a verified
  // Better Auth session. A scanner bearer token authenticates uploads only;
  // it does not identify a user and therefore cannot unlock any history.
  const userId = await sessionUserId(request);
  if (databaseConfigured() && !userId) {
    return error("Sign in to read your scan history.", 401);
  }

  const overview = await getOverview(userId);
  return NextResponse.json(
    {
      mode: overview.mode,
      notice: overview.notice,
      imagesScanned: overview.imagesScanned,
      counts: overview.counts,
      scans: overview.scans,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: NextRequest) {
  if (!uploadTokenConfigured()) {
    return error("The server upload token is not configured.", 503);
  }
  if (!hasValidBearerToken(request)) {
    return error("Unauthorized: a valid bearer token is required.", 401);
  }
  if (!databaseConfigured()) {
    return error("The database is not configured on the server.", 503);
  }

  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (contentLength > MAX_BODY_BYTES) {
    return error("The request body is too large.", 413);
  }

  let rawBody = "";
  try {
    if (request.body) {
      const reader = request.body.getReader();
      const decoder = new TextDecoder();
      let bytesRead = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        bytesRead += value.byteLength;
        if (bytesRead > MAX_BODY_BYTES) {
          void reader.cancel();
          return error("The request body is too large.", 413);
        }
        rawBody += decoder.decode(value, { stream: true });
      }
      rawBody += decoder.decode();
    }
  } catch {
    return error("Could not read the request body.", 400);
  }

  let json: unknown;
  try {
    json = JSON.parse(rawBody);
  } catch {
    return error("The request body must be valid JSON.", 400);
  }

  const parsed = uploadSchema.safeParse(json);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return error(`Invalid scan payload: ${firstIssue?.message ?? "validation failed"}.`, 400);
  }

  const scannedAt = new Date(parsed.data.scannedAt);
  if (Number.isNaN(scannedAt.getTime())) {
    return error("Invalid scan payload: scannedAt is not a valid timestamp.", 400);
  }
  if (scannedAt.getTime() > Date.now() + 5 * 60 * 1000) {
    return error("Invalid scan payload: scannedAt cannot be in the future.", 400);
  }

  const seen = new Set<string>();
  const vulnerabilities = parsed.data.vulnerabilities.filter((item) => {
    // Match the database's unique constraint so duplicate fixes cannot cause a 500.
    const key = [item.vulnerabilityId, item.packageName, item.installedVersion].join("|");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  const counts = countSeverities(vulnerabilities);

  try {
    const created = await getPrisma().scan.create({
      data: {
        imageName: parsed.data.imageName,
        scannedAt,
        finishedAt: new Date(),
        durationSeconds: parsed.data.durationSeconds,
        toolVersion: parsed.data.toolVersion,
        source: "scan",
        totalVulnerabilities: vulnerabilities.length,
        criticalCount: counts.critical,
        highCount: counts.high,
        mediumCount: counts.medium,
        lowCount: counts.low,
        // Token uploads have no authenticated browser session. They stay
        // unowned legacy/service records and are hidden from user queries.
        // The local website workflow assigns the verified session user after
        // its own upload completes (see app/api/local-scan/route.ts).
        // The strict schema above rejects any client-supplied userId.
        userId: null,
        vulnerabilities: {
          create: vulnerabilities.map((item) => ({
            vulnerabilityId: item.vulnerabilityId,
            packageName: item.packageName,
            installedVersion: item.installedVersion,
            fixedVersion: item.fixedVersion,
            severity: item.severity,
            title: item.title,
            description: item.description,
            primaryUrl: item.primaryUrl,
          })),
        },
      },
      select: { id: true },
    });

    return NextResponse.json(
      {
        id: created.id,
        imageName: parsed.data.imageName,
        totalVulnerabilities: vulnerabilities.length,
        reportUrl: `/scans/${created.id}`,
      },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    console.error("DockerGuard scan upload failed:", err instanceof Error ? err.message : err);
    return error("Could not save the scan. Check the server logs.", 500);
  }
}
