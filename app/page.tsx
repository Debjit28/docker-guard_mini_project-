import type { Metadata } from "next";
import Link from "next/link";
import { DemoBanner, InfoBanner } from "@/components/banners";
import { PageHeader } from "@/components/page-header";
import { ScanTable } from "@/components/scan-table";
import { SeverityChart } from "@/components/severity-chart";
import { StatCard } from "@/components/stat-card";
import { formatNumber } from "@/lib/format";
import { getOverview } from "@/lib/scans";
import { requireSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  // Runs before streaming, so signed-out visitors get a real redirect status.
  await requireSession();
  return {};
}

export default async function DashboardPage() {
  const session = await requireSession();
  const overview = await getOverview(session?.user.id ?? null);

  return (
    <>
      <PageHeader
        eyebrow="Overview"
        title="Dashboard"
        description="Vulnerability findings from analyzed container images."
      >
        <Link href="/scanner" className="button-primary w-full sm:w-auto">
          New scan
        </Link>
      </PageHeader>

      {overview.mode === "demo" && overview.notice && <DemoBanner message={overview.notice} />}
      {overview.mode === "database" && overview.notice && <InfoBanner message={overview.notice} />}

      <section className="grid grid-cols-2 gap-x-6 gap-y-5 border-b border-slate-800 pb-6 sm:grid-cols-3 lg:grid-cols-6">
        <StatCard label="Images scanned" value={formatNumber(overview.imagesScanned)} />
        <StatCard label="Total vulnerabilities" value={formatNumber(overview.counts.total)} />
        <StatCard label="Critical" value={formatNumber(overview.counts.critical)} tone="CRITICAL" />
        <StatCard label="High" value={formatNumber(overview.counts.high)} tone="HIGH" />
        <StatCard label="Medium" value={formatNumber(overview.counts.medium)} tone="MEDIUM" />
        <StatCard label="Low" value={formatNumber(overview.counts.low)} tone="LOW" />
      </section>

      <section className="panel mt-6 overflow-hidden">
        <div className="panel-header">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">Recent scans</h2>
            <p className="mt-0.5 text-xs text-slate-500">Newest saved reports</p>
          </div>
          <Link href="/history" className="text-xs font-medium text-accent hover:text-accent-hover">
            View all
          </Link>
        </div>
        <ScanTable scans={overview.scans.slice(0, 5)} />
      </section>

      <section className="panel mt-6 p-4">
        <h2 className="text-sm font-semibold text-slate-100">Vulnerability distribution</h2>
        <p className="mt-0.5 text-xs text-slate-500">By severity across reports in view</p>
        <div className="mt-3">
          <SeverityChart counts={overview.counts} />
        </div>
      </section>
    </>
  );
}
