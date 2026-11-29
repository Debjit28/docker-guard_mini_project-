import { ArrowRight, FileJson, KeyRound, ServerCog, TerminalSquare } from "lucide-react";
import { headers } from "next/headers";
import { DemoBanner, InfoBanner } from "@/components/banners";
import { PageHeader } from "@/components/page-header";
import { ScanTable } from "@/components/scan-table";
import { ScannerWorkbench } from "@/components/scanner-workbench";
import { getOverview } from "@/lib/scans";
import { requireSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Image Scanner",
};

export default async function ScannerPage() {
  await requireSession();
  const requestHeaders = await headers();
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host") ?? "localhost:3000";
  const protocol = requestHeaders.get("x-forwarded-proto") ?? "http";
  const configuredUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "");
  const apiUrl = configuredUrl
    ? `${configuredUrl}/api/scans`
    : `${protocol}://${host}/api/scans`;
  const overview = await getOverview();

  return (
    <>
      <PageHeader
        eyebrow="Image scanner"
        title="Scan a Docker image"
        description="Enter an image, copy the generated command, and run it on your own machine. The uploaded Trivy report will appear here and on the dashboard."
      />

      {overview.mode === "demo" && overview.notice && <DemoBanner message={overview.notice} />}

      <ScannerWorkbench apiUrl={apiUrl} />

      <section className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="panel p-5">
          <TerminalSquare className="h-5 w-5 text-cyan-400" />
          <h2 className="mt-3 text-sm font-semibold text-white">1. Run locally</h2>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            The Python script calls the Trivy binary with a safe argument list and a timeout.
            No shell concatenation is used.
          </p>
        </div>
        <div className="panel p-5">
          <FileJson className="h-5 w-5 text-cyan-400" />
          <h2 className="mt-3 text-sm font-semibold text-white">2. Export and parse</h2>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            Trivy writes JSON to a temporary file. The script extracts vulnerability IDs,
            packages, versions and severities.
          </p>
        </div>
        <div className="panel p-5">
          <KeyRound className="h-5 w-5 text-cyan-400" />
          <h2 className="mt-3 text-sm font-semibold text-white">3. Upload securely</h2>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            Parsed results are POSTed with a secret bearer token, validated by Zod, and stored in
            PostgreSQL with Prisma.
          </p>
        </div>
      </section>

      <section className="panel mt-6 overflow-hidden">
        <div className="panel-header">
          <div className="flex items-center gap-2">
            <ServerCog className="h-4 w-4 text-cyan-400" />
            <div>
              <h2 className="text-sm font-semibold text-white">Recent reports</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Rows marked DEMO are samples, not real scans
              </p>
            </div>
          </div>
        </div>
        {overview.mode === "database" && overview.notice && <InfoBanner message={overview.notice} />}
        <ScanTable scans={overview.scans.slice(0, 5)} />
      </section>

      <section className="panel mt-6 p-5">
        <h2 className="text-sm font-semibold text-white">One-time setup (PowerShell)</h2>
        <pre className="mt-4 overflow-x-auto rounded-xl border border-slate-800 bg-ink-950 p-4 text-xs leading-relaxed text-slate-300">{`Copy-Item .env.example .env
notepad .env
# Fill BETTER_AUTH_SECRET, BETTER_AUTH_URL, SCANNER_API_TOKEN and DOCKERGUARD_API_URL, then save.

winget search trivy
winget install --id AquaSecurity.Trivy -e
trivy --version

python --version
python -m pip install --upgrade pip`}</pre>
        <p className="mt-4 flex items-center gap-1 text-xs text-slate-500">
          Then run the generated command from the scan console.
          <ArrowRight className="h-3.5 w-3.5" />
        </p>
      </section>
    </>
  );
}
