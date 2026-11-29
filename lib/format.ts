import type { Severity } from "@/lib/types";

export function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  }).format(new Date(value)) + " UTC";
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-US").format(value);
}

export function formatDuration(seconds: number | null): string {
  if (seconds === null) return "—";
  if (seconds < 60) return `${seconds.toFixed(1)}s`;
  return `${Math.floor(seconds / 60)}m ${Math.round(seconds % 60)}s`;
}

export const severityStyles: Record<Severity, string> = {
  CRITICAL: "border-rose-500/40 bg-rose-500/15 text-rose-300",
  HIGH: "border-orange-500/40 bg-orange-500/15 text-orange-300",
  MEDIUM: "border-amber-500/40 bg-amber-500/15 text-amber-300",
  LOW: "border-sky-500/40 bg-sky-500/15 text-sky-300",
  UNKNOWN: "border-slate-500/40 bg-slate-500/15 text-slate-300",
};

export const severityColors: Record<Severity, string> = {
  CRITICAL: "#f43f5e",
  HIGH: "#f97316",
  MEDIUM: "#f59e0b",
  LOW: "#0ea5e9",
  UNKNOWN: "#64748b",
};
