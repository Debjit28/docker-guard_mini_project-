import { DemoBanner, InfoBanner } from "@/components/banners";
import { HistoryBrowser } from "@/components/history-browser";
import { PageHeader } from "@/components/page-header";
import { getOverview } from "@/lib/scans";
import { requireSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Scan History",
};

export default async function HistoryPage() {
  await requireSession();
  const overview = await getOverview();

  return (
    <>
      <PageHeader
        eyebrow="Reports"
        title="Scan history"
        description="Browse saved reports, filter by image, and open any report to inspect individual vulnerabilities."
      />

      {overview.mode === "demo" && overview.notice && <DemoBanner message={overview.notice} />}
      {overview.mode === "database" && overview.notice && <InfoBanner message={overview.notice} />}

      <div className="panel overflow-hidden">
        <HistoryBrowser scans={overview.scans} />
      </div>
    </>
  );
}
