"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { SeverityBadge } from "@/components/severity-badge";
import { formatDateTime } from "@/lib/format";
import type { Scan } from "@/lib/types";

interface ScanTableProps {
  scans: Scan[];
  emptyMessage?: string;
  clickableRows?: boolean;
}

export function ScanTable({ scans, emptyMessage, clickableRows = false }: ScanTableProps) {
  const router = useRouter();

  if (scans.length === 0) {
    return (
      <p className="px-4 py-12 text-center text-sm text-slate-500">
        {emptyMessage ?? "No scans yet. Run the local scanner to upload the first report."}
      </p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead>
          <tr className="border-b border-slate-800 text-xs font-medium text-slate-500">
            <th scope="col" className="px-4 py-3 font-medium">Image / project</th>
            <th scope="col" className="px-4 py-3 font-medium">Scanned</th>
            <th scope="col" className="px-4 py-3 font-medium">Findings</th>
            <th scope="col" className="px-4 py-3 font-medium">Critical / high</th>
            <th scope="col" className="px-4 py-3 font-medium">Status</th>
            <th scope="col" className="px-4 py-3 text-right font-medium">Report</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800/70">
          {scans.map((scan) => (
            <tr
              key={scan.id}
              onClick={clickableRows ? () => router.push(`/scans/${scan.id}`) : undefined}
              className={`${clickableRows ? "cursor-pointer " : ""}hover:bg-slate-800/25`}
            >
              <td className="px-4 py-3">
                <p className="font-medium text-slate-100">{scan.imageName}</p>
                {scan.projectName && (
                  <p className="mt-0.5 truncate text-xs text-slate-400">{scan.projectName}</p>
                )}
                <p className="mt-0.5 font-mono text-xs text-slate-600">{scan.id}</p>
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-slate-400">
                {formatDateTime(scan.scannedAt)}
              </td>
              <td className="px-4 py-3 font-medium tabular-nums text-slate-200">
                {scan.totalVulnerabilities}
              </td>
              <td className="px-4 py-3">
                <div className="flex flex-wrap items-center gap-3">
                  {scan.criticalCount > 0 && <SeverityBadge severity="CRITICAL" />}
                  {scan.highCount > 0 && <SeverityBadge severity="HIGH" />}
                  {scan.criticalCount === 0 && scan.highCount === 0 && (
                    <span className="text-xs text-slate-500">None</span>
                  )}
                </div>
              </td>
              <td className="px-4 py-3">
                <span className="inline-flex items-center gap-2 whitespace-nowrap text-xs text-slate-400">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      scan.source === "demo" ? "bg-amber-500" : "bg-emerald-500"
                    }`}
                    aria-hidden="true"
                  />
                  {scan.source === "demo" ? "Sample · Demo" : "Completed · Real"}
                </span>
              </td>
              <td className="px-4 py-3 text-right">
                <Link
                  href={`/scans/${scan.id}`}
                  onClick={(event) => event.stopPropagation()}
                  className="text-sm font-medium text-accent hover:text-accent-hover"
                >
                  Open
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
