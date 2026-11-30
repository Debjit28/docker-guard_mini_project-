import { Prisma } from "@prisma/client";
import { databaseConfigured, getPrisma } from "@/lib/db";
import { demoScans } from "@/lib/demo-data";
import type {
  DockerfileFinding,
  Overview,
  Scan,
  SeverityCounts,
  Vulnerability,
} from "@/lib/types";

const DEMO_NOTICE_MISSING =
  "DATABASE_URL is not configured. Showing clearly labelled sample data only.";
const DEMO_NOTICE_ERROR =
  "The database could not be reached. Showing clearly labelled sample data only.";
const SIGN_IN_NOTICE = "Sign in to view your scan history.";

type PrismaScan = Prisma.ScanGetPayload<{ include: { vulnerabilities: true } }>;

export function summarize(scans: Scan[]): SeverityCounts {
  return scans.reduce<SeverityCounts>(
    (counts, scan) => {
      counts.critical += scan.criticalCount;
      counts.high += scan.highCount;
      counts.medium += scan.mediumCount;
      counts.low += scan.lowCount;
      counts.unknown += Math.max(
        0,
        scan.totalVulnerabilities -
          scan.criticalCount -
          scan.highCount -
          scan.mediumCount -
          scan.lowCount,
      );
      counts.total += scan.totalVulnerabilities;
      return counts;
    },
    { critical: 0, high: 0, medium: 0, low: 0, unknown: 0, total: 0 },
  );
}

function toConfigFindings(value: Prisma.JsonValue | null): DockerfileFinding[] {
  if (!Array.isArray(value)) return [];

  const findings: DockerfileFinding[] = [];
  for (const item of value) {
    if (typeof item !== "object" || item === null || Array.isArray(item)) continue;
    const record = item as Record<string, unknown>;
    if (typeof record.id !== "string" || typeof record.severity !== "string") continue;
    findings.push(record as unknown as DockerfileFinding);
  }
  return findings;
}

function toScan(record: PrismaScan): Scan {
  return {
    id: record.id,
    imageName: record.imageName,
    projectName: record.projectName,
    configFindings: toConfigFindings(record.configFindings),
    scannedAt: record.scannedAt.toISOString(),
    finishedAt: record.finishedAt.toISOString(),
    durationSeconds: record.durationSeconds,
    toolVersion: record.toolVersion,
    totalVulnerabilities: record.totalVulnerabilities,
    criticalCount: record.criticalCount,
    highCount: record.highCount,
    mediumCount: record.mediumCount,
    lowCount: record.lowCount,
    source: "scan",
    vulnerabilities: record.vulnerabilities.map((item) => ({
      id: item.id,
      vulnerabilityId: item.vulnerabilityId,
      packageName: item.packageName,
      installedVersion: item.installedVersion,
      fixedVersion: item.fixedVersion,
      severity: item.severity as Vulnerability["severity"],
      title: item.title,
      description: item.description,
      primaryUrl: item.primaryUrl,
    })),
  };
}

function demoOverview(notice: string): Overview {
  const sorted = [...demoScans].sort(
    (a, b) => new Date(b.scannedAt).getTime() - new Date(a.scannedAt).getTime(),
  );

  return {
    scans: sorted,
    mode: "demo",
    notice,
    imagesScanned: new Set(sorted.map((scan) => scan.imageName)).size,
    counts: summarize(sorted),
  };
}

export async function getOverview(userId: string | null): Promise<Overview> {
  if (!databaseConfigured()) return demoOverview(DEMO_NOTICE_MISSING);

  // Never fall back to an unscoped query: legacy unowned scans and other
  // users' reports must stay out of every user-visible overview.
  if (!userId) {
    return {
      scans: [],
      mode: "database",
      notice: SIGN_IN_NOTICE,
      imagesScanned: 0,
      counts: summarize([]),
    };
  }

  try {
    const records = await getPrisma().scan.findMany({
      where: { userId },
      orderBy: { scannedAt: "desc" },
      take: 50,
      include: { vulnerabilities: true },
    });
    const scans = records.map(toScan);

    if (scans.length === 0) {
      return {
        scans,
        mode: "database",
        notice:
          "No real scans have been uploaded yet. Use the local scanner to add the first one.",
        imagesScanned: 0,
        counts: summarize(scans),
      };
    }

    return {
      scans,
      mode: "database",
      notice: null,
      imagesScanned: new Set(scans.map((scan) => scan.imageName)).size,
      counts: summarize(scans),
    };
  } catch (error) {
    console.error("DockerGuard database read failed:", error instanceof Error ? error.message : error);
    return demoOverview(DEMO_NOTICE_ERROR);
  }
}

export async function getScanReport(
  id: string,
  userId: string | null,
): Promise<{ scan: Scan | null; notice: string | null }> {
  if (id.startsWith("demo-")) {
    const scan = demoScans.find((item) => item.id === id) ?? null;
    return {
      scan,
      notice: scan ? "This is a sample report. It is not a real vulnerability scan." : null,
    };
  }

  if (!databaseConfigured()) {
    return { scan: null, notice: DEMO_NOTICE_MISSING };
  }

  // Ownership is checked inside the database query, not after loading a
  // report. A missing/invalid session and another user's ID both return null.
  if (!userId) return { scan: null, notice: null };

  try {
    const record = await getPrisma().scan.findFirst({
      where: { id, userId },
      include: { vulnerabilities: true },
    });
    return { scan: record ? toScan(record) : null, notice: null };
  } catch (error) {
    console.error("DockerGuard report read failed:", error instanceof Error ? error.message : error);
    return { scan: null, notice: DEMO_NOTICE_ERROR };
  }
}
