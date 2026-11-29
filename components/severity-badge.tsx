import type { Severity } from "@/lib/types";
import { severityStyles } from "@/lib/format";

export function SeverityBadge({ severity }: { severity: Severity }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-wide ${severityStyles[severity]}`}
    >
      {severity}
    </span>
  );
}
