import { DemoBanner } from "@/components/banners";
import { PageHeader } from "@/components/page-header";
import { ScannerWorkbench } from "@/components/scanner-workbench";
import { getOverview } from "@/lib/scans";
import { requireSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Scanner",
};

function isLocalMode(): boolean {
  return (
    process.env.NODE_ENV === "development" &&
    !process.env.VERCEL &&
    process.env.VERCEL_ENV !== "production"
  );
}

export default async function ScannerPage() {
  const session = await requireSession();
  const overview = await getOverview(session?.user.id ?? null);
  const localMode = isLocalMode();

  return (
    <>
      <PageHeader
        eyebrow="Scanner"
        title="Scanner"
        description={
          localMode
            ? "Upload a Dockerfile to inspect configuration and scan the resulting image for known vulnerabilities."
            : "Local builds and Trivy scans are unavailable in deployed mode. Saved reports remain available in history."
        }
      />

      {overview.mode === "demo" && overview.notice && <DemoBanner message={overview.notice} />}

      <ScannerWorkbench mode={localMode ? "local" : "deployed"} />
    </>
  );
}
