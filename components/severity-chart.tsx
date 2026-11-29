"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { severityColors } from "@/lib/format";
import type { SeverityCounts } from "@/lib/types";

export function SeverityChart({
  counts,
  includeZero = false,
}: {
  counts: SeverityCounts;
  includeZero?: boolean;
}) {
  const data = [
    { name: "Critical", value: counts.critical, color: severityColors.CRITICAL },
    { name: "High", value: counts.high, color: severityColors.HIGH },
    { name: "Medium", value: counts.medium, color: severityColors.MEDIUM },
    { name: "Low", value: counts.low, color: severityColors.LOW },
  ].filter((item) => includeZero || item.value > 0);

  if (data.length === 0) {
    return <p className="py-10 text-center text-sm text-slate-500">No findings to chart.</p>;
  }

  return (
    <div className="grid gap-4 sm:grid-cols-[220px_1fr] sm:items-center">
      <div className="h-[150px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={44}
              outerRadius={66}
              paddingAngle={2}
              stroke="none"
            >
              {data.map((item) => (
                <Cell key={item.name} fill={item.color} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{
                backgroundColor: "#101317",
                border: "1px solid #1d2229",
                borderRadius: "4px",
                color: "#e2e8f0",
                fontSize: "12px",
              }}
              formatter={(value, name) => [`${value} findings`, String(name)]}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-xs">
        {data.map((item) => (
          <div key={item.name} className="flex items-center justify-between gap-3">
            <dt className="flex items-center gap-2 text-slate-400">
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: item.color }}
                aria-hidden="true"
              />
              {item.name}
            </dt>
            <dd className="font-medium tabular-nums text-slate-200">{item.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
