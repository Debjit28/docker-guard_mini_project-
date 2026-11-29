import { ArrowLeft, CalendarClock, Container, ExternalLink, Gauge, Wrench } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DemoBanner, InfoBanner } from "@/components/banners";
import { PageHeader } from "@/components/page-header";
import { SeverityBadge } from "@/components/severity-badge";
import { formatDateTime, formatDuration, formatNumber } from "@/lib/format";
import { getScanReport } from "@/lib/scans";
import { requireSession } from "@/lib/session";
import type { Severity } from "@/lib/types";

export const dynamic = "force-dynamic";

interface DetailPageProps {
  params: Promise<{ id: string }>;
}

const severityOrder: Severity[] = ["CRITICAL", "HIGH", "MEDIUM", "LOW", "UNKNOWN"];

export default async function ScanDetailPage({ params }: DetailPageProps) {
  await requireSession();
  const { id } = await params;
  const { scan, notice } = await getScanReport(id);

  if (!scan) {
    if (notice) {
      return (
        <>
          <PageHeader
            eyebrow="Report"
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
  const counts = [
    { label: "Total findings", value: scan.totalVulnerabilities, color: "text-white" },
    { label: "Critical", value: scan.criticalCount, color: "text-rose-300" },
    { label: "High", value: scan.highCount, color: "text-orange-300" },
    { label: "Medium", value: scan.mediumCount, color: "text-amber-300" },
    { label: "Low", value: scan.lowCount, color: "text-sky-300" },
  ];

  const sorted = [...scan.vulnerabilities].sort((a, b) => {
    return severityOrder.indexOf(a.severity) - severityOrder.indexOf(b.severity);
  });

  return (
    <>
      <PageHeader
        eyebrow={`Scan report · ${isDemo ? "DEMO" : "REAL"}`}
        title={scan.imageName}
        description={`Scanned ${formatDateTime(scan.scannedAt)} with ${scan.toolVersion ?? "an unknown Trivy version"}.`}
      >
        <Link href="/history" className="button-secondary w-full sm:w-auto">
          <ArrowLeft className="h-4 w-4" />
          Back to history
        </Link>
      </PageHeader>

      {isDemo && notice && <DemoBanner message={notice} />}
      {!isDemo && notice && <InfoBanner message={notice} />}

      <section className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {counts.map((item) => (
          <div key={item.label} className="panel p-4">
            <p className="text-xs uppercase tracking-wider text-slate-500">{item.label}</p>
            <p className={`mt-2 text-2xl font-semibold ${item.color}`}>{formatNumber(item.value)}</p>
          </div>
        ))}
      </section>

      <section className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="panel p-5 lg:col-span-2">
          <h2 className="mb-4 text-sm font-semibold text-white">Scan details</h2>
          <dl className="grid gap-4 sm:grid-cols-2">
            <div className="flex items-start gap-3">
              <Container className="mt-0.5 h-4 w-4 text-cyan-400" />
              <div>
                <dt className="text-xs text-slate-500">Image</dt>
                <dd className="mt-0.5 break-all text-sm text-slate-200">{scan.imageName}</dd>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <CalendarClock className="mt-0.5 h-4 w-4 text-cyan-400" />
              <div>
                <dt className="text-xs text-slate-500">Scanned at</dt>
                <dd className="mt-0.5 text-sm text-slate-200">{formatDateTime(scan.scannedAt)}</dd>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Gauge className="mt-0.5 h-4 w-4 text-cyan-400" />
              <div>
                <dt className="text-xs text-slate-500">Scan duration</dt>
                <dd className="mt-0.5 text-sm text-slate-200">{formatDuration(scan.durationSeconds)}</dd>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Wrench className="mt-0.5 h-4 w-4 text-cyan-400" />
              <div>
                <dt className="text-xs text-slate-500">Scanner</dt>
                <dd className="mt-0.5 text-sm text-slate-200">{scan.toolVersion ?? "—"}</dd>
              </div>
            </div>
          </dl>
        </div>

        <div className="panel p-5">
          <h2 className="mb-4 text-sm font-semibold text-white">Report identity</h2>
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between gap-3">
              <span className="text-slate-500">Report ID</span>
              <span className="break-all font-mono text-xs text-slate-300">{scan.id}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-slate-500">Source</span>
              <span
                className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${
                  isDemo
                    ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
                    : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                }`}
              >
                {isDemo ? "DEMO" : "REAL"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-slate-500">Findings stored</span>
              <span className="text-slate-200">{scan.vulnerabilities.length}</span>
            </div>
          </div>
        </div>
      </section>

      <section className="panel mt-6 overflow-hidden">
        <div className="panel-header">
          <div>
            <h2 className="text-sm font-semibold text-white">Vulnerability details</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Highest severity first · {scan.vulnerabilities.length} unique findings
            </p>
          </div>
        </div>

        {sorted.length === 0 ? (
          <div className="px-5 py-12 text-center text-sm text-emerald-400">
            No vulnerabilities were found in this image.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800/80 text-xs uppercase tracking-wider text-slate-500">
                  <th scope="col" className="px-5 py-3 font-medium">Severity</th>
                  <th scope="col" className="px-5 py-3 font-medium">Vulnerability ID</th>
                  <th scope="col" className="px-5 py-3 font-medium">Package</th>
                  <th scope="col" className="px-5 py-3 font-medium">Installed</th>
                  <th scope="col" className="px-5 py-3 font-medium">Fixed in</th>
                  <th scope="col" className="px-5 py-3 font-medium">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {sorted.map((vulnerability) => (
                  <tr key={vulnerability.id} className="align-top transition hover:bg-slate-800/25">
                    <td className="px-5 py-4">
                      <SeverityBadge severity={vulnerability.severity} />
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-medium text-slate-100">{vulnerability.vulnerabilityId}</p>
                      {vulnerability.primaryUrl && (
                        <a
                          href={vulnerability.primaryUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1 inline-flex items-center gap-1 text-xs text-cyan-400 hover:text-cyan-300"
                        >
                          Reference <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </td>
                    <td className="px-5 py-4 text-slate-300">{vulnerability.packageName}</td>
                    <td className="px-5 py-4 font-mono text-xs text-slate-300">
                      {vulnerability.installedVersion}
                    </td>
                    <td className="px-5 py-4 font-mono text-xs text-slate-300">
                      {vulnerability.fixedVersion ?? (
                        <span className="text-slate-500">No fix available</span>
                      )}
                    </td>
                    <td className="max-w-md px-5 py-4 text-xs leading-relaxed text-slate-400">
                      <p className="font-medium text-slate-300">
                        {vulnerability.title ?? "No title provided by the scanner"}
                      </p>
                      {vulnerability.description && (
                        <p className="mt-1 line-clamp-3">{vulnerability.description}</p>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
