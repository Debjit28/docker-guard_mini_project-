import type { Scan, Severity, Vulnerability } from "@/lib/types";

type DemoFinding = {
  vulnerabilityId: string;
  packageName: string;
  installedVersion: string;
  fixedVersion: string | null;
  severity: Severity;
  title: string;
  description: string;
  primaryUrl: string | null;
};

function makeScan(
  id: string,
  imageName: string,
  scannedAt: string,
  durationSeconds: number,
  findings: DemoFinding[],
): Scan {
  const vulnerabilities: Vulnerability[] = findings.map((finding, index) => ({
    id: `${id}-v${index + 1}`,
    ...finding,
  }));

  return {
    id,
    imageName,
    scannedAt,
    finishedAt: scannedAt,
    durationSeconds,
    toolVersion: "0.58.1 (sample)",
    totalVulnerabilities: vulnerabilities.length,
    criticalCount: vulnerabilities.filter((item) => item.severity === "CRITICAL").length,
    highCount: vulnerabilities.filter((item) => item.severity === "HIGH").length,
    mediumCount: vulnerabilities.filter((item) => item.severity === "MEDIUM").length,
    lowCount: vulnerabilities.filter((item) => item.severity === "LOW").length,
    source: "demo",
    vulnerabilities,
  };
}

export const demoScans: Scan[] = [
  makeScan(
    "demo-nginx",
    "nginx:1.24.0",
    "2026-11-28T14:32:00.000Z",
    42.8,
    [
      {
        vulnerabilityId: "CVE-2024-7347",
        packageName: "nginx",
        installedVersion: "1.24.0-2+deb12u2",
        fixedVersion: "1.24.0-2+deb12u3",
        severity: "HIGH",
        title: "nginx resolver off-by-one write",
        description: "Sample finding: a crafted DNS response could cause memory corruption in the resolver.",
        primaryUrl: "https://nvd.nist.gov/vuln/detail/CVE-2024-7347",
      },
      {
        vulnerabilityId: "CVE-2024-2511",
        packageName: "openssl",
        installedVersion: "3.0.11-1~deb12u2",
        fixedVersion: "3.0.13-1~deb12u1",
        severity: "MEDIUM",
        title: "OpenSSL unbounded session cache growth",
        description: "Sample finding: session cache growth could exhaust memory under specific conditions.",
        primaryUrl: "https://nvd.nist.gov/vuln/detail/CVE-2024-2511",
      },
      {
        vulnerabilityId: "CVE-2023-52425",
        packageName: "libexpat",
        installedVersion: "2.5.0-1+deb12u1",
        fixedVersion: "2.5.0-1+deb12u2",
        severity: "HIGH",
        title: "libexpat XML parsing issue",
        description: "Sample finding: malformed XML input may trigger excessive CPU usage.",
        primaryUrl: "https://nvd.nist.gov/vuln/detail/CVE-2023-52425",
      },
      {
        vulnerabilityId: "CVE-2023-45853",
        packageName: "zlib",
        installedVersion: "1.2.13-dfsg-1",
        fixedVersion: "1.2.13-dfsg-2",
        severity: "MEDIUM",
        title: "zlib integer overflow",
        description: "Sample finding: an integer overflow may occur when decompressing crafted input.",
        primaryUrl: "https://nvd.nist.gov/vuln/detail/CVE-2023-45853",
      },
      {
        vulnerabilityId: "CVE-2022-42898",
        packageName: "krb5",
        installedVersion: "1.20.1-2+deb12u1",
        fixedVersion: "1.20.1-2+deb12u2",
        severity: "LOW",
        title: "MIT Kerberos integer overflow",
        description: "Sample finding: affects 32-bit builds only.",
        primaryUrl: "https://nvd.nist.gov/vuln/detail/CVE-2022-42898",
      },
    ],
  ),
  makeScan(
    "demo-node",
    "node:18-alpine",
    "2026-11-27T09:15:00.000Z",
    31.2,
    [
      {
        vulnerabilityId: "CVE-2024-22019",
        packageName: "node",
        installedVersion: "18.20.4",
        fixedVersion: "18.20.5",
        severity: "CRITICAL",
        title: "Node.js HTTP chunked encoding issue",
        description: "Sample finding: crafted chunked requests could cause a denial of service.",
        primaryUrl: "https://nvd.nist.gov/vuln/detail/CVE-2024-22019",
      },
      {
        vulnerabilityId: "CVE-2024-22025",
        packageName: "node",
        installedVersion: "18.20.4",
        fixedVersion: "18.20.5",
        severity: "HIGH",
        title: "Node.js fetch() resource exhaustion",
        description: "Sample finding: a malicious server could exhaust client memory.",
        primaryUrl: "https://nvd.nist.gov/vuln/detail/CVE-2024-22025",
      },
      {
        vulnerabilityId: "CVE-2024-28849",
        packageName: "libgcrypt",
        installedVersion: "1.10.3-r0",
        fixedVersion: "1.10.3-r1",
        severity: "MEDIUM",
        title: "libgcrypt timing side channel",
        description: "Sample finding: RSA decryption may leak timing information.",
        primaryUrl: "https://nvd.nist.gov/vuln/detail/CVE-2024-28849",
      },
      {
        vulnerabilityId: "CVE-2023-42366",
        packageName: "busybox",
        installedVersion: "1.36.1-r2",
        fixedVersion: "1.36.1-r3",
        severity: "LOW",
        title: "BusyBox awk heap overflow",
        description: "Sample finding: requires untrusted input to the awk applet.",
        primaryUrl: "https://nvd.nist.gov/vuln/detail/CVE-2023-42366",
      },
    ],
  ),
  makeScan(
    "demo-python",
    "python:3.11-slim",
    "2026-11-26T18:50:00.000Z",
    27.6,
    [
      {
        vulnerabilityId: "CVE-2024-45490",
        packageName: "libxml2",
        installedVersion: "2.9.14+dfsg-1.3~deb12u1",
        fixedVersion: "2.9.14+dfsg-1.3~deb12u2",
        severity: "CRITICAL",
        title: "libxml2 xmlParseName buffer issue",
        description: "Sample finding: crafted XML may cause a stack buffer overflow.",
        primaryUrl: "https://nvd.nist.gov/vuln/detail/CVE-2024-45490",
      },
      {
        vulnerabilityId: "CVE-2024-8096",
        packageName: "curl",
        installedVersion: "7.88.1-10+deb12u5",
        fixedVersion: "7.88.1-10+deb12u6",
        severity: "HIGH",
        title: "curl ASN.1 parser issue",
        description: "Sample finding: could cause a crash when parsing crafted certificates.",
        primaryUrl: "https://nvd.nist.gov/vuln/detail/CVE-2024-8096",
      },
      {
        vulnerabilityId: "CVE-2023-29491",
        packageName: "ncurses",
        installedVersion: "6.4-4",
        fixedVersion: "6.4-4+deb12u1",
        severity: "MEDIUM",
        title: "ncurses memory corruption",
        description: "Sample finding: malicious terminfo database entries may corrupt memory.",
        primaryUrl: "https://nvd.nist.gov/vuln/detail/CVE-2023-29491",
      },
      {
        vulnerabilityId: "CVE-2023-31484",
        packageName: "perl",
        installedVersion: "5.36.0-7+deb12u1",
        fixedVersion: "5.36.0-7+deb12u2",
        severity: "MEDIUM",
        title: "Perl certificate verification weakness",
        description: "Sample finding: HTTPS certificate validation may be bypassed.",
        primaryUrl: "https://nvd.nist.gov/vuln/detail/CVE-2023-31484",
      },
      {
        vulnerabilityId: "CVE-2022-27943",
        packageName: "libgcc",
        installedVersion: "12.2.0-14+deb12u1",
        fixedVersion: null,
        severity: "LOW",
        title: "libgcc stack overflow",
        description: "Sample finding: no fixed version available in this distribution.",
        primaryUrl: null,
      },
    ],
  ),
  makeScan(
    "demo-redis",
    "redis:7.2.4-alpine",
    "2026-11-24T11:05:00.000Z",
    19.4,
    [
      {
        vulnerabilityId: "CVE-2024-31227",
        packageName: "redis",
        installedVersion: "7.2.4",
        fixedVersion: "7.2.5",
        severity: "HIGH",
        title: "Redis Lua sandbox escape",
        description: "Sample finding: an authenticated user may escape the Lua sandbox.",
        primaryUrl: "https://nvd.nist.gov/vuln/detail/CVE-2024-31227",
      },
      {
        vulnerabilityId: "CVE-2024-31449",
        packageName: "redis",
        installedVersion: "7.2.4",
        fixedVersion: "7.2.5",
        severity: "MEDIUM",
        title: "Redis Lua command injection",
        description: "Sample finding: specially crafted Lua scripts may execute arbitrary commands.",
        primaryUrl: "https://nvd.nist.gov/vuln/detail/CVE-2024-31449",
      },
    ],
  ),
  makeScan(
    "demo-alpine",
    "alpine:3.19.1",
    "2026-11-22T07:40:00.000Z",
    12.1,
    [
      {
        vulnerabilityId: "CVE-2024-38428",
        packageName: "busybox",
        installedVersion: "1.36.1-r1",
        fixedVersion: "1.36.1-r2",
        severity: "MEDIUM",
        title: "BusyBox wget cookie injection",
        description: "Sample finding: crafted input may inject headers into requests.",
        primaryUrl: "https://nvd.nist.gov/vuln/detail/CVE-2024-38428",
      },
      {
        vulnerabilityId: "CVE-2023-50387",
        packageName: "musl",
        installedVersion: "1.2.4-r0",
        fixedVersion: "1.2.4-r1",
        severity: "LOW",
        title: "musl DNS cache poisoning",
        description: "Sample finding: depends on upstream resolver behavior.",
        primaryUrl: "https://nvd.nist.gov/vuln/detail/CVE-2023-50387",
      },
    ],
  ),
];
