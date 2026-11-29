"use client";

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
  { key: "building", label: "Building image" },
  { key: "scanning", label: "Vulnerability scan" },
  { key: "generating", label: "Saving report" },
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

function stageSymbol(state: StageState): string {
  if (state === "done") return "✓";
  if (state === "active") return "●";
  return "○";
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
      <section className="panel">
        <div className="border-b border-slate-800 px-4 py-3">
          <h2 className="text-sm font-semibold text-slate-100">Dockerfile Analysis</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Local build and Trivy scanning are unavailable in deployed mode.
          </p>
        </div>
        <div className="px-4 py-4 text-sm leading-relaxed text-slate-400">
          <p>
            Vercel hosts authentication, scan history and reports. It never runs Docker builds,
            Trivy or local processes.
          </p>
          <p className="mt-2">
            Use a local instance to analyze a Dockerfile, or upload a report from an authorized
            local scanner.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="panel overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">Dockerfile Analysis</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Upload a Dockerfile to inspect configuration and scan the resulting image for known
            vulnerabilities.
          </p>
        </div>
        <span className="hidden items-center gap-1.5 rounded-sm border border-slate-700 bg-slate-800/40 px-2 py-0.5 text-[11px] font-medium text-slate-400 sm:inline-flex">
          <span className="h-1.5 w-1.5 rounded-full bg-slate-500" aria-hidden="true" />
          Local mode
        </span>
      </div>

      <div className="grid gap-6 p-4 sm:p-5 lg:grid-cols-2">
        <form onSubmit={(event) => void handleSubmit(event)}>
          <input
            ref={inputRef}
            type="file"
            accept=".dockerfile,Dockerfile"
            className="hidden"
            onChange={(event) => selectFile(event.target.files?.[0] ?? null)}
          />

          <div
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
            className={`rounded-md border border-dashed px-4 py-5 transition ${
              dragging ? "border-accent bg-accent/5" : "border-slate-700"
            } ${phase === "running" ? "pointer-events-none opacity-60" : ""}`}
          >
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                disabled={phase === "running"}
                className="button-secondary"
              >
                Select Dockerfile
              </button>
              <span className="text-xs text-slate-500">or drop a Dockerfile here</span>
            </div>
          </div>

          {file && (
            <p className="mt-3 truncate text-xs text-slate-400">
              {file.name} <span className="text-slate-600">· {formatBytes(file.size)}</span>
            </p>
          )}

          <label className="mt-4 flex items-start gap-2.5 text-xs leading-relaxed text-slate-400">
            <input
              type="checkbox"
              checked={authorized}
              onChange={(event) => setAuthorized(event.target.checked)}
              disabled={phase === "running"}
              className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-accent"
            />
            I own or have permission to assess this Dockerfile. Its instructions will run locally
            during the build.
          </label>

          <button
            type="submit"
            disabled={!file || !authorized || phase === "running"}
            className="button-primary mt-4 w-full"
          >
            {phase === "running" ? "Analyzing…" : "Analyze & Scan"}
          </button>

          {message && (
            <p
              role={phase === "error" ? "alert" : "status"}
              className={`mt-4 border-l-2 px-3 py-2 text-xs leading-relaxed ${
                phase === "success"
                  ? "border-emerald-500/60 text-emerald-200"
                  : phase === "error"
                    ? "border-rose-500/60 text-rose-200"
                    : "border-slate-600 text-slate-300"
              }`}
            >
              {message}
            </p>
          )}

          {result && (
            <div className="mt-4 border-t border-slate-800 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium text-slate-100">Report saved</p>
                <Link
                  href={result.reportUrl}
                  className="text-sm font-medium text-accent hover:text-accent-hover"
                >
                  Open report
                </Link>
              </div>
              <p className="mt-1 truncate font-mono text-xs text-slate-500">{result.imageName}</p>
              <p className="mt-1 text-xs text-slate-400">
                {configCount} configuration finding{configCount === 1 ? "" : "s"} ·{" "}
                {result.totalVulnerabilities} image vulnerabilities
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Critical {result.criticalCount} · High {result.highCount} · Medium {result.mediumCount} · Low {result.lowCount}
              </p>
            </div>
          )}
        </form>

        <div>
          <div className="mb-3 flex items-center justify-between gap-3">
            <h3 className="text-sm font-medium text-slate-200">Status</h3>
            {phase === "running" && (
              <span className="text-xs tabular-nums text-slate-500">
                Elapsed {elapsedLabel(elapsedSeconds)}
              </span>
            )}
          </div>

          <ol className="space-y-2.5">
            {stages.map((stage) => {
              const state = stageStates[stage.key];
              return (
                <li key={stage.key} className="flex items-start gap-3 text-sm">
                  <span
                    className={`w-4 shrink-0 text-center ${
                      state === "active"
                        ? "text-accent"
                        : state === "done"
                          ? "text-slate-300"
                          : "text-slate-600"
                    }`}
                    aria-hidden="true"
                  >
                    {stageSymbol(state)}
                  </span>
                  <span
                    className={
                      state === "pending" ? "text-slate-500" : "text-slate-200"
                    }
                  >
                    {stage.label}
                  </span>
                </li>
              );
            })}
          </ol>

          <p className="mt-5 text-xs leading-relaxed text-slate-500">
            Builds and scans run locally. Deployed environments only display saved reports.
          </p>
        </div>
      </div>
    </section>
  );
}
