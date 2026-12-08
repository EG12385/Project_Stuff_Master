import { useEffect, useState } from "react";
import { Bar, BarChart, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { DashboardChart } from "@/hooks/use-dashboard";

/* The small bar chart on a Dashboard card. It uses the division's own colour; only a flagged bar (or the "delayed" part)
   turns red or amber. Counts or percentages only. */

const RED = "#dc2626";
const AMBER = "#d97706";

export function MiniChart({ chart, colour }: { chart: DashboardChart; colour: string }) {
  // Charts are drawn in the browser only.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const unit = chart.unit ?? "";
  const toneColour = (t?: string | null) => (t === "red" ? RED : t === "amber" ? AMBER : colour);
  const many = chart.bars.length > 8;

  return (
    <div className="space-y-1">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-foreground/70">{chart.caption}</p>
      <div className="h-[84px] w-full">
        {mounted && (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chart.bars} margin={{ top: 4, right: 4, left: 0, bottom: 0 }} barCategoryGap={many ? "12%" : "22%"}>
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: "currentColor" }} className="text-foreground/70" axisLine={false} tickLine={false} interval={many ? 1 : 0} />
              <YAxis tick={{ fontSize: 10, fill: "currentColor" }} className="text-foreground/60" axisLine={false} tickLine={false} width={36} tickCount={3} domain={[0, "auto"]} tickFormatter={(v) => `${v}${unit}`} allowDecimals={false} />
              <Tooltip cursor={{ fill: "rgba(0,0,0,0.05)" }} contentStyle={{ borderRadius: 8, fontSize: 12 }} formatter={(v: number, name: string) => [`${v}${unit}`, name]} />
              {chart.ref != null && <ReferenceLine y={chart.ref} stroke="currentColor" strokeDasharray="3 3" className="text-foreground/40" />}
              {chart.stacked ? (
                <>
                  <Bar dataKey="a" name={chart.seriesA ?? "Count"} stackId="s" fill={colour} radius={[0, 0, 2, 2]} />
                  <Bar dataKey="b" name={chart.seriesB ?? "Flagged"} stackId="s" fill={RED} radius={[3, 3, 0, 0]} />
                </>
              ) : (
                <Bar dataKey="a" name={chart.valueLabel ?? chart.caption} radius={[3, 3, 0, 0]}>
                  {chart.bars.map((b, i) => <Cell key={i} fill={toneColour(b.tone)} />)}
                </Bar>
              )}
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
