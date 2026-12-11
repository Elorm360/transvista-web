"use client";

import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";
import type { InterestBreakdown } from "@/lib/dashboard/getAnalytics";

interface InterestBreakdownChartProps {
  data: InterestBreakdown[];
}

// Brand palette first (Indigo, Sunrise, Gold, Baobab), then supporting tones.
const COLORS = [
  "#1B2A5E", // indigo
  "#F28A2E", // sunrise
  "#E3B23C", // gold
  "#6E5D4E", // baobab
  "#34478A", // indigo light
  "#1F8A4C", // green
  "#A64B12", // sunrise text
  "#8B8F9C", // grey
  "#C0392B", // red
  "#5B6273", // muted
];

/**
 * InterestBreakdownChart
 *
 * Donut chart showing the distribution of members by interest.
 * Renders an empty state when there's no data.
 */
export default function InterestBreakdownChart({
  data,
}: InterestBreakdownChartProps) {
  if (data.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center">
        <p className="text-sm text-slate-400">No interest data yet.</p>
      </div>
    );
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="count"
            nameKey="interest"
            cx="50%"
            cy="50%"
            innerRadius={56}
            outerRadius={84}
            paddingAngle={2}
            stroke="none"
          >
            {data.map((_, index) => (
              <Cell key={index} fill={COLORS[index % COLORS.length]} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{
              borderRadius: "12px",
              border: "1px solid var(--color-slate-200)",
              backgroundColor: "var(--admin-surface, #ffffff)",
              fontSize: "12px",
              boxShadow: "0 4px 12px rgba(0,0,0,0.06)",
            }}
            labelStyle={{ fontWeight: 600, color: "var(--color-slate-900)" }}
            formatter={(value, name) => [`${value} members`, name]}
          />
        </PieChart>
      </ResponsiveContainer>

      {/* Legend */}
      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {data.map((item, index) => (
          <div key={item.interest} className="flex items-center gap-2 text-xs">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: COLORS[index % COLORS.length] }}
            />
            <span className="truncate text-slate-600">{item.interest}</span>
            <span className="ml-auto font-medium text-slate-900">
              {item.count}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
