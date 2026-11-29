"use client";

import { CheckCircle2, ClipboardCopy, Loader2, ScanLine, ShieldCheck, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { SeverityBadge } from "@/components/severity-badge";
import type { Scan } from "@/lib/types";

type Phase = "idle" | "waiting" | "success";

interface HistoryResponse {
  mode: "database" | "demo";
  scans: Scan[];
  notice: string | null;
}

const imagePattern = /^[A-Za-z0-9][A-Za-z0-9._/:@-]*$/;

export function ScannerWorkbench({ apiUrl }: { apiUrl: string }) {
  const [image, setImage] = useState("nginx:latest");
  const [phase, setPhase] = useState<Phase>("idle");
  const [message, setMessage] = useState("");
  const [pollError, setPollError] = useState("");
  const [copied, setCopied] = useState(false);
  const [result, setResult] = useState<Scan | null>(null);
  const [startedAt, setStartedAt] = useState(0);

  const command = useMemo(
    () =>
      `python .\\scanner\\scan_image.py --image '${image}' --allow '${image}' --api-url '${apiUrl}'`,
    [image, apiUrl],
  );

  const checkForUpload = useCallback(async () => {
    try {
      const response = await fetch("/api/scans", { cache: "no-store" });
      if (!response.ok) throw new Error(`History request failed (${response.status})`);
      const data = (await response.json()) as HistoryResponse;

      const match = data.scans.find(
        (scan) =>
          scan.source === "scan" &&
          scan.imageName === image.trim() &&
          new Date(scan.finishedAt).getTime() >= startedAt,
      );

      if (match) {
        setResult(match);
        setPhase("success");
        setMessage("Upload received. The report is now saved in Neon PostgreSQL.");
        setPollError("");
        return true;
      }

      if (data.mode === "demo") {
        setPollError(
          "Still waiting. This deployment is showing demo data, so check that DATABASE_URL is set and the database migration has been applied.",
        );
      } else {
        setPollError("No new upload yet. Run the command in PowerShell, then check again.");
      }
      return false;
    } catch (err) {
      setPollError(err instanceof Error ? err.message : "Could not check scan history.");
      return false;
    }
  }, [image, startedAt]);

  useEffect(() => {
    if (phase !== "waiting") return;

    const interval = window.setInterval(() => {
      void checkForUpload();
    }, 15000);

    return () => window.clearInterval(interval);
  }, [phase, checkForUpload]);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanImage = image.trim();

    if (!cleanImage || !imagePattern.test(cleanImage) || cleanImage.includes("..")) {
      setPhase("idle");
      setResult(null);
      setMessage("Enter a valid Docker image name, for example nginx:latest or ghcr.io/org/app:v1.");
      return;
    }

    setImage(cleanImage);
    setStartedAt(Date.now());
    setResult(null);
    setPollError("");
    setCopied(false);
    setPhase("waiting");
    setMessage(
      "Command prepared. Run it in PowerShell from the project folder using only an image you are authorized to assess.",
    );
  }

  async function copyCommand() {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
    } catch {
      setMessage("Clipboard access was blocked. Select the command text and copy it manually.");
    }
  }

  return (
    <div className="panel overflow-hidden">
      <div className="panel-header">
        <div>
          <h2 className="text-sm font-semibold text-white">Scan console</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            The browser prepares the command; Trivy runs locally and uploads the JSON report.
          </p>
        </div>
        <span className="hidden items-center gap-1.5 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-xs text-cyan-300 sm:inline-flex">
          <ShieldCheck className="h-3.5 w-3.5" />
          Local execution
        </span>
      </div>

      <div className="grid grid-cols-1 gap-6 p-5 lg:grid-cols-2">
        <div>
          <form onSubmit={handleSubmit}>
            <label htmlFor="image-name" className="mb-2 block text-sm font-medium text-slate-300">
              Docker image name
            </label>
            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                id="image-name"
                value={image}
                onChange={(event) => setImage(event.target.value)}
                placeholder="nginx:latest"
                autoComplete="off"
                spellCheck={false}
                className="input-field font-mono"
              />
              <button type="submit" className="button-primary shrink-0">
                <ScanLine className="h-4 w-4" />
                Start scan
              </button>
            </div>
          </form>

          {message && (
            <div
              className={`mt-4 rounded-lg border px-4 py-3 text-sm ${
                phase === "success"
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
                  : "border-cyan-500/30 bg-cyan-500/10 text-cyan-100"
              }`}
              role="status"
            >
              <p className="flex items-start gap-2">
                {phase === "success" ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                {message}
              </p>
            </div>
          )}

          {phase === "waiting" && (
            <div className="mt-4 rounded-lg border border-slate-800 bg-ink-950/70 p-4">
              <div className="flex items-center gap-2 text-sm font-medium text-slate-200">
                <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
                Waiting for local upload...
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-500">
                This page checks the saved scan history every 15 seconds. Keep the PowerShell window
                open until the script finishes.
              </p>
              {pollError && (
                <p className="mt-3 flex items-start gap-2 text-xs text-amber-300">
                  <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  {pollError}
                </p>
              )}
              <button type="button" className="button-secondary mt-4" onClick={() => void checkForUpload()}>
                Check now
              </button>
            </div>
          )}

          {result && (
            <div className="mt-4 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-white">Latest uploaded report</p>
                  <p className="mt-0.5 text-xs text-slate-400">{result.imageName}</p>
                </div>
                <Link href={`/scans/${result.id}`} className="button-secondary">
                  Open report
                </Link>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-lg bg-ink-950/60 p-3 text-center">
                  <p className="text-xl font-semibold text-white">{result.totalVulnerabilities}</p>
                  <p className="text-xs text-slate-500">Total</p>
                </div>
                <div className="rounded-lg bg-ink-950/60 p-3 text-center">
                  <p className="text-xl font-semibold text-rose-300">{result.criticalCount}</p>
                  <p className="text-xs text-slate-500">Critical</p>
                </div>
                <div className="rounded-lg bg-ink-950/60 p-3 text-center">
                  <p className="text-xl font-semibold text-orange-300">{result.highCount}</p>
                  <p className="text-xs text-slate-500">High</p>
                </div>
                <div className="rounded-lg bg-ink-950/60 p-3 text-center">
                  <p className="text-xl font-semibold text-amber-300">{result.mediumCount}</p>
                  <p className="text-xs text-slate-500">Medium</p>
                </div>
              </div>
              {result.vulnerabilities.length > 0 && (
                <div className="mt-4 space-y-2">
                  {result.vulnerabilities.slice(0, 3).map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-ink-950/50 px-3 py-2 text-xs"
                    >
                      <span className="font-mono text-slate-300">{item.vulnerabilityId}</span>
                      <span className="text-slate-500">{item.packageName}</span>
                      <SeverityBadge severity={item.severity} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between gap-3">
            <p className="text-sm font-medium text-slate-300">PowerShell command</p>
            <button type="button" onClick={() => void copyCommand()} className="button-secondary py-1.5">
              <ClipboardCopy className="h-4 w-4" />
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
          <pre className="overflow-x-auto rounded-xl border border-slate-800 bg-ink-950 p-4 text-xs leading-relaxed text-cyan-200">
            {command}
          </pre>
          <div className="mt-4 space-y-3 text-xs leading-relaxed text-slate-400">
            <p>
              <span className="font-semibold text-slate-200">1.</span> Install Python 3 and Trivy on
              your own machine.
            </p>
            <p>
              <span className="font-semibold text-slate-200">2.</span> Put{" "}
              <code className="rounded bg-slate-800 px-1 text-cyan-200">SCAN_UPLOAD_TOKEN</code> and{" "}
              <code className="rounded bg-slate-800 px-1 text-cyan-200">DATABASE_URL</code> in{" "}
              <code className="rounded bg-slate-800 px-1 text-cyan-200">.env</code>.
            </p>
            <p>
              <span className="font-semibold text-slate-200">3.</span> Add the exact image to{" "}
              <code className="rounded bg-slate-800 px-1 text-cyan-200">DOCKERGUARD_ALLOWED_PREFIXES</code>{" "}
              or keep the generated <code className="rounded bg-slate-800 px-1 text-cyan-200">--allow</code> flag.
            </p>
            <p>
              <span className="font-semibold text-slate-200">4.</span> Paste the command into
              PowerShell at the project root. The script never uses a shell to run Trivy.
            </p>
          </div>
          <div className="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
            Vercel does not have a Docker daemon or Trivy binary. Real scans can only be created by
            the local script, and only for images you are authorized to assess.
          </div>
        </div>
      </div>
    </div>
  );
}
