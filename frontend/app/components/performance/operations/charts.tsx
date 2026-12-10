import { useId, useMemo } from "react";
import { darker, lighter } from "../charts3d";

// Charts for the Operations page: plain SVG (no chart library), 3D-look bars, smooth lines and a 3D pie, as in the approved
// mock-up. Hover text is stored in data-tip as "Title|line|line" and shown by <TipLayer> in operations-page.tsx; it is
// always rendered as text, never as HTML, because the words can come from live data.

export interface Series { n: string; c: string; v: number[] }
const W = 640, PL = 34, PB = 28, PT = 22;
const niceMax = (v: number) => {
  const small = [3, 6, 9, 12, 15, 18, 24, 30, 45, 60, 90, 120, 150, 240, 300, 450, 600, 900, 1200].find((x) => x >= v);
  if (small) return small;
  const mag = 10 ** Math.floor(Math.log10(v)); // big figures (rand): 1, 1.5, 2, 3, 4, 5, 6, 8 or 10 times a power of ten
  return [1, 1.5, 2, 3, 4, 5, 6, 8, 10].map((m) => m * mag).find((x) => x >= v) ?? v;
};
const axisNum = (v: number) => (v >= 1000 ? `${Math.round(v / 100) / 10}k` : String(v));

function Axis({ h, max, pb = PB, pt = PT, fs = 11 }: { h: number; max: number; pb?: number; pt?: number; fs?: number }) {
  return (
    <>
      {[0, 1, 2, 3].map((i) => {
        const y = h - pb - ((h - pb - pt) * i) / 3;
        return (
          <g key={i}>
            <line x1={PL} x2={W} y1={y} y2={y} style={{ stroke: `rgba(var(--w),${i ? 0.12 : 0.3})` }} strokeDasharray={i ? "3 5" : undefined} />
            <text x={PL - 7} y={y + 4} textAnchor="end" style={{ fill: "var(--ops-axis, rgba(var(--w),.7))" }} fontSize={fs}>{axisNum(Math.round((max * i) / 3))}</text>
          </g>
        );
      })}
    </>
  );
}

function Gradients({ colors, id }: { colors: string[]; id: string }) {
  const uniq = [...new Set(colors)];
  return (
    <defs>
      {uniq.map((c, i) => (
        <linearGradient key={c} id={`${id}${i}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={lighter(c, 0.28)} /><stop offset="1" stopColor={c} />
        </linearGradient>
      ))}
    </defs>
  );
}
const gradOf = (colors: string[], id: string) => (c: string) => `url(#${id}${[...new Set(colors)].indexOf(c)})`;

export function Legend({ items }: { items: { n: string; c: string }[] }) {
  return <div className="legend">{items.map((x) => <span key={x.n}><i style={{ background: x.c }} />{x.n}</span>)}</div>;
}

// `onPick` (optional) makes each bar clickable: it is given the position of the bar's label (for example to open that day's orders).
/** `fs`: axis label size (default 10.5); smaller where the chart is drawn wide */
export function Bars({ labels, series, stacked = false, h = 240, unit = "", onPick, fs = 10.5 }: { labels: string[]; series: Series[]; stacked?: boolean; h?: number; unit?: string; onPick?: (index: number) => void; fs?: number }) {
  const id = "b" + useId().replace(/:/g, "");
  const colors = series.map((s) => s.c);
  const f = gradOf(colors, id);
  const n = Math.max(labels.length, 1);
  const max = niceMax(Math.max(1, ...labels.map((_, i) => (stacked ? series.reduce((t, s) => t + (s.v[i] || 0), 0) : Math.max(...series.map((s) => s.v[i] || 0))))));
  const gw = (W - PL - 8) / n, bw = stacked ? gw * 0.62 : (gw * 0.7) / series.length, d = Math.max(3, Math.min(8, bw * 0.32)), ph = h - PB - PT;
  return (
    <svg viewBox={`0 0 ${W} ${h}`} width="100%" style={{ display: "block", overflow: "visible" }} role="img" aria-label="Bar chart">
      <Gradients colors={colors} id={id} />
      <Axis h={h} max={max} fs={fs + 0.5} />
      <g style={{ filter: "drop-shadow(0 3px 3px rgba(0,0,0,.3))" }}>
        {labels.map((l, i) => {
          const x0 = PL + gw * i + (stacked ? gw * 0.17 : gw * 0.12);
          let acc = 0;
          return series.map((se, k) => {
            const v = se.v[i] || 0, bh = (ph * v) / max, x = stacked ? x0 : x0 + bw * k, y = stacked ? h - PB - (ph * (acc + v)) / max : h - PB - bh;
            acc += v;
            if (v <= 0) return null;
            const w = bw - d - 1.5;
            return (
              <g key={`${i}-${k}`} className="bar" data-tip={`${l}|${se.n}: ${v}${unit}${onPick ? "|Click to see these orders" : ""}`} onClick={onPick ? () => onPick(i) : undefined} style={{ cursor: onPick ? "pointer" : undefined, transformOrigin: `${x + bw / 2}px ${h - PB}px`, animation: `ops-grow .7s ease ${i * 0.03}s both` }}>
                <polygon points={`${x + w},${y} ${x + w + d},${y - d} ${x + w + d},${y + bh - d} ${x + w},${y + bh}`} fill={darker(se.c, 0.32)} />
                <polygon points={`${x},${y} ${x + d},${y - d} ${x + w + d},${y - d} ${x + w},${y}`} fill={lighter(se.c, 0.5)} />
                <rect x={x} y={y} width={w} height={bh} fill={f(se.c)} />
                <rect x={x} y={y} width={Math.min(w, 3)} height={bh} fill="rgba(255,255,255,.2)" />
              </g>
            );
          });
        })}
      </g>
      {labels.map((l, i) => (
        <text key={i} x={PL + gw * i + gw / 2} y={h - 9} textAnchor="middle" style={{ fill: "var(--ops-axis, rgba(var(--w),.7))" }} fontSize={fs}>{l.length > 7 && n > 8 ? l.slice(0, 6) : l}</text>
      ))}
    </svg>
  );
}

const smooth = (p: number[][]) => {
  if (p.length < 3) return "M" + p.map((a) => a.join(",")).join("L");
  let d = `M${p[0][0]},${p[0][1]}`;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], e = p[i + 2] || c;
    d += `C${b[0] + (c[0] - a[0]) / 6},${b[1] + (c[1] - a[1]) / 6} ${c[0] - (e[0] - b[0]) / 6},${c[1] - (e[1] - b[1]) / 6} ${c[0]},${c[1]}`;
  }
  return d;
};

export function Lines({ labels, series, h = 240, unit = " orders" }: { labels: string[]; series: Series[]; h?: number; unit?: string }) {
  const id = "l" + useId().replace(/:/g, "");
  const colors = series.map((s) => s.c);
  const f = gradOf(colors, id);
  const max = niceMax(Math.max(1, ...series.flatMap((s) => s.v)));
  const n = labels.length, gw = (W - PL - 16) / Math.max(n - 1, 1), ph = h - PB - 18;
  return (
    <svg viewBox={`0 0 ${W} ${h}`} width="100%" style={{ display: "block" }} role="img" aria-label="Line chart">
      <Gradients colors={colors} id={id} />
      <Axis h={h} max={max} pt={18} />
      {labels.map((l, i) => <text key={i} x={PL + gw * i} y={h - 9} textAnchor="middle" style={{ fill: "var(--ops-axis, rgba(var(--w),.7))" }} fontSize={11}>{l}</text>)}
      {series.map((se, k) => {
        const pts = se.v.map((v, i) => [PL + gw * i, h - PB - (ph * v) / max]);
        const d = smooth(pts);
        return (
          <g key={se.n}>
            {k === 0 && <path d={`${d}L${pts[n - 1][0]},${h - PB}L${pts[0][0]},${h - PB}Z`} fill={f(se.c)} opacity={0.18} />}
            <path d={d} fill="none" stroke={se.c} strokeWidth={3.2} strokeLinecap="round" pathLength={1} strokeDasharray={1} style={{ animation: `ops-draw 1.1s ease ${k * 0.12}s both` }} />
            {pts.map((p, i) => (
              <g key={i}>
                <circle cx={p[0]} cy={p[1]} r={9} fill={se.c} opacity={0} data-tip={`${se.n}|${labels[i]}: ${se.v[i]}${unit}`} />
                <circle cx={p[0]} cy={p[1]} r={4.5} fill={se.c} stroke="var(--pk-bg2)" strokeWidth={2} pointerEvents="none" />
              </g>
            ))}
          </g>
        );
      })}
    </svg>
  );
}

export interface Part { n: string; c: string; v: number }
// A flat, round pie. Each slice fades from a lighter centre out to its full colour. `onPick` (optional) makes each slice
// clickable (it is given the slice's name).
export function Pie({ parts, onPick, max = 230 }: { parts: Part[]; onPick?: (name: string) => void; max?: number }) {
  const gid = "p" + useId().replace(/:/g, "");
  const cx = 100, cy = 100, r = 90, TAU = 2 * Math.PI;
  const tot = parts.reduce((s, p) => s + p.v, 0) || 1;
  const P = (a: number) => `${cx + r * Math.cos(a)},${cy + r * Math.sin(a)}`;
  const segs = useMemo(() => {
    let a0 = -Math.PI / 2;
    return parts.filter((p) => p.v > 0).map((p, i) => { const a1 = a0 + (TAU * p.v) / tot; const s = { p, i, a0, a1 }; a0 = a1; return s; });
  }, [parts, tot, TAU]);
  const tip = (p: Part) => `${p.n}|${p.v} (${Math.round((100 * p.v) / tot)}%)${onPick ? "|Click to see these orders" : ""}`;
  const style = (p: Part) => ({ cursor: onPick ? "pointer" : undefined });
  return (
    <svg viewBox="0 0 200 200" width="100%" style={{ maxWidth: max, display: "block", margin: "0 auto" }} role="img" aria-label="Pie chart">
      <defs>
        {segs.map(({ p, i }) => (
          <radialGradient key={i} id={`${gid}${i}`} gradientUnits="userSpaceOnUse" cx={cx} cy={cy} r={r}>
            <stop offset="0" stopColor={lighter(p.c, 0.62)} />
            <stop offset=".55" stopColor={lighter(p.c, 0.18)} />
            <stop offset="1" stopColor={p.c} />
          </radialGradient>
        ))}
      </defs>
      <g style={{ filter: "drop-shadow(0 3px 5px rgba(0,0,0,.18))" }}>
        {segs.length === 1 ? (
          <circle className="seg" cx={cx} cy={cy} r={r} fill={`url(#${gid}${segs[0].i})`} data-tip={tip(segs[0].p)} onClick={onPick ? () => onPick(segs[0].p.n) : undefined} style={style(segs[0].p)} />
        ) : segs.map(({ p, i, a0, a1 }) => (
          <path key={p.n} className="seg" onClick={onPick ? () => onPick(p.n) : undefined} style={style(p)} d={`M${cx},${cy} L${P(a0)} A${r},${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${P(a1)} Z`} fill={`url(#${gid}${i})`} stroke="var(--pk-bg2)" strokeWidth={1.5} strokeLinejoin="round" data-tip={tip(p)} />
        ))}
      </g>
    </svg>
  );
}
