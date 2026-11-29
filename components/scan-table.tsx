import { ArrowUpRight, Inbox } from "lucide-react";
import Link from "next/link";
import { SeverityBadge } from "@/components/severity-badge";
import { formatDateTime } from "@/lib/format";
import type { Scan } from "@/lib/types";

interface ScanTableProps {
  scans: Scan[];
  emptyMessage?: string;
}

export function ScanTable({ scans, emptyMessage }: ScanTableProps) {
  if (scans.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 px-6 py-14 text-center">
        <Inbox className="h-8 w-8 text-slate-600" />
        <p className="text-sm text-slate-400">
          {emptyMessage ?? "No scans yet. Run the local scanner to upload the first report."}
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead>
          <tr className="border-b border-slate-800/80 text-xs uppercase tracking-wider text-slate-500">
            <th scope="col" className="px-5 py-3 font-medium">Image</th>
            <th scope="col" className="px-5 py-3 font-medium">Scanned at</th>
            <th scope="col" className="px-5 py-3 font-medium">Findings</th>
            <th scope="col" className="px-5 py-3 font-medium">Risk</th>
            <th scope="col" className="px-5 py-3 font-medium">Status</th>
            <th scope="col" className="px-5 py-3 text-right font-medium">Report</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800/60">
          {scans.map((scan) => (
            <tr key={scan.id} className="transition hover:bg-slate-800/25">
              <td className="px-5 py-4">
                <p className="font-medium text-slate-100">{scan.imageName}</p>
                {scan.projectName && (
                  <p className="mt-0.5 truncate text-xs text-cyan-300">{scan.projectName}</p>
                )}
                <p className="mt-0.5 text-xs text-slate-500">{scan.id}</p>
              </td>
              <td className="whitespace-nowrap px-5 py-4 text-slate-400">
                {formatDateTime(scan.scannedAt)}
              </td>
              <td className="px-5 py-4 text-slate-200">{scan.totalVulnerabilities}</td>
              <td className="px-5 py-4">
                <div className="flex flex-wrap gap-1.5">
                  {scan.criticalCount > 0 && <SeverityBadge severity="CRITICAL" />}
                  {scan.highCount > 0 && <SeverityBadge severity="HIGH" />}
                  {scan.criticalCount === 0 && scan.highCount === 0 && (
                    <span className="text-xs text-emerald-400">No critical/high</span>
                  )}
                </div>
              </td>
              <td className="px-5 py-4">
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                    scan.source === "demo"
                      ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
                      : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                  }`}
                >
                  {scan.source === "demo" ? "SAMPLE · DEMO" : "COMPLETED · REAL"}
                </span>
              </td>
              <td className="px-5 py-4 text-right">
                <Link
                  href={`/scans/${scan.id}`}
                  className="inline-flex items-center gap-1 text-sm font-medium text-cyan-400 hover:text-cyan-300"
                >
                  Open <ArrowUpRight className="h-4 w-4" />
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
