import { AlertTriangle, Boxes, Bug, Circle, Flame, ShieldAlert } from "lucide-react";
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

export default async function DashboardPage() {
  await requireSession();
  const overview = await getOverview();

  return (
    <>
      <PageHeader
        eyebrow="Security overview"
        title="Dashboard"
        description="A consolidated view of Docker image findings. Real uploads and clearly labelled sample data are always shown separately."
      >
        <Link href="/scanner" className="button-primary w-full sm:w-auto">
          Scan an image
        </Link>
      </PageHeader>

      {overview.mode === "demo" && overview.notice && <DemoBanner message={overview.notice} />}
      {overview.mode === "database" && overview.notice && <InfoBanner message={overview.notice} />}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Images scanned"
          value={formatNumber(overview.imagesScanned)}
          hint={`${formatNumber(overview.scans.length)} reports in view`}
          icon={Boxes}
          accent="border-cyan-500/30 bg-cyan-500/10 text-cyan-300"
        />
        <StatCard
          label="Total vulnerabilities"
          value={formatNumber(overview.counts.total)}
          hint="Across all reports in view"
          icon={Bug}
          accent="border-violet-500/30 bg-violet-500/10 text-violet-300"
        />
        <StatCard
          label="Critical"
          value={formatNumber(overview.counts.critical)}
          hint="Fix these first"
          icon={ShieldAlert}
          accent="border-rose-500/30 bg-rose-500/10 text-rose-300"
        />
        <StatCard
          label="High"
          value={formatNumber(overview.counts.high)}
          hint="Elevated risk"
          icon={Flame}
          accent="border-orange-500/30 bg-orange-500/10 text-orange-300"
        />
        <StatCard
          label="Medium"
          value={formatNumber(overview.counts.medium)}
          hint="Plan a remediation"
          icon={AlertTriangle}
          accent="border-amber-500/30 bg-amber-500/10 text-amber-300"
        />
        <StatCard
          label="Low"
          value={formatNumber(overview.counts.low)}
          hint="Track and review"
          icon={Circle}
          accent="border-sky-500/30 bg-sky-500/10 text-sky-300"
        />
      </section>

      <section className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-5">
        <div className="panel xl:col-span-2">
          <div className="panel-header">
            <div>
              <h2 className="text-sm font-semibold text-white">Vulnerability distribution</h2>
              <p className="mt-0.5 text-xs text-slate-500">By severity, all reports in view</p>
            </div>
          </div>
          <div className="p-5">
            <SeverityChart counts={overview.counts} />
          </div>
        </div>

        <div className="panel xl:col-span-3">
          <div className="panel-header">
            <div>
              <h2 className="text-sm font-semibold text-white">Recent scan history</h2>
              <p className="mt-0.5 text-xs text-slate-500">Newest uploads and sample reports</p>
            </div>
            <Link href="/history" className="text-xs font-semibold text-cyan-400 hover:text-cyan-300">
              View all →
            </Link>
          </div>
          <ScanTable scans={overview.scans.slice(0, 5)} />
        </div>
      </section>
    </>
  );
}
