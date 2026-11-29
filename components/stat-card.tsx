import { severityColors } from "@/lib/format";
import type { Severity } from "@/lib/types";

interface StatCardProps {
  label: string;
  value: string | number;
  tone?: Severity | "default";
}

export function StatCard({ label, value, tone = "default" }: StatCardProps) {
  return (
    <div className="min-w-0">
      <div className="flex items-center gap-2">
        {tone !== "default" && (
          <span
            className="h-1.5 w-1.5 shrink-0 rounded-full"
            style={{ backgroundColor: severityColors[tone] }}
            aria-hidden="true"
          />
        )}
        <p className="text-xs text-slate-500">{label}</p>
      </div>
      <p className="mt-1 text-lg font-semibold tabular-nums text-slate-100">{value}</p>
    </div>
  );
}
