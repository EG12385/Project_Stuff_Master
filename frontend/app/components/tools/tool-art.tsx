import { WHEEL_ICONS } from "./product-wheel/icons";

/* Picture-only artwork for the Tools landing cards. It is drawn for the dark navy
   picture panel (#0E1F5B) and is not interactive. */

export const ART_BG = "#0E1F5B";

const rad = (d: number) => (d * Math.PI) / 180;
const pt = (r: number, a: number): [number, number] => [r * Math.cos(rad(a)), r * Math.sin(rad(a))];
function sector(r0: number, r1: number, a0: number, a1: number) {
  const [x0, y0] = pt(r1, a0), [x1, y1] = pt(r1, a1), [x2, y2] = pt(r0, a1), [x3, y3] = pt(r0, a0);
  return `M${x0},${y0}A${r1},${r1} 0 0 1 ${x1},${y1}L${x2},${y2}A${r0},${r0} 0 0 0 ${x3},${y3}Z`;
}

// Same six categories and icons as the real Product Wheel (colours lifted for the dark panel).
const WHEEL_SEGMENTS = [
  { color: "#5B85FF", icon: "conn" },
  { color: "#A58CFF", icon: "voice" },
  { color: "#3FCBE2", icon: "callint" },
  { color: "#47CD9B", icon: "cloud" },
  { color: "#FFA05C", icon: "sec" },
  { color: "#F477B6", icon: "plat" },
];

export function WheelPreview() {
  const N = WHEEL_SEGMENTS.length, SPAN = 360 / N, GAP = 1.6;
  return (
    <svg viewBox="-300 -300 600 600" className="h-full w-full" role="img" aria-label="Product Wheel preview" focusable="false">
      <circle r={286} fill="none" stroke="rgba(255,255,255,.3)" strokeWidth={1.5} strokeDasharray="2 9" strokeLinecap="round" />
      {WHEEL_SEGMENTS.map((s, i) => {
        const a0 = -90 + i * SPAN + GAP / 2, a1 = -90 + (i + 1) * SPAN - GAP / 2, m = -90 + (i + 0.5) * SPAN;
        const [ix, iy] = pt(165, m);
        const dots = Array.from({ length: 5 }, (_, k) => pt(256, a0 + 6 + k * ((SPAN - 12 - GAP) / 4)));
        return (
          <g key={s.icon}>
            <path d={sector(104, 224, a0, a1)} fill={s.color} fillOpacity={0.3} />
            <path d={sector(212, 224, a0, a1)} fill={s.color} />
            <g
              transform={`translate(${ix - 22},${iy - 22}) scale(1.83)`}
              fill="none" stroke="#fff" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"
              dangerouslySetInnerHTML={{ __html: WHEEL_ICONS[s.icon] ?? "" }}
            />
            {dots.map(([x, y], k) => <circle key={k} cx={x} cy={y} r={7} fill={ART_BG} stroke={s.color} strokeWidth={3.5} />)}
          </g>
        );
      })}
      <circle r={94} fill="#fff" />
      <image href="/product-wheel/logo-light.png" x={-62} y={-34} width={124} height={37} />
      <text textAnchor="middle" y={30} fontSize={13} fontWeight={700} letterSpacing={5} fill="#111">PRODUCT</text>
      <text textAnchor="middle" y={48} fontSize={13} fontWeight={700} letterSpacing={5} fill="#111">WHEEL</text>
    </svg>
  );
}

export function CalculatorArt() {
  const keys = Array.from({ length: 12 }, (_, i) => ({ x: 124 + (i % 3) * 30, y: 88 + Math.floor(i / 3) * 24 }));
  return (
    <svg viewBox="0 0 320 200" className="h-full w-full" role="img" aria-label="Calculator illustration" focusable="false">
      {[60, 95, 75, 125, 105].map((h, i) => <rect key={i} x={34 + i * 18} y={170 - h} width={11} height={h} rx={3} fill="#5B85FF" fillOpacity={0.3 + i * 0.1} />)}
      {[70, 110, 90, 140].map((h, i) => <rect key={i} x={236 + i * 16} y={176 - h} width={10} height={h} rx={3} fill="#A58CFF" fillOpacity={0.3 + i * 0.1} />)}
      <rect x={112} y={22} width={106} height={160} rx={14} fill="#fff" />
      <rect x={122} y={32} width={86} height={38} rx={8} fill="#1F5BFF" />
      <text x={200} y={58} textAnchor="end" fontSize={17} fontWeight={700} fill="#fff">R 12 450</text>
      {keys.map((k, i) => (
        <rect key={i} x={k.x} y={k.y} width={24} height={17} rx={5} fill={i === 11 ? "#1F5BFF" : i % 3 === 2 ? "#DCE5FF" : "#EEF0F8"} />
      ))}
    </svg>
  );
}

export function ArchitectArt() {
  const box = (x: number, y: number, label: string, color: string) => (
    <g key={label}>
      <rect x={x} y={y} width={72} height={30} rx={8} fill="#fff" stroke={color} strokeWidth={2.5} />
      <text x={x + 36} y={y + 19} textAnchor="middle" fontSize={11} fontWeight={600} fill={ART_BG}>{label}</text>
    </g>
  );
  return (
    <svg viewBox="0 0 320 200" className="h-full w-full" role="img" aria-label="Solution blueprint illustration" focusable="false">
      <g stroke="rgba(255,255,255,.4)" strokeWidth={2} fill="none" strokeLinecap="round">
        <path d="M82 100 C112 100 112 52 140 52" /><path d="M82 100 H140" /><path d="M82 100 C112 100 112 148 140 148" />
        <path d="M212 52 C240 52 240 100 262 100" /><path d="M212 100 H262" /><path d="M212 148 C240 148 240 100 262 100" />
      </g>
      <circle cx={52} cy={100} r={30} fill="#1F5BFF" />
      <text x={52} y={96} textAnchor="middle" fontSize={10} fontWeight={700} fill="#fff">Customer</text>
      <text x={52} y={109} textAnchor="middle" fontSize={10} fontWeight={700} fill="#fff">need</text>
      {box(140, 37, "Connectivity", "#5B85FF")}
      {box(140, 85, "Voice", "#A58CFF")}
      {box(140, 133, "Cloud", "#47CD9B")}
      <circle cx={276} cy={100} r={22} fill="#47CD9B" />
      <path d="m266 100 7 7 13-14" fill="none" stroke={ART_BG} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/* Globe Intelligent Agents: a friendly agent (robot with a headset) at the centre, wired to
   the products and data it works with. */
export function AgentsArt() {
  const tiles: { x: number; y: number; color: string; icon: React.ReactNode }[] = [
    { x: 62, y: 42, color: "#5B85FF", icon: <g fill="none" stroke="#5B85FF" strokeWidth={2.6} strokeLinecap="round"><path d="M-10 -2 q10 -10 20 0" /><path d="M-6 2.5 q6 -6 12 0" /><circle cx={0} cy={7} r={1.6} fill="#5B85FF" stroke="none" /></g> },
    { x: 62, y: 158, color: "#47CD9B", icon: <path d="M-10 6 a5.5 5.5 0 0 1 1 -10 a7.5 7.5 0 0 1 14 -1.5 a5.5 5.5 0 0 1 2 11.5z" fill="#47CD9B" /> },
    { x: 258, y: 42, color: "#FFA05C", icon: <path d="M0 -11 l10 4 v8 c0 6 -5 10 -10 12 c-5 -2 -10 -6 -10 -12 v-8z" fill="#FFA05C" /> },
    { x: 258, y: 158, color: "#A58CFF", icon: <g fill="#A58CFF"><rect x={-9} y={-9} width={18} height={5} rx={2.5} /><rect x={-9} y={-2} width={18} height={5} rx={2.5} /><rect x={-9} y={5} width={18} height={5} rx={2.5} /></g> },
    { x: 30, y: 100, color: "#3FCBE2", icon: <g fill="#3FCBE2"><rect x={-9} y={0} width={5} height={9} rx={1.5} /><rect x={-2.5} y={-6} width={5} height={15} rx={1.5} /><rect x={4} y={-10} width={5} height={19} rx={1.5} /></g> },
    { x: 290, y: 100, color: "#F477B6", icon: <g><rect x={-6} y={-10} width={12} height={20} rx={3} fill="#F477B6" /><circle cx={0} cy={6} r={1.6} fill="#fff" /></g> },
  ];
  return (
    <svg viewBox="0 0 320 200" className="h-full w-full" role="img" aria-label="AI agent connected to ICTGlobe products and data" focusable="false">
      <ellipse cx={160} cy={102} rx={134} ry={74} fill="none" stroke="rgba(255,255,255,.22)" strokeWidth={1.5} strokeDasharray="2 7" strokeLinecap="round" />
      {tiles.map((t) => <line key={`l${t.x}${t.y}`} x1={160} y1={100} x2={t.x} y2={t.y} stroke={t.color} strokeOpacity={0.5} strokeWidth={2} strokeDasharray="4 5" strokeLinecap="round" />)}
      {tiles.map((t) => (
        <g key={`t${t.x}${t.y}`} transform={`translate(${t.x} ${t.y})`}>
          <circle r={t.x === 30 || t.x === 290 ? 16 : 20} fill="#fff" />
          <g transform={t.x === 30 || t.x === 290 ? "scale(.85)" : undefined}>{t.icon}</g>
        </g>
      ))}
      {/* the agent */}
      <line x1={160} y1={44} x2={160} y2={58} stroke="#FFD166" strokeWidth={4} strokeLinecap="round" />
      <path d="M160 24 l4.5 10 10 4.5 -10 4.5 -4.5 10 -4.5 -10 -10 -4.5 10 -4.5z" fill="#FFD166" />
      <rect x={118} y={58} width={84} height={68} rx={22} fill="#fff" />
      <rect x={130} y={77} width={60} height={30} rx={15} fill={ART_BG} />
      <circle cx={147} cy={92} r={6.5} fill="#5B85FF" /><circle cx={173} cy={92} r={6.5} fill="#5B85FF" />
      <circle cx={149} cy={90} r={2} fill="#fff" /><circle cx={175} cy={90} r={2} fill="#fff" />
      <path d="M113 84 a7 12 0 0 0 0 24" fill="none" stroke="#47CD9B" strokeWidth={6} strokeLinecap="round" />
      <path d="M207 84 a7 12 0 0 1 0 24" fill="none" stroke="#47CD9B" strokeWidth={6} strokeLinecap="round" />
      <path d="M207 108 q14 12 -8 20" fill="none" stroke="#47CD9B" strokeWidth={3} strokeLinecap="round" />
      <rect x={134} y={132} width={52} height={22} rx={11} fill="#1F5BFF" /><circle cx={160} cy={143} r={4} fill="#fff" />
    </svg>
  );
}
