import { severityColors } from "@/lib/format";
import type { Severity } from "@/lib/types";

export function SeverityBadge({ severity }: { severity: Severity }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-slate-300">
      <span
        className="h-1.5 w-1.5 rounded-full"
        style={{ backgroundColor: severityColors[severity] }}
        aria-hidden="true"
      />
      {severity.toLowerCase()}
    </span>
  );
}
