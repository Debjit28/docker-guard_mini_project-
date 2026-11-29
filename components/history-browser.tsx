"use client";

import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { ScanTable } from "@/components/scan-table";
import type { Scan } from "@/lib/types";

export function HistoryBrowser({ scans }: { scans: Scan[] }) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return scans;
    return scans.filter(
      (scan) =>
        scan.imageName.toLowerCase().includes(needle) ||
        (scan.projectName ?? "").toLowerCase().includes(needle) ||
        scan.id.toLowerCase().includes(needle),
    );
  }, [query, scans]);

  return (
    <div>
      <div className="border-b border-slate-800 px-4 py-3">
        <label htmlFor="history-search" className="sr-only">
          Search by image name or scan ID
        </label>
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            id="history-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search reports"
            className="input-field py-2 pl-9"
          />
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Showing {filtered.length} of {scans.length} reports
        </p>
      </div>
      <ScanTable
        scans={filtered}
        clickableRows
        emptyMessage={
          scans.length === 0
            ? "No real scans have been uploaded yet."
            : "No reports match that search."
        }
      />
    </div>
  );
}
