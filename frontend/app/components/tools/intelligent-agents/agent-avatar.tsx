import { useEffect, useId, useState, type CSSProperties, type ReactNode } from "react";
import type { Agent, IconKey } from "./agents";
import "./agents.css";

/* Small product / data icons drawn around each agent (centred on 0,0). */
const ICONS: Record<IconKey, (c: string) => ReactNode> = {
  wifi: (c) => <g fill="none" stroke={c} strokeWidth={2.6} strokeLinecap="round"><path d="M-10 -2q10 -10 20 0" /><path d="M-6 2.5q6 -6 12 0" /><circle cx={0} cy={7} r={1.6} fill={c} stroke="none" /></g>,
  phone: (c) => <g><rect x={-6} y={-10} width={12} height={20} rx={3} fill={c} /><circle cx={0} cy={6} r={1.6} fill="#fff" /></g>,
  cloud: (c) => <path d="M-10 6a5.5 5.5 0 0 1 1 -10a7.5 7.5 0 0 1 14 -1.5a5.5 5.5 0 0 1 2 11.5z" fill={c} />,
  shield: (c) => <path d="M0 -11l10 4v8c0 6 -5 10 -10 12c-5 -2 -10 -6 -10 -12v-8z" fill={c} />,
  db: (c) => <g fill={c}><rect x={-9} y={-9} width={18} height={5} rx={2.5} /><rect x={-9} y={-2} width={18} height={5} rx={2.5} /><rect x={-9} y={5} width={18} height={5} rx={2.5} /></g>,
  chart: (c) => <g fill={c}><rect x={-9} y={0} width={5} height={9} rx={1.5} /><rect x={-2.5} y={-6} width={5} height={15} rx={1.5} /><rect x={4} y={-10} width={5} height={19} rx={1.5} /></g>,
  calc: (c) => <g><rect x={-8} y={-10} width={16} height={20} rx={3} fill={c} /><rect x={-5} y={-7} width={10} height={5} rx={1.5} fill="#fff" /><g fill="#fff">{[-3.5, 0, 3.5].flatMap((x) => [3, 7].map((y) => <circle key={`${x}${y}`} cx={x} cy={y} r={1.4} />))}</g></g>,
  doc: (c) => <g><path d="M-7 -10h10l5 5v15h-15z" fill={c} /><g stroke="#fff" strokeWidth={1.8} strokeLinecap="round"><path d="M-3 0h7" /><path d="M-3 4h7" /></g></g>,
  chat: (c) => <path d="M-10 -8h20a2 2 0 0 1 2 2v10a2 2 0 0 1 -2 2h-9l-6 5v-5h-5a2 2 0 0 1 -2 -2v-10a2 2 0 0 1 2 -2z" fill={c} />,
  bp: (c) => <g><g fill="none" stroke={c} strokeWidth={2.4} strokeLinecap="round"><path d="M-8 -2l7 -6" /><path d="M-8 -2l7 8" /><path d="M-1 -8l9 8" /><path d="M-1 6l9 -6" /></g><g fill={c}><circle cx={-8} cy={-2} r={3} /><circle cx={-1} cy={-8} r={2.5} /><circle cx={-1} cy={6} r={2.5} /><circle cx={8} cy={0} r={3} /></g></g>,
  ticket: (c) => <g><path d="M-10 -6h20v4a3 3 0 0 0 0 6v4h-20v-4a3 3 0 0 0 0 -6z" fill={c} /><path d="M-3 -2v8" stroke="#fff" strokeWidth={1.6} strokeDasharray="1.5 2.5" /></g>,
  users: (c) => <g fill={c}><circle cx={-4} cy={-4} r={4} /><path d="M-11 9a7 6 0 0 1 14 0z" /><circle cx={6} cy={-2} r={3.2} /><path d="M1 9a6 5 0 0 1 10 0z" /></g>,
};

const TILE_SPOTS: [number, number][] = [[58, 46], [262, 46], [52, 150], [268, 150]];

export type Mood = "idle" | "thinking" | "talking" | "cheer";
export type Gesture = "thumbs" | "highfive" | null;

/* The face: each eye is open, closed (a blink) or happy (a smiling arc); the mouth is hidden, a smile or a grin. */
type Eye = "open" | "closed" | "happy";
type Mouth = "none" | "smile" | "grin";
interface Face { l: Eye; r: Eye; mouth: Mouth }
const REST: Face = { l: "open", r: "open", mouth: "none" };
const HAPPY = (mouth: Mouth): Face => ({ l: "happy", r: "happy", mouth });

/* Every so often the agent blinks (left eye, then right), smiles, grins or winks. Each agent starts half a
   second after the one before it, so they never all blink at the same moment. */
function useFace(mood: Mood, index: number): Face {
  const [face, setFace] = useState<Face>(REST);
  useEffect(() => {
    if (mood === "cheer") { setFace(HAPPY("grin")); return; }
    setFace(REST);
    if (mood === "thinking") return;
    if (typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let alive = true;
    const timers: number[] = [];
    const at = (ms: number, fn: () => void) => { timers.push(window.setTimeout(() => alive && fn(), ms)); };
    const play = (steps: [number, Face][]) => {
      steps.forEach(([ms, f]) => at(ms, () => setFace(f)));
      at(steps[steps.length - 1][0] + 60, next);
    };
    function next() {
      at(1800 + Math.random() * 2600, () => {
        const r = Math.random();
        if (r < 0.45) play([[0, { ...REST, l: "closed" }], [90, { ...REST, l: "closed", r: "closed" }], [260, { ...REST, r: "closed" }], [350, REST]]); // blink
        else if (r < 0.65) play([[0, HAPPY("smile")], [1600, REST]]); // smile
        else if (r < 0.8) play([[0, HAPPY("grin")], [1700, REST]]); // grin
        else { // wink, left or right
          const left = Math.random() < 0.5;
          play([[0, { l: left ? "happy" : "open", r: left ? "open" : "happy", mouth: "smile" }], [800, REST]]);
        }
      });
    }
    at(index * 500 + Math.random() * 300, next);
    return () => { alive = false; timers.forEach(window.clearTimeout); };
  }, [mood, index]);
  return face;
}

const SPARKS: [number, number][] = [[-70, -34], [-46, -64], [0, -76], [46, -64], [70, -34], [58, 4]];

/* A glossy, 3D-looking agent with product tiles around it. Picture only. It floats and its antenna glows
   (flickers) all the time, changes expression while idle, scans while "thinking", nods while "talking", and
   when it is selected ("cheer") it bounces, grins, shows a thumbs-up or high-five, and sparkles burst around it. */
export function AgentAvatar({ agent, mood = "idle", index = 0, gesture = null }: { agent: Agent; mood?: Mood; index?: number; gesture?: Gesture }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const { color: c, dark: d } = agent;
  const face = useFace(mood, index);

  const eye = (cx: number, shape: Eye) => (
    <g>
      <g className="ag-eye" style={{ opacity: shape === "happy" ? 0 : 1, transform: shape === "closed" ? "scaleY(.08)" : "scaleY(1)", transition: "transform .09s, opacity .12s" }}>
        <circle cx={cx} cy={97} r={11} fill={c} opacity={0.28} />
        <circle cx={cx} cy={97} r={6.5} fill={c} />
        <circle cx={cx + 2} cy={95} r={2} fill="#fff" />
      </g>
      <path d={`M${cx - 8} 100q8 -11 16 0`} fill="none" stroke={c} strokeWidth={3.4} strokeLinecap="round" style={{ opacity: shape === "happy" ? 1 : 0, transition: "opacity .12s" }} />
    </g>
  );

  return (
    <svg viewBox="0 0 320 200" className={`ag-svg ag-${mood} h-full w-full`} role="img" aria-label={`${agent.name}, ${agent.role} agent`} focusable="false">
      <defs>
        <linearGradient id={`${id}h`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#c3cdee" /></linearGradient>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c} /><stop offset="1" stopColor={d} /></linearGradient>
        <linearGradient id={`${id}e`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={d} /><stop offset="1" stopColor={c} /></linearGradient>
        <radialGradient id={`${id}s`} cx=".35" cy=".3" r=".8"><stop offset="0" stopColor="#FFF1BF" /><stop offset="1" stopColor="#F2A93B" /></radialGradient>
        <radialGradient id={`${id}v`} cx=".5" cy=".2" r=".9"><stop offset="0" stopColor="#1d2f7a" /><stop offset="1" stopColor="#070f33" /></radialGradient>
      </defs>
      <ellipse cx={160} cy={102} rx={140} ry={76} fill="none" stroke="rgba(255,255,255,.18)" strokeWidth={1.5} strokeDasharray="2 7" strokeLinecap="round" />
      {TILE_SPOTS.map(([x, y]) => <line key={`l${x}`} className="ag-line" x1={160} y1={100} x2={x} y2={y} stroke={c} strokeOpacity={0.5} strokeWidth={2} strokeDasharray="4 5" strokeLinecap="round" />)}
      {TILE_SPOTS.map(([x, y], k) => (
        <g key={`t${x}`} transform={`translate(${x} ${y})`}>
          <g className="ag-tile" style={{ animationDelay: `${k * 0.18}s` }}>
            <circle cx={2} cy={4} r={20} fill="rgba(0,0,0,.35)" />
            <circle r={20} fill="#fff" />
            <circle r={20} fill="none" stroke={c} strokeOpacity={0.35} strokeWidth={2} />
            {ICONS[agent.tiles[k]](d)}
          </g>
        </g>
      ))}
      <ellipse cx={160} cy={181} rx={56} ry={8} fill="rgba(0,0,0,.4)" />
      <g className="ag-body">
        <rect x={124} y={126} width={72} height={48} rx={22} fill={`url(#${id}b)`} />
        <ellipse cx={146} cy={136} rx={14} ry={5} fill="#fff" opacity={0.28} />
        <circle cx={160} cy={152} r={7} fill="#fff" opacity={0.92} />
        <path d="M160 146l1.8 3.7 3.7 1.8-3.7 1.8-1.8 3.7-1.8-3.7-3.7-1.8 3.7-1.8z" fill={c} />
        <line x1={160} y1={34} x2={160} y2={56} stroke="#c9d3f5" strokeWidth={4} strokeLinecap="round" />
        <circle className="ag-glow" cx={160} cy={27} r={13} fill="#FFD166" opacity={0.3} />
        <circle cx={160} cy={27} r={9} fill={`url(#${id}s)`} /><circle cx={157} cy={24} r={2.6} fill="#fff" opacity={0.85} />
        <ellipse cx={108} cy={97} rx={9} ry={17} fill={`url(#${id}e)`} /><ellipse cx={212} cy={97} rx={9} ry={17} fill={`url(#${id}e)`} />
        <rect x={112} y={56} width={96} height={80} rx={32} fill={`url(#${id}h)`} />
        <rect x={112} y={56} width={96} height={80} rx={32} fill="none" stroke="rgba(20,30,90,.18)" strokeWidth={1.5} />
        <ellipse cx={136} cy={68} rx={20} ry={7} fill="#fff" opacity={0.85} transform="rotate(-18 136 68)" />
        <path d="M116 80C130 40 190 40 204 80" fill="none" stroke={d} strokeWidth={5} strokeLinecap="round" opacity={0.9} />
        <rect x={124} y={78} width={72} height={38} rx={19} fill={`url(#${id}v)`} />
        <ellipse cx={148} cy={86} rx={22} ry={5} fill="#fff" opacity={0.14} />
        <g className="ag-eyes">{eye(144, face.l)}{eye(176, face.r)}</g>
        {/* mouth: a smile, or a grin with a white band of teeth */}
        <path d="M150 105q10 8 20 0" fill="none" stroke={c} strokeWidth={3} strokeLinecap="round" style={{ opacity: face.mouth === "smile" ? 1 : 0, transition: "opacity .12s" }} />
        <g style={{ opacity: face.mouth === "grin" ? 1 : 0, transition: "opacity .12s" }}>
          <path d="M146 103h28q-1 12 -14 12q-13 0 -14 -12z" fill="#fff" />
          <path d="M148 108h24" stroke="rgba(20,30,90,.25)" strokeWidth={1.2} />
        </g>
        <path d="M212 114q16 12 -9 22" fill="none" stroke={d} strokeWidth={3.5} strokeLinecap="round" />
        <circle className="ag-mic" cx={202} cy={136} r={4.5} fill={c} />

        {/* the arm: pops out of the body for a thumbs-up or a high-five */}
        {gesture && (
          <g className={`ag-arm ${gesture === "highfive" ? "ag-wave" : ""}`}>
            <line x1={192} y1={150} x2={228} y2={122} stroke={d} strokeWidth={10} strokeLinecap="round" />
            <line x1={192} y1={150} x2={228} y2={122} stroke={c} strokeWidth={5} strokeLinecap="round" opacity={0.6} />
            <g transform="translate(234 116)" fill="#fff" stroke={d} strokeWidth={1.6} strokeLinejoin="round">
              {gesture === "thumbs" ? (
                <>
                  <rect x={-10} y={-5} width={20} height={16} rx={6} />
                  <rect x={-3} y={-19} width={8} height={16} rx={4} transform="rotate(-8)" />
                  <path d="M-7 1h14M-7 6h14" stroke="rgba(20,30,90,.25)" fill="none" />
                </>
              ) : (
                <>
                  <rect x={-10} y={-3} width={20} height={16} rx={6} />
                  {[-9, -4.5, 0, 4.5].map((x, k) => <rect key={x} x={x - 1.8} y={-16 + (k === 0 || k === 3 ? 3 : 0)} width={4.2} height={15} rx={2.1} />)}
                  <rect x={9} y={0} width={4.2} height={11} rx={2.1} transform="rotate(32 11 5)" />
                </>
              )}
            </g>
          </g>
        )}
      </g>

      {/* sparkles burst out when the agent cheers */}
      {mood === "cheer" && SPARKS.map(([dx, dy], k) => (
        <g key={k} transform="translate(160 84)">
          <path className="ag-spark" d="M0 -6l1.8 4.2 4.2 1.8-4.2 1.8-1.8 4.2-1.8-4.2-4.2-1.8 4.2-1.8z" fill={k % 2 ? "#FFD166" : "#fff"}
            style={{ "--dx": `${dx}px`, "--dy": `${dy}px`, animationDelay: `${k * 0.07}s` } as CSSProperties} />
        </g>
      ))}
    </svg>
  );
}
