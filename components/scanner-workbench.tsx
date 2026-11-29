"use client";

import {
  CheckCircle2,
  Circle,
  FileCode2,
  Loader2,
  ScanLine,
  ShieldCheck,
  TriangleAlert,
  UploadCloud,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type Mode = "local" | "deployed";
type Phase = "idle" | "running" | "success" | "error";
type StageKey = "validated" | "analyzed" | "building" | "scanning" | "generating";
type StageState = "pending" | "active" | "done";

interface StreamResult {
  id: string;
  imageName: string;
  projectName: string;
  reportUrl: string;
  totalVulnerabilities: number;
  criticalCount: number;
  highCount: number;
  mediumCount: number;
  lowCount: number;
  configFindingCount: number;
  toolVersion: string | null;
  findings: Array<{
    id: string;
    vulnerabilityId: string;
    packageName: string;
    severity: string;
  }>;
}

interface StreamEvent {
  stage: string;
  message?: string;
  error?: string;
  configFindings?: unknown[];
  result?: StreamResult;
}

const filePattern = /^(Dockerfile(\.[A-Za-z0-9_-]+)?|[A-Za-z0-9_-]+\.dockerfile)$/i;
const maxFileBytes = 256_000;
const stages: Array<{ key: StageKey; label: string }> = [
  { key: "validated", label: "Dockerfile validated" },
  { key: "analyzed", label: "Configuration analyzed" },
  { key: "building", label: "Building container image..." },
  { key: "scanning", label: "Scanning image with Trivy..." },
  { key: "generating", label: "Generating security report..." },
];

const initialStages: Record<StageKey, StageState> = {
  validated: "pending",
  analyzed: "pending",
  building: "pending",
  scanning: "pending",
  generating: "pending",
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function elapsedLabel(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}

export function ScannerWorkbench({ mode }: { mode: Mode }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [authorized, setAuthorized] = useState(false);
  const [phase, setPhase] = useState<Phase>("idle");
  const [message, setMessage] = useState("");
  const [stageStates, setStageStates] = useState<Record<StageKey, StageState>>(initialStages);
  const [result, setResult] = useState<StreamResult | null>(null);
  const [startedAt, setStartedAt] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [configCount, setConfigCount] = useState(0);

  useEffect(() => {
    if (phase !== "running") return;
    const interval = window.setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [phase, startedAt]);

  function selectFile(candidate: File | null) {
    if (!candidate) return;
    if (!filePattern.test(candidate.name)) {
      setFile(null);
      setPhase("error");
      setMessage("Choose a file named Dockerfile or ending in .dockerfile.");
      return;
    }
    if (candidate.size > maxFileBytes) {
      setFile(null);
      setPhase("error");
      setMessage("That Dockerfile is larger than 256 KB.");
      return;
    }
    setFile(candidate);
    setPhase("idle");
    setMessage("");
    setResult(null);
    setConfigCount(0);
  }

  function applyStage(stage: string) {
    setStageStates((current) => {
      const next = { ...current };
      if (stage === "validated") {
        next.validated = "done";
        next.analyzed = "active";
      } else if (stage === "analyzed") {
        next.analyzed = "done";
        next.building = "active";
      } else if (stage === "built") {
        next.building = "done";
        next.scanning = "active";
      } else if (stage === "scanned") {
        next.scanning = "done";
        next.generating = "active";
      } else if (stage === "generating") {
        next.generating = "active";
      } else if (stage === "complete") {
        next.generating = "done";
      }
      return next;
    });
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file || !authorized || phase === "running") return;

    setPhase("running");
    setMessage("");
    setResult(null);
    setConfigCount(0);
    setStageStates({ ...initialStages, validated: "active" });
    setStartedAt(Date.now());
    setElapsedSeconds(0);

    const formData = new FormData();
    formData.append("dockerfile", file, file.name);
    formData.append("authorization", "on");
    formData.append("projectName", file.name);

    try {
      const response = await fetch("/api/local-scan", {
        method: "POST",
        body: formData,
        cache: "no-store",
      });
      if (!response.ok || !response.body) {
        let detail = `Local scan failed (${response.status}).`;
        try {
          const data = (await response.json()) as { error?: string };
          if (data.error) detail = data.error;
        } catch {}
        throw new Error(detail);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.trim()) continue;
          const eventData = JSON.parse(line) as StreamEvent;
          if (eventData.stage === "error") {
            throw new Error(eventData.error ?? "The local scan failed.");
          }
          if (eventData.stage === "analyzed" && Array.isArray(eventData.configFindings)) {
            setConfigCount(eventData.configFindings.length);
          }
          applyStage(eventData.stage);
          if (eventData.stage === "complete" && eventData.result) {
            setResult(eventData.result);
          }
        }
      }

      setPhase("success");
      setMessage("Security report generated and saved in PostgreSQL.");
      router.refresh();
    } catch (error) {
      setPhase("error");
      setResult(null);
      setMessage(error instanceof Error ? error.message : "The local scan could not be completed.");
    }
  }

  if (mode === "deployed") {
    return (
      <div className="panel overflow-hidden">
        <div className="panel-header">
          <div>
            <h2 className="text-sm font-semibold text-white">Dockerfile Security Scanner</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Local build and Trivy scanning are unavailable in deployed mode.
            </p>
          </div>
          <span className="hidden items-center gap-1.5 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-xs text-sky-300 sm:inline-flex">
            <ShieldCheck className="h-3.5 w-3.5" />
            Deployed mode
          </span>
        </div>
        <div className="p-5">
          <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 px-4 py-3 text-sm text-sky-100">
            Vercel hosts authentication, scan history and reports, but it never runs Docker builds,
            Trivy or local processes. Use the local scanner on an authorized machine to upload real
            reports to this deployment.
          </div>
          <div className="mt-4 grid grid-cols-1 gap-3 text-xs leading-relaxed text-slate-400 sm:grid-cols-3">
            <p>
              <span className="font-semibold text-slate-200">Deployed:</span> read and share saved
              security reports.
            </p>
            <p>
              <span className="font-semibold text-slate-200">Local:</span> upload a Dockerfile and
              let DockerGuard build and scan it.
            </p>
            <p>
              <span className="font-semibold text-slate-200">Secure:</span> the upload API still
              requires a server-side bearer token.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="panel overflow-hidden">
      <div className="panel-header">
        <div>
          <h2 className="text-sm font-semibold text-white">Dockerfile Security Scanner</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Upload a Dockerfile. DockerGuard validates it, analyzes the configuration, builds it
            locally and scans the image with Trivy.
          </p>
        </div>
        <span className="hidden items-center gap-1.5 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-xs text-cyan-300 sm:inline-flex">
          <ShieldCheck className="h-3.5 w-3.5" />
          Local mode
        </span>
      </div>

      <div className="grid grid-cols-1 gap-6 p-5 lg:grid-cols-2">
        <form onSubmit={(event) => void handleSubmit(event)}>
          <input
            ref={inputRef}
            type="file"
            accept=".dockerfile,Dockerfile"
            className="hidden"
            onChange={(event) => selectFile(event.target.files?.[0] ?? null)}
          />

          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              selectFile(event.dataTransfer.files?.[0] ?? null);
            }}
            disabled={phase === "running"}
            className={`flex w-full flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition ${
              dragging
                ? "border-cyan-400 bg-cyan-500/10"
                : "border-slate-700 bg-ink-950/40 hover:border-cyan-500/60"
            } ${phase === "running" ? "cursor-not-allowed opacity-60" : ""}`}
          >
            <UploadCloud className="h-8 w-8 text-cyan-400" />
            <span className="mt-3 text-sm font-medium text-slate-200">
              Drag &amp; drop Dockerfile
            </span>
            <span className="mt-1 text-xs text-slate-500">or click to choose a file</span>
          </button>

          {file && (
            <div className="mt-3 flex items-center gap-3 rounded-lg border border-slate-800 bg-ink-950/60 px-3 py-2">
              <FileCode2 className="h-4 w-4 shrink-0 text-cyan-400" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-slate-200">{file.name}</p>
                <p className="mt-0.5 text-xs text-slate-500">Selected · {formatBytes(file.size)}</p>
              </div>
            </div>
          )}

          <label className="mt-4 flex items-start gap-3 rounded-lg border border-slate-800 bg-ink-950/50 p-3 text-xs leading-relaxed text-slate-300">
            <input
              type="checkbox"
              checked={authorized}
              onChange={(event) => setAuthorized(event.target.checked)}
              disabled={phase === "running"}
              className="mt-0.5 h-4 w-4 shrink-0 accent-cyan-400"
            />
            <span>
              I confirm I own this Dockerfile/project or am explicitly authorized to build and
              assess it. I understand its instructions will run locally during the build.
            </span>
          </label>

          <button
            type="submit"
            disabled={!file || !authorized || phase === "running"}
            className="button-primary mt-4 w-full"
          >
            {phase === "running" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ScanLine className="h-4 w-4" />
            )}
            {phase === "running" ? "Analyzing..." : "Analyze & Scan"}
          </button>

          {message && (
            <div
              className={`mt-4 rounded-lg border px-4 py-3 text-sm ${
                phase === "success"
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
                  : phase === "error"
                    ? "border-rose-500/30 bg-rose-500/10 text-rose-200"
                    : "border-cyan-500/30 bg-cyan-500/10 text-cyan-100"
              }`}
              role={phase === "error" ? "alert" : "status"}
            >
              <p className="flex items-start gap-2">
                {phase === "success" ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                ) : phase === "error" ? (
                  <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                {message}
              </p>
            </div>
          )}

          {result && (
            <div className="mt-4 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white">Security report ready</p>
                  <p className="mt-0.5 truncate font-mono text-xs text-slate-400">
                    {result.imageName}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {configCount} configuration finding{configCount === 1 ? "" : "s"} ·{" "}
                    {result.totalVulnerabilities} image vulnerabilities
                  </p>
                </div>
                <Link href={result.reportUrl} className="button-secondary">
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
            </div>
          )}
        </form>

        <div>
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="text-sm font-medium text-slate-300">Analysis progress</p>
            {phase === "running" && (
              <span className="text-xs text-slate-500">Elapsed {elapsedLabel(elapsedSeconds)}</span>
            )}
          </div>

          <ol className="space-y-2">
            {stages.map((stage) => {
              const state = stageStates[stage.key];
              return (
                <li
                  key={stage.key}
                  className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 text-sm ${
                    state === "active"
                      ? "border-cyan-500/30 bg-cyan-500/10 text-cyan-100"
                      : state === "done"
                        ? "border-emerald-500/20 bg-emerald-500/5 text-emerald-200"
                        : "border-slate-800 bg-ink-950/40 text-slate-500"
                  }`}
                >
                  {state === "done" ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                  ) : state === "active" ? (
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                  ) : (
                    <Circle className="h-4 w-4 shrink-0" />
                  )}
                  {stage.label}
                </li>
              );
            })}
          </ol>

          <div className="mt-4 space-y-3 text-xs leading-relaxed text-slate-400">
            <p>
              Dockerfile instructions are analyzed statically. They are never executed for the
              analysis step.
            </p>
            <p>
              The local build runs in a temporary directory with a generated image name. No shell
              command is built from your file or its name.
            </p>
            <p>
              Raw Docker build output is not shown to the browser. Trivy findings are parsed from
              real JSON and stored in PostgreSQL.
            </p>
          </div>

          <div className="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
            Vercel never runs Docker or Trivy. Deployed environments only display reports uploaded
            by authorized local scanners.
          </div>
        </div>
      </div>
    </div>
  );
}
