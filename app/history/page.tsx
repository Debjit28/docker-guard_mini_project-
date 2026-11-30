import type { Metadata } from "next";
import { DemoBanner, InfoBanner } from "@/components/banners";
import { HistoryBrowser } from "@/components/history-browser";
import { PageHeader } from "@/components/page-header";
import { getOverview } from "@/lib/scans";
import { requireSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  // Runs before streaming, so signed-out visitors get a real redirect status.
  await requireSession();
  return { title: "Scan History" };
}

export default async function HistoryPage() {
  const session = await requireSession();
  const overview = await getOverview(session?.user.id ?? null);

  return (
    <>
      <PageHeader
        eyebrow="Scan History"
        title="Scan history"
        description="Saved reports from analyzed images and Dockerfiles."
      />

      {overview.mode === "demo" && overview.notice && <DemoBanner message={overview.notice} />}
      {overview.mode === "database" && overview.notice && <InfoBanner message={overview.notice} />}

      <div className="panel overflow-hidden">
        <HistoryBrowser scans={overview.scans} />
      </div>
    </>
  );
}
