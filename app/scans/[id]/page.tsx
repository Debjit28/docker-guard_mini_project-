import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { DemoBanner, InfoBanner } from "@/components/banners";
import { SeverityChart } from "@/components/severity-chart";
import { StatCard } from "@/components/stat-card";
import { VulnerabilityBrowser } from "@/components/vulnerability-browser";
import { buildRecommendations } from "@/lib/dockerfile-analysis";
import { formatDateTime, formatDuration, formatNumber, severityColors } from "@/lib/format";
import { getScanReport, summarize } from "@/lib/scans";
import { requireSession } from "@/lib/session";
import type { ConfigSeverity, DockerfileFinding } from "@/lib/types";

export const dynamic = "force-dynamic";

interface DetailPageProps {
  params: Promise<{ id: string }>;
}

const configSeverityColors: Record<ConfigSeverity, string> = {
  HIGH: severityColors.HIGH,
  MEDIUM: severityColors.MEDIUM,
  LOW: severityColors.LOW,
  INFO: "#64748b",
};

// Checked in metadata generation too (before the response starts streaming),
// so an unauthorized report returns a real 404 status, not just a client-side
// not-found page. React cache keeps this to one database read per request.
const loadReport = cache(async (id: string) => {
  const session = await requireSession();
  return getScanReport(id, session?.user.id ?? null);
});

export async function generateMetadata({ params }: DetailPageProps): Promise<Metadata> {
  const { id } = await params;
  const { scan, notice } = await loadReport(id);
  if (!scan && !notice) notFound();
  return {};
}

export default async function ScanDetailPage({ params }: DetailPageProps) {
  const { id } = await params;
  const { scan, notice } = await loadReport(id);

  if (!scan) {
    if (notice) {
      return <PageUnavailable notice={notice} />;
    }
    notFound();
  }

  const isDemo = scan.source === "demo";
  const configFindings: DockerfileFinding[] = scan.configFindings ?? [];
  const recommendations = buildRecommendations(configFindings, scan.vulnerabilities);
  const counts = summarize([scan]);

  return (
    <>
      <div className="mb-6 border-b border-slate-800 pb-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="text-xs text-slate-500">Scan Report</p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight text-slate-100 sm:text-2xl">
                {scan.projectName ?? scan.imageName}
              </h1>
              {isDemo && (
                <span className="rounded-sm border border-amber-500/40 bg-amber-500/5 px-1.5 py-0.5 text-[10px] font-medium text-amber-300">
                  DEMO
                </span>
              )}
            </div>
            {scan.projectName && (
              <p className="mt-1 truncate font-mono text-xs text-slate-500">{scan.imageName}</p>
            )}
          </div>

          <nav className="flex items-center gap-4 text-xs" aria-label="Report navigation">
            <Link href="/history" className="text-slate-400 hover:text-white">
              ← Scan History
            </Link>
            <Link href="/scanner" className="text-slate-400 hover:text-white">
              New scan
            </Link>
          </nav>
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 text-xs sm:grid-cols-3">
          <Meta label="Scanned" value={formatDateTime(scan.scannedAt)} />
          <Meta label="Status" value="Completed" />
          <Meta label="Trivy version" value={scan.toolVersion ?? "Unknown"} />
          <Meta label="Source" value={isDemo ? "Demo scan" : "Real scan"} />
          <Meta label="Duration" value={formatDuration(scan.durationSeconds)} />
          <Meta label="Report ID" value={scan.id} mono />
        </dl>
      </div>

      {isDemo && notice && <DemoBanner message={notice} />}
      {!isDemo && notice && <InfoBanner message={notice} />}

      <section>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-100">Summary</h2>
          <p className="text-xs text-slate-500">Persisted findings for this scan</p>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-8 gap-y-4 border-y border-slate-800 py-4">
          <StatCard label="Total vulnerabilities" value={formatNumber(scan.totalVulnerabilities)} />
          <StatCard label="Critical" value={formatNumber(scan.criticalCount)} tone="CRITICAL" />
          <StatCard label="High" value={formatNumber(scan.highCount)} tone="HIGH" />
          <StatCard label="Medium" value={formatNumber(scan.mediumCount)} tone="MEDIUM" />
          <StatCard label="Low" value={formatNumber(scan.lowCount)} tone="LOW" />
        </div>
      </section>

      <section className="panel mt-6 p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-100">Vulnerability distribution</h2>
          <p className="text-xs text-slate-500">This scan only</p>
        </div>
        <div className="mt-3">
          <SeverityChart counts={counts} includeZero />
        </div>
      </section>

      {configFindings.length > 0 && (
        <section className="mt-8">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-100">Dockerfile configuration findings</h2>
            <p className="text-xs text-slate-500">Static Dockerfile analysis · not CVEs</p>
          </div>

          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead>
                <tr className="border-y border-slate-800 text-xs font-medium text-slate-500">
                  <th scope="col" className="py-2.5 pr-4 font-medium">Severity</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Finding</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Location</th>
                  <th scope="col" className="pl-4 py-2.5 font-medium">Recommendation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {configFindings.map((item) => (
                  <tr key={item.id} className="align-top">
                    <td className="py-3 pr-4">
                      <span className="inline-flex items-center gap-2 whitespace-nowrap text-xs text-slate-300">
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: configSeverityColors[item.severity] }}
                          aria-hidden="true"
                        />
                        {item.severity.toLowerCase()}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-100">{item.title}</p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-500">{item.explanation}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-400">
                      {item.line === 0 ? "—" : `line ${item.line}`}
                      <span className="mt-1 block text-slate-600">{item.instruction}</span>
                    </td>
                    <td className="pl-4 py-3 text-xs leading-relaxed text-slate-300">
                      {item.recommendation}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <VulnerabilityBrowser vulnerabilities={scan.vulnerabilities} />

      <section className="mt-8">
        <h2 className="text-sm font-semibold text-slate-100">Recommendations</h2>
        <p className="mt-1 text-xs text-slate-500">
          Derived only from this scan&apos;s persisted findings.
        </p>
        <ol className="mt-3 divide-y divide-slate-800 border-y border-slate-800">
          {recommendations.map((item, index) => (
            <li key={item} className="flex gap-4 py-3 text-sm leading-relaxed text-slate-300">
              <span className="shrink-0 font-mono text-xs text-slate-600">
                {String(index + 1).padStart(2, "0")}
              </span>
              {item}
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}

function Meta({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <dt className="text-slate-500">{label}</dt>
      <dd className={`mt-0.5 text-slate-300 ${mono ? "font-mono" : ""}`}>{value}</dd>
    </div>
  );
}

function PageUnavailable({ notice }: { notice: string }) {
  return (
    <>
      <div className="mb-6 border-b border-slate-800 pb-5">
        <p className="text-xs text-slate-500">Scan Report</p>
        <h1 className="mt-1 text-xl font-semibold text-slate-100">Report unavailable</h1>
      </div>
      <InfoBanner message={notice} />
    </>
  );
}
