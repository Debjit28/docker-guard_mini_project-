"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { severityColors } from "@/lib/format";
import type { SeverityCounts } from "@/lib/types";

export function SeverityChart({ counts }: { counts: SeverityCounts }) {
  const data = [
    { name: "Critical", value: counts.critical, color: severityColors.CRITICAL },
    { name: "High", value: counts.high, color: severityColors.HIGH },
    { name: "Medium", value: counts.medium, color: severityColors.MEDIUM },
    { name: "Low", value: counts.low, color: severityColors.LOW },
  ].filter((item) => item.value > 0);

  if (data.length === 0) {
    return (
      <div className="flex h-[260px] items-center justify-center text-sm text-slate-500">
        No vulnerabilities to chart yet.
      </div>
    );
  }

  return (
    <div>
      <div className="h-[260px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={64}
              outerRadius={100}
              paddingAngle={3}
              stroke="none"
            >
              {data.map((item) => (
                <Cell key={item.name} fill={item.color} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{
                backgroundColor: "#0b1120",
                border: "1px solid #1e293b",
                borderRadius: "12px",
                color: "#e2e8f0",
                fontSize: "12px",
              }}
              formatter={(value, name) => [`${value} findings`, String(name)]}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-3">
        {data.map((item) => (
          <div key={item.name} className="flex items-center justify-between gap-2 text-xs">
            <span className="flex items-center gap-2 text-slate-400">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: item.color }}
                aria-hidden="true"
              />
              {item.name}
            </span>
            <span className="font-semibold text-slate-200">{item.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
