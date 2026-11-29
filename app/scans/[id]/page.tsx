import Link from "next/link";
import { notFound } from "next/navigation";
import { DemoBanner, InfoBanner } from "@/components/banners";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { buildRecommendations } from "@/lib/dockerfile-analysis";
import { formatDateTime, formatDuration, formatNumber, severityColors } from "@/lib/format";
import { getScanReport } from "@/lib/scans";
import { requireSession } from "@/lib/session";
import type { ConfigSeverity, DockerfileFinding, Severity } from "@/lib/types";

export const dynamic = "force-dynamic";

interface DetailPageProps {
  params: Promise<{ id: string }>;
}

const severityOrder: Severity[] = ["CRITICAL", "HIGH", "MEDIUM", "LOW", "UNKNOWN"];

const configSeverityColors: Record<ConfigSeverity, string> = {
  HIGH: severityColors.HIGH,
  MEDIUM: severityColors.MEDIUM,
  LOW: severityColors.LOW,
  INFO: "#64748b",
};

export default async function ScanDetailPage({ params }: DetailPageProps) {
  await requireSession();
  const { id } = await params;
  const { scan, notice } = await getScanReport(id);

  if (!scan) {
    if (notice) {
      return (
        <>
          <PageHeader
            eyebrow="Scan Report"
            title="Report unavailable"
            description="This report could not be loaded."
          />
          <InfoBanner message={notice} />
        </>
      );
    }
    notFound();
  }

  const isDemo = scan.source === "demo";
  const sorted = [...scan.vulnerabilities].sort(
    (a, b) => severityOrder.indexOf(a.severity) - severityOrder.indexOf(b.severity),
  );
  const configFindings: DockerfileFinding[] = scan.configFindings ?? [];
  const recommendations = buildRecommendations(configFindings, scan.vulnerabilities);

  return (
    <>
      <div className="mb-6 border-b border-slate-800 pb-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="text-xs text-slate-500">Scan report · {scan.id}</p>
            <h1 className="mt-1 text-xl font-semibold tracking-tight text-slate-100 sm:text-2xl">
              {scan.projectName ?? scan.imageName}
            </h1>
            {scan.projectName && (
              <p className="mt-1 truncate font-mono text-xs text-slate-500">{scan.imageName}</p>
            )}
          </div>
          <Link href="/history" className="text-xs font-medium text-slate-400 hover:text-white">
            Back to history
          </Link>
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 text-xs sm:grid-cols-4">
          <div>
            <dt className="text-slate-500">Scanned</dt>
            <dd className="mt-0.5 text-slate-300">{formatDateTime(scan.scannedAt)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Scanner</dt>
            <dd className="mt-0.5 text-slate-300">{scan.toolVersion ?? "Unknown"}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Duration</dt>
            <dd className="mt-0.5 text-slate-300">{formatDuration(scan.durationSeconds)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Status</dt>
            <dd className="mt-0.5 flex items-center gap-2 text-slate-300">
              <span
                className={`h-1.5 w-1.5 rounded-full ${isDemo ? "bg-amber-500" : "bg-emerald-500"}`}
                aria-hidden="true"
              />
              Completed · {isDemo ? "Sample" : "Real"}
            </dd>
          </div>
        </dl>
      </div>

      {isDemo && notice && <DemoBanner message={notice} />}
      {!isDemo && notice && <InfoBanner message={notice} />}

      <section>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-100">Summary</h2>
          <p className="text-xs text-slate-500">
            {formatNumber(scan.totalVulnerabilities)} image vulnerabilities · {configFindings.length}{" "}
            configuration findings
          </p>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-8 gap-y-4 border-y border-slate-800 py-4">
          <StatCard label="Critical" value={formatNumber(scan.criticalCount)} tone="CRITICAL" />
          <StatCard label="High" value={formatNumber(scan.highCount)} tone="HIGH" />
          <StatCard label="Medium" value={formatNumber(scan.mediumCount)} tone="MEDIUM" />
          <StatCard label="Low" value={formatNumber(scan.lowCount)} tone="LOW" />
        </div>
      </section>

      <section className="mt-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-100">Configuration findings</h2>
          <p className="text-xs text-slate-500">Static Dockerfile analysis · not CVEs</p>
        </div>

        {configFindings.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">No configuration findings recorded.</p>
        ) : (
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
        )}
      </section>

      <section className="mt-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-100">Vulnerabilities</h2>
          <p className="text-xs text-slate-500">
            {scan.vulnerabilities.length} unique findings · highest severity first
          </p>
        </div>

        {sorted.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">No image vulnerabilities were found in this scan.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead>
                <tr className="border-y border-slate-800 text-xs font-medium text-slate-500">
                  <th scope="col" className="py-2.5 pr-4 font-medium">CVE</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Package</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Installed</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Fixed</th>
                  <th scope="col" className="pl-4 py-2.5 font-medium">Severity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {sorted.map((vulnerability) => (
                  <tr key={vulnerability.id} className="align-top">
                    <td className="py-3 pr-4">
                      <p className="font-medium text-slate-100">{vulnerability.vulnerabilityId}</p>
                      <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500">
                        {vulnerability.title ?? "No title provided by the scanner"}
                      </p>
                      {vulnerability.primaryUrl && (
                        <a
                          href={vulnerability.primaryUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1 inline-block text-xs text-accent hover:text-accent-hover"
                        >
                          Reference
                        </a>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-300">{vulnerability.packageName}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-400">
                      {vulnerability.installedVersion}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-400">
                      {vulnerability.fixedVersion ?? <span className="text-slate-600">No fix</span>}
                    </td>
                    <td className="pl-4 py-3">
                      <span className="inline-flex items-center gap-2 whitespace-nowrap text-xs text-slate-300">
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: severityColors[vulnerability.severity] }}
                          aria-hidden="true"
                        />
                        {vulnerability.severity.toLowerCase()}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="mt-8">
        <h2 className="text-sm font-semibold text-slate-100">Recommendations</h2>
        <p className="mt-1 text-xs text-slate-500">Derived only from the findings above.</p>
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
