import { useEffect, useState } from "react";
import { Bar, BarChart, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { DashboardChart } from "@/hooks/use-dashboard";

/* The small bar chart on a Dashboard card. It uses the division's own colour; only a flagged bar (or the "delayed" part)
   turns red or amber. Counts or percentages only. */

const RED = "#dc2626";
const AMBER = "#d97706";

type TipProps = { active?: boolean; payload?: { value?: number; payload?: { label: string; hover?: string }; name?: string }[]; label?: string; chart: DashboardChart; unit: string };

/* What shows on hover: one line "Waiting 0–2 days: 3" when a bar carries its own wording; "Of target: 13.6%" otherwise;
   or the bar name with "New tickets: 12" underneath when the chart has a value label. */
function HoverTip({ active, payload, label, chart, unit }: TipProps) {
  if (!active || !payload?.length) return null;
  const p = payload[0];
  const value = `${p.value ?? 0}${unit}`;
  const hover = p.payload?.hover;
  return (
    <div className="rounded-lg border bg-popover px-2.5 py-1.5 text-xs shadow-md">
      {hover ? <p><b>{hover}</b>: {value}</p>
        : chart.valueLabel ? <><p className="font-semibold">{label}</p><p>{chart.valueLabel}: <b>{value}</b></p></>
        : <p><b>{label}</b>: {value}</p>}
    </div>
  );
}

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
              <Tooltip cursor={{ fill: "rgba(0,0,0,0.05)" }} content={<HoverTip chart={chart} unit={unit} />} />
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
