import { useId, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ART_BG } from "../tool-art";
import { AGENTS, type Agent, type IconKey } from "./agents";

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

/* A glossy, 3D-looking agent with product tiles around it. Picture only. */
export function AgentAvatar({ agent }: { agent: Agent }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const { color: c, dark: d } = agent;
  return (
    <svg viewBox="0 0 320 200" className="h-full w-full" role="img" aria-label={`${agent.name}, ${agent.role} agent`} focusable="false">
      <defs>
        <linearGradient id={`${id}h`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#c3cdee" /></linearGradient>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c} /><stop offset="1" stopColor={d} /></linearGradient>
        <linearGradient id={`${id}e`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={d} /><stop offset="1" stopColor={c} /></linearGradient>
        <radialGradient id={`${id}s`} cx=".35" cy=".3" r=".8"><stop offset="0" stopColor="#FFF1BF" /><stop offset="1" stopColor="#F2A93B" /></radialGradient>
        <radialGradient id={`${id}v`} cx=".5" cy=".2" r=".9"><stop offset="0" stopColor="#1d2f7a" /><stop offset="1" stopColor="#070f33" /></radialGradient>
      </defs>
      <ellipse cx={160} cy={102} rx={140} ry={76} fill="none" stroke="rgba(255,255,255,.18)" strokeWidth={1.5} strokeDasharray="2 7" strokeLinecap="round" />
      {TILE_SPOTS.map(([x, y]) => <line key={`l${x}`} x1={160} y1={100} x2={x} y2={y} stroke={c} strokeOpacity={0.5} strokeWidth={2} strokeDasharray="4 5" strokeLinecap="round" />)}
      {TILE_SPOTS.map(([x, y], k) => (
        <g key={`t${x}`} transform={`translate(${x} ${y})`}>
          <circle cx={2} cy={4} r={20} fill="rgba(0,0,0,.35)" />
          <circle r={20} fill="#fff" />
          <circle r={20} fill="none" stroke={c} strokeOpacity={0.35} strokeWidth={2} />
          {ICONS[agent.tiles[k]](d)}
        </g>
      ))}
      <ellipse cx={160} cy={181} rx={56} ry={8} fill="rgba(0,0,0,.4)" />
      <rect x={124} y={126} width={72} height={48} rx={22} fill={`url(#${id}b)`} />
      <ellipse cx={146} cy={136} rx={14} ry={5} fill="#fff" opacity={0.28} />
      <circle cx={160} cy={152} r={7} fill="#fff" opacity={0.92} />
      <path d="M160 146l1.8 3.7 3.7 1.8-3.7 1.8-1.8 3.7-1.8-3.7-3.7-1.8 3.7-1.8z" fill={c} />
      <line x1={160} y1={34} x2={160} y2={56} stroke="#c9d3f5" strokeWidth={4} strokeLinecap="round" />
      <circle cx={160} cy={27} r={9} fill={`url(#${id}s)`} /><circle cx={157} cy={24} r={2.6} fill="#fff" opacity={0.85} />
      <ellipse cx={108} cy={97} rx={9} ry={17} fill={`url(#${id}e)`} /><ellipse cx={212} cy={97} rx={9} ry={17} fill={`url(#${id}e)`} />
      <rect x={112} y={56} width={96} height={80} rx={32} fill={`url(#${id}h)`} />
      <rect x={112} y={56} width={96} height={80} rx={32} fill="none" stroke="rgba(20,30,90,.18)" strokeWidth={1.5} />
      <ellipse cx={136} cy={68} rx={20} ry={7} fill="#fff" opacity={0.85} transform="rotate(-18 136 68)" />
      <path d="M116 80C130 40 190 40 204 80" fill="none" stroke={d} strokeWidth={5} strokeLinecap="round" opacity={0.9} />
      <rect x={124} y={78} width={72} height={38} rx={19} fill={`url(#${id}v)`} />
      <ellipse cx={148} cy={86} rx={22} ry={5} fill="#fff" opacity={0.14} />
      <circle cx={144} cy={97} r={11} fill={c} opacity={0.28} /><circle cx={176} cy={97} r={11} fill={c} opacity={0.28} />
      <circle cx={144} cy={97} r={6.5} fill={c} /><circle cx={176} cy={97} r={6.5} fill={c} />
      <circle cx={146} cy={95} r={2} fill="#fff" /><circle cx={178} cy={95} r={2} fill="#fff" />
      <path d="M212 114q16 12 -9 22" fill="none" stroke={d} strokeWidth={3.5} strokeLinecap="round" /><circle cx={202} cy={136} r={4.5} fill={c} />
    </svg>
  );
}

const Label = ({ children }: { children: ReactNode }) => (
  <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">{children}</p>
);

function AgentCard({ a }: { a: Agent }) {
  return (
    <Card className="flex flex-col gap-0 overflow-hidden p-0">
      <div className="aspect-[16/10]" style={{ background: ART_BG }} aria-hidden="true"><AgentAvatar agent={a} /></div>
      <div className="flex flex-1 flex-col gap-4 p-5">
        <div>
          <h2 className="text-lg font-semibold">{a.name}</h2>
          <p className="text-sm text-muted-foreground">{a.role}</p>
        </div>
        <div><Label>Trained for</Label><p className="text-sm">{a.trained}</p></div>
        <div>
          <Label>Knowledge and tools</Label>
          <div className="flex flex-wrap gap-1.5">{a.knowledge.map((k) => <span key={k} className="rounded-full border bg-muted px-2.5 py-0.5 text-xs">{k}</span>)}</div>
        </div>
        <div>
          <Label>Limitations</Label>
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">{a.limitation}</p>
        </div>
        <div><Label>Use when</Label><p className="text-sm">{a.useWhen}</p></div>
        {/* Becomes "Use <name>" when this agent goes live. */}
        <Button variant="outline" disabled className="mx-auto mt-auto w-full max-w-sm">Planning in Progress!</Button>
      </div>
    </Card>
  );
}

export function AgentsPage({ agentId }: { agentId: string | null }) {
  const shown = AGENTS.filter((a) => !agentId || a.id === agentId);
  return (
    <div className="space-y-4">
      <div role="note" className="rounded-lg border-2 border-amber-400 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/30 dark:text-amber-200">
        <span className="font-semibold tracking-wide">SAMPLE PAGE.</span> This shows how the agents page will look. The agents below are proposals: names, scope and tools are still to be agreed, and none of them is live yet.
      </div>
      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {shown.map((a) => <AgentCard key={a.id} a={a} />)}
      </div>
    </div>
  );
}
