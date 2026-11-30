import { WHEEL_ICONS } from "./product-wheel/icons";

/* Picture-only artwork for the Tools landing cards. None of it is interactive. */

const rad = (d: number) => (d * Math.PI) / 180;
const pt = (r: number, a: number): [number, number] => [r * Math.cos(rad(a)), r * Math.sin(rad(a))];
function sector(r0: number, r1: number, a0: number, a1: number) {
  const [x0, y0] = pt(r1, a0), [x1, y1] = pt(r1, a1), [x2, y2] = pt(r0, a1), [x3, y3] = pt(r0, a0);
  return `M${x0},${y0}A${r1},${r1} 0 0 1 ${x1},${y1}L${x2},${y2}A${r0},${r0} 0 0 0 ${x3},${y3}Z`;
}

// Same six colours and icons as the real Product Wheel.
const WHEEL_SEGMENTS = [
  { color: "#0837EE", icon: "conn" },
  { color: "#6B46F5", icon: "voice" },
  { color: "#08869E", icon: "callint" },
  { color: "#1A8463", icon: "cloud" },
  { color: "#C2540E", icon: "sec" },
  { color: "#B82C72", icon: "plat" },
];

export function WheelPreview() {
  const N = WHEEL_SEGMENTS.length, SPAN = 360 / N, GAP = 1.6;
  return (
    <svg viewBox="-300 -300 600 600" className="h-full w-full" role="img" aria-label="Product Wheel preview" focusable="false">
      <circle r={286} fill="none" stroke="#C9D0E6" strokeWidth={1.5} strokeDasharray="2 9" strokeLinecap="round" />
      {WHEEL_SEGMENTS.map((s, i) => {
        const a0 = -90 + i * SPAN + GAP / 2, a1 = -90 + (i + 1) * SPAN - GAP / 2, m = -90 + (i + 0.5) * SPAN;
        const [ix, iy] = pt(165, m);
        const dots = Array.from({ length: 5 }, (_, k) => pt(256, a0 + 6 + k * ((SPAN - 12 - GAP) / 4)));
        return (
          <g key={s.icon}>
            <path d={sector(104, 224, a0, a1)} fill={s.color} fillOpacity={0.12} />
            <path d={sector(214, 224, a0, a1)} fill={s.color} />
            <g
              transform={`translate(${ix - 22},${iy - 22}) scale(1.83)`}
              fill="none" stroke={s.color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"
              dangerouslySetInnerHTML={{ __html: WHEEL_ICONS[s.icon] ?? "" }}
            />
            {dots.map(([x, y], k) => <circle key={k} cx={x} cy={y} r={7} fill="#fff" stroke={s.color} strokeWidth={3} />)}
          </g>
        );
      })}
      <circle r={94} fill="#fff" stroke="#DCE1F0" strokeWidth={2} />
      <image href="/product-wheel/logo-light.png" x={-62} y={-34} width={124} height={37} />
      <text textAnchor="middle" y={30} fontSize={13} fontWeight={700} letterSpacing={5} fill="#111">PRODUCT</text>
      <text textAnchor="middle" y={48} fontSize={13} fontWeight={700} letterSpacing={5} fill="#111">WHEEL</text>
    </svg>
  );
}

export function CalculatorArt() {
  const keys = Array.from({ length: 12 }, (_, i) => ({ x: 128 + (i % 3) * 30, y: 96 + Math.floor(i / 3) * 24 }));
  return (
    <svg viewBox="0 0 320 200" className="h-full w-full" role="img" aria-label="Calculator illustration" focusable="false">
      {/* soft bar chart behind */}
      {[60, 95, 75, 125, 105].map((h, i) => <rect key={i} x={34 + i * 18} y={170 - h} width={11} height={h} rx={3} fill="#0837EE" fillOpacity={0.12 + i * 0.04} />)}
      {[70, 110, 90, 140].map((h, i) => <rect key={i} x={236 + i * 16} y={176 - h} width={10} height={h} rx={3} fill="#6B46F5" fillOpacity={0.14 + i * 0.05} />)}
      {/* calculator */}
      <rect x={112} y={22} width={106} height={160} rx={14} fill="#fff" stroke="#C9D0E6" strokeWidth={2} />
      <rect x={122} y={32} width={86} height={38} rx={8} fill="#0837EE" />
      <text x={200} y={58} textAnchor="end" fontSize={17} fontWeight={700} fill="#fff">R 12 450</text>
      {keys.map((k, i) => (
        <rect key={i} x={k.x - 4} y={k.y - 8} width={24} height={17} rx={5}
          fill={i === 11 ? "#0837EE" : i % 3 === 2 ? "#DCE5FF" : "#F2F4FB"} stroke="#DCE1F0" />
      ))}
    </svg>
  );
}

export function ArchitectArt() {
  const box = (x: number, y: number, label: string, color: string) => (
    <g key={label}>
      <rect x={x} y={y} width={72} height={30} rx={8} fill="#fff" stroke={color} strokeWidth={2} />
      <text x={x + 36} y={y + 19} textAnchor="middle" fontSize={11} fontWeight={600} fill="#111">{label}</text>
    </g>
  );
  return (
    <svg viewBox="0 0 320 200" className="h-full w-full" role="img" aria-label="Solution blueprint illustration" focusable="false">
      <g stroke="#C9D0E6" strokeWidth={2} fill="none" strokeLinecap="round">
        <path d="M82 100 C112 100 112 52 140 52" /><path d="M82 100 H140" /><path d="M82 100 C112 100 112 148 140 148" />
        <path d="M212 52 C240 52 240 100 262 100" /><path d="M212 100 H262" /><path d="M212 148 C240 148 240 100 262 100" />
      </g>
      <circle cx={52} cy={100} r={30} fill="#0837EE" />
      <text x={52} y={96} textAnchor="middle" fontSize={10} fontWeight={700} fill="#fff">Customer</text>
      <text x={52} y={109} textAnchor="middle" fontSize={10} fontWeight={700} fill="#fff">need</text>
      {box(140, 37, "Connectivity", "#0837EE")}
      {box(140, 85, "Voice", "#6B46F5")}
      {box(140, 133, "Cloud", "#1A8463")}
      <circle cx={276} cy={100} r={22} fill="#1A8463" />
      <path d="m266 100 7 7 13-14" fill="none" stroke="#fff" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function AgentsArt() {
  const orbit = [[-70, -30, "#0837EE"], [78, -44, "#6B46F5"], [-84, 38, "#1A8463"], [64, 54, "#B82C72"]] as const;
  return (
    <svg viewBox="0 0 320 200" className="h-full w-full" role="img" aria-label="Intelligent agents illustration" focusable="false">
      <g transform="translate(160 100)">
        <ellipse rx={104} ry={34} fill="none" stroke="#C9D0E6" strokeWidth={1.5} strokeDasharray="2 7" strokeLinecap="round" transform="rotate(-14)" />
        <circle r={56} fill="#fff" stroke="#0837EE" strokeWidth={3} />
        <ellipse rx={24} ry={56} fill="none" stroke="#0837EE" strokeOpacity={0.45} strokeWidth={2} />
        <path d="M-56 0H56M-48 -26H48M-48 26H48" stroke="#0837EE" strokeOpacity={0.45} strokeWidth={2} fill="none" />
        {orbit.map(([x, y, c], i) => (
          <g key={i}>
            <line x1={0} y1={0} x2={x} y2={y} stroke={c} strokeOpacity={0.35} strokeWidth={1.5} />
            <circle cx={x} cy={y} r={11} fill={c} />
            <circle cx={x} cy={y} r={4} fill="#fff" />
          </g>
        ))}
        <path d="M0 -84 l5 12 12 5 -12 5 -5 12 -5 -12 -12 -5 12 -5z" fill="#6B46F5" />
      </g>
    </svg>
  );
}
