import { useId, type ReactNode } from "react";
import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { colorOf } from "@/lib/palette";

// Chart pieces with depth, in the spirit of the Product Wheel: extruded bars, a donut with thickness, a glowing segmented
// gauge. All colours come from the shared palette (lib/palette.ts), so the charts match the rest of the app.

/* ---- colour helpers ---- */
const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
const rgb = (hex: string) => { const h = hex.replace("#", ""); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
export const mix = (hex: string, to: number, amt: number) => `rgb(${rgb(hex).map((v) => clamp(v + (to - v) * amt)).join(",")})`;
export const lighter = (hex: string, amt = 0.35) => mix(hex, 255, amt);
export const darker = (hex: string, amt = 0.3) => mix(hex, 0, amt);

/* ---- extruded bar: use as <Bar shape={<Bar3D />}> (works for vertical and horizontal bars) ---- */
export function Bar3D(props: any) {
  const { x, y, width, height, fill } = props;
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  if (!(width > 0) || !(height > 0)) return null;
  const d = Math.min(8, Math.max(3, Math.min(width, height) * 0.35)); // depth
  const base = String(fill || "#5B85FF");
  const col = base.startsWith("#") ? base : "#5B85FF";
  return (
    <g style={{ filter: "drop-shadow(0 3px 3px rgba(0,0,0,.35))" }}>
      <defs>
        <linearGradient id={`f${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={lighter(col, 0.28)} /><stop offset="1" stopColor={col} /></linearGradient>
      </defs>
      <polygon points={`${x + width},${y} ${x + width + d},${y - d} ${x + width + d},${y + height - d} ${x + width},${y + height}`} fill={darker(col, 0.32)} />
      <polygon points={`${x},${y} ${x + d},${y - d} ${x + width + d},${y - d} ${x + width},${y}`} fill={lighter(col, 0.5)} />
      <rect x={x} y={y} width={width} height={height} fill={`url(#f${uid})`} />
      <rect x={x} y={y} width={Math.min(width, 3)} height={height} fill="rgba(255,255,255,.18)" />
    </g>
  );
}

/* ---- donut with thickness ---- */
export interface Slice { name: string; value: number; color: string }
export function Donut3D({ data, legend = "right", format }: { data: Slice[]; legend?: "right" | "bottom"; format?: (v: number, name: string) => [string, string] }) {
  const live = data.filter((d) => d.value > 0);
  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        {/* the underside, a little lower and darker, gives the ring its thickness */}
        <Pie data={live} dataKey="value" nameKey="name" cx={legend === "right" ? "38%" : "50%"} cy="57%" innerRadius="46%" outerRadius="78%" stroke="none" isAnimationActive={false} legendType="none" tooltipType="none">
          {live.map((d, i) => <Cell key={i} fill={darker(d.color, 0.45)} />)}
        </Pie>
        <Pie data={live} dataKey="value" nameKey="name" cx={legend === "right" ? "38%" : "50%"} cy="50%" innerRadius="46%" outerRadius="78%" stroke="rgba(12,22,40,.7)" strokeWidth={1.5} paddingAngle={1}>
          {live.map((d, i) => <Cell key={i} fill={d.color} />)}
        </Pie>
        <Tooltip contentStyle={{ background: "#0f1e2e", border: "1px solid rgba(255,255,255,.15)", borderRadius: 6, color: "#fff", fontSize: 12 }} itemStyle={{ color: "#fff" }} formatter={format as any} />
        <Legend layout={legend === "right" ? "vertical" : "horizontal"} align={legend === "right" ? "right" : "center"} verticalAlign={legend === "right" ? "middle" : "bottom"} wrapperStyle={{ fontSize: 10, color: "#fff" }} />
      </PieChart>
    </ResponsiveContainer>
  );
}

/* ---- segmented gauge, like the Product Wheel's ring ---- */
export function Gauge3D({ pct, color = "yellow", label, sub, size = 150 }: { pct: number; color?: string; label?: string; sub?: string; size?: number }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const c = colorOf(color);
  const SEG = 40, R = 46, ring = 10;
  const shown = Math.max(0, Math.min(pct, 100));
  const on = Math.round((shown / 100) * SEG);
  const segs = Array.from({ length: SEG }, (_, i) => {
    const a0 = (i / SEG) * 2 * Math.PI - Math.PI / 2 + 0.03, a1 = ((i + 1) / SEG) * 2 * Math.PI - Math.PI / 2 - 0.03;
    const p = (r: number, a: number) => `${(50 + r * Math.cos(a)).toFixed(2)},${(50 + r * Math.sin(a)).toFixed(2)}`;
    return { i, d: `M${p(R, a0)} A${R},${R} 0 0 1 ${p(R, a1)} L${p(R - ring, a1)} A${R - ring},${R - ring} 0 0 0 ${p(R - ring, a0)} Z` };
  });
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={`${label ?? "Progress"}: ${Math.round(pct)} percent`} style={{ overflow: "visible" }}>
      <defs>
        <linearGradient id={`g${uid}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={c.color} /><stop offset="1" stopColor={c.dark} /></linearGradient>
        <filter id={`b${uid}`} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.2" /></filter>
        <radialGradient id={`c${uid}`}><stop offset="0" stopColor="#16294a" /><stop offset="1" stopColor="#0c1628" /></radialGradient>
      </defs>
      <circle cx="50" cy="52" r={R - ring - 2} fill="rgba(0,0,0,.35)" />
      <circle cx="50" cy="50" r={R - ring - 2} fill={`url(#c${uid})`} />
      <g filter={`url(#b${uid})`} opacity=".55">{segs.filter((s) => s.i < on).map((s) => <path key={s.i} d={s.d} fill={c.color} />)}</g>
      {segs.map((s) => <path key={s.i} d={s.d} fill={s.i < on ? `url(#g${uid})` : "rgba(255,255,255,.09)"} />)}
      <text x="50" y="52" textAnchor="middle" fill="#fff" fontSize="17" fontWeight="600">{Math.round(pct)}%</text>
      {sub && <text x="50" y="62" textAnchor="middle" fill="rgba(255,255,255,.55)" fontSize="5.5">{sub}</text>}
    </svg>
  );
}

/* ---- little sparkline / area for KPI cards ---- */
export function Spark({ points, color = "sky", height = 34 }: { points: number[]; color?: string; height?: number }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const c = colorOf(color).color;
  const max = Math.max(...points, 1), min = Math.min(...points, 0);
  const W = 100, H = 34;
  const xy = points.map((v, i) => [(i / (points.length - 1)) * W, H - 4 - ((v - min) / (max - min || 1)) * (H - 10)]);
  const line = xy.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={height} preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id={`s${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c} stopOpacity=".55" /><stop offset="1" stopColor={c} stopOpacity="0" /></linearGradient></defs>
      <polygon points={`0,${H} ${line} ${W},${H}`} fill={`url(#s${uid})`} />
      <polyline points={line} fill="none" stroke={c} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export const ChartFrame = ({ children, label, height }: { children: ReactNode; label: string; height: number }) => (
  <div style={{ height }} role="img" aria-label={label}>{children}</div>
);
