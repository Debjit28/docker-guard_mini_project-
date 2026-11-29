export type Severity = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "UNKNOWN";

export type ScanSource = "scan" | "demo";

export interface Vulnerability {
  id: string;
  vulnerabilityId: string;
  packageName: string;
  installedVersion: string;
  fixedVersion: string | null;
  severity: Severity;
  title: string | null;
  description: string | null;
  primaryUrl: string | null;
}

export interface Scan {
  id: string;
  imageName: string;
  scannedAt: string;
  finishedAt: string;
  durationSeconds: number | null;
  toolVersion: string | null;
  totalVulnerabilities: number;
  criticalCount: number;
  highCount: number;
  mediumCount: number;
  lowCount: number;
  source: ScanSource;
  vulnerabilities: Vulnerability[];
}

export interface SeverityCounts {
  critical: number;
  high: number;
  medium: number;
  low: number;
  unknown: number;
  total: number;
}

export interface Overview {
  scans: Scan[];
  mode: "database" | "demo";
  notice: string | null;
  imagesScanned: number;
  counts: SeverityCounts;
}
