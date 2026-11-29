import { FileJson, KeyRound, ServerCog, TerminalSquare } from "lucide-react";
import { DemoBanner, InfoBanner } from "@/components/banners";
import { PageHeader } from "@/components/page-header";
import { ScanTable } from "@/components/scan-table";
import { ScannerWorkbench } from "@/components/scanner-workbench";
import { getOverview } from "@/lib/scans";
import { requireSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Dockerfile Security Scanner",
};

function isLocalMode(): boolean {
  return (
    process.env.NODE_ENV === "development" && !process.env.VERCEL && process.env.VERCEL_ENV !== "production"
  );
}

export default async function ScannerPage() {
  await requireSession();
  const overview = await getOverview();
  const localMode = isLocalMode();

  return (
    <>
      <PageHeader
        eyebrow="Dockerfile security"
        title="Dockerfile Security Scanner"
        description={
          localMode
            ? "Upload a Dockerfile and let DockerGuard analyze it, build it locally, scan it with Trivy and generate a security report automatically."
            : "This deployed dashboard displays reports uploaded by authorized local scanners. Vercel hosts authentication and reports, but never runs Docker builds or Trivy."
        }
      />

      {overview.mode === "demo" && overview.notice && <DemoBanner message={overview.notice} />}

      <ScannerWorkbench mode={localMode ? "local" : "deployed"} />

      <section className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="panel p-5">
          <TerminalSquare className="h-5 w-5 text-cyan-400" />
          <h2 className="mt-3 text-sm font-semibold text-white">1. Build locally</h2>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            The local-only route builds the uploaded Dockerfile in a temporary directory using a
            generated image name and safe argument arrays.
          </p>
        </div>
        <div className="panel p-5">
          <FileJson className="h-5 w-5 text-cyan-400" />
          <h2 className="mt-3 text-sm font-semibold text-white">2. Analyze and scan</h2>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            Static configuration findings are separated from real Trivy JSON findings. No Dockerfile
            instruction is executed for the analysis step.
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

      {localMode && (
        <section className="panel mt-6 p-5">
          <h2 className="text-sm font-semibold text-white">Local scan prerequisites</h2>
          <pre className="mt-4 overflow-x-auto rounded-xl border border-slate-800 bg-ink-950 p-4 text-xs leading-relaxed text-slate-300">{`Copy-Item .env.example .env
notepad .env
# Fill BETTER_AUTH_SECRET, BETTER_AUTH_URL and SCANNER_API_TOKEN, then save.

docker --version
trivy --version
python --version

# The Docker daemon must be running locally.`}</pre>
          <p className="mt-4 text-xs text-slate-500">
            Docker and Trivy must stay on your own machine. Deployed environments must never gain
            access to the Docker socket or Trivy.
          </p>
        </section>
      )}
    </>
  );
}
