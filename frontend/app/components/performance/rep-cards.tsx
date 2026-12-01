import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";
import { Pencil, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ART_BG, AgentsArt, ArchitectArt, CalculatorArt, WheelPreview } from "@/components/tools/tool-art";
import { C, colorOf } from "@/lib/palette";
import type { PackMonth } from "@/lib/performance-import";
import { errorMessage } from "@/hooks/use-vetting";
import { useSaveTarget, type RepPage } from "@/hooks/use-performance";
import { Bar3D, Gauge3D, Spark } from "./charts3d";

// The cards on a sales rep's page. Real data: the performance graph, customer base and SOF performance. Mock-ups for
// now (marked): personal KPIs, the AI overview and the calendar.
const fmtR = (n: number) => (Math.abs(n) >= 1_000_000 ? `R${(n / 1_000_000).toFixed(2)}M` : Math.abs(n) >= 1000 ? `R${(n / 1000).toFixed(1)}k` : `R${Math.round(n)}`);
const kTick = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : String(v));
const TICK = { fill: "rgba(255,255,255,.8)", fontSize: 10 };
const TIP = { contentStyle: { background: "#0f1e2e", border: "1px solid rgba(255,255,255,.15)", borderRadius: 6, color: "#fff", fontSize: 12 }, itemStyle: { color: "#fff" }, labelStyle: { color: "#fff" } } as const;
const shortMonth = (m: string) => m.replace(/\s+\d{4}$/, "").slice(0, 3);
const vsClass = (p: number) => (p >= 100 ? "g" : p >= 80 ? "a" : "r");
const first = (n: string) => n.split(/\s+/)[0];

export const Card = ({ title, tag, tagClass, children, className }: { title: string; tag?: string; tagClass?: string; children: ReactNode; className?: string }) => (
  <section className={`rp-card ${className ?? ""}`}>
    <h3 className="rp-ttl"><span>{title}</span>{tag && <span className={`rp-tag ${tagClass ?? ""}`}>{tag}</span>}</h3>
    {children}
  </section>
);

// The latest month that is not marked as a part month (the latest if all are).
export const latestFull = (months: PackMonth[]) => [...months].reverse().find((m) => !m.partial) ?? months[months.length - 1];

/* ---- the top section: performance over the last 12 months, % of target reached, and the target setting ---- */
function TargetDialog({ page, onClose }: { page: RepPage; onClose: () => void }) {
  const save = useSaveTarget(page.division.key, page.rep.name);
  const [mrc, setMrc] = useState(String(page.target.newMrc || ""));
  const [gp, setGp] = useState(String(page.target.nrcGp || ""));
  const submit = () => {
    const a = Number(mrc), b = Number(gp);
    if (!isFinite(a) || !isFinite(b) || a < 0 || b < 0) { toast.error("Enter targets of 0 or more."); return; }
    save.mutate({ newMrc: a, nrcGp: b }, { onSuccess: () => { toast.success("Targets saved"); onClose(); }, onError: (e) => toast.error(errorMessage(e)) });
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="text-left">
          <DialogTitle>Monthly targets for {page.rep.name}</DialogTitle>
          <DialogDescription>Set in SLiM by the rep's manager or an admin. They replace the target in the Excel workbook.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5"><Label htmlFor="t-mrc">New MRC target per month (R)</Label><Input id="t-mrc" inputMode="numeric" value={mrc} onChange={(e) => setMrc(e.target.value)} /></div>
          <div className="space-y-1.5"><Label htmlFor="t-gp">NRC gross profit target per month (R)</Label><Input id="t-gp" inputMode="numeric" value={gp} onChange={(e) => setGp(e.target.value)} /></div>
        </div>
        <DialogFooter><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={submit} disabled={save.isPending}>{save.isPending ? "Saving..." : "Save targets"}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function TrendCard({ page }: { page: RepPage }) {
  const [editing, setEditing] = useState(false);
  const months = page.months.slice(-12);
  const cur = latestFull(months);
  const target = page.target.newMrc;
  const pct = cur && target > 0 ? Math.round((cur.newMrc / target) * 100) : 0;
  const data = months.map((m) => ({ m: shortMonth(m.month), full: m.month, v: Math.round(m.newMrc), partial: m.partial }));
  const color = pct >= 100 ? "green" : pct >= 80 ? "yellow" : "red";
  return (
    <section className="rp-card">
      <h3 className="rp-ttl">
        <span>New MRC against target, last {months.length || 12} months</span>
        <span className="rp-seg" role="group" aria-label="Group by">
          <button type="button" className="on" aria-pressed="true">Month</button>
          <button type="button" disabled title="Weekly figures arrive with the live Aluxium data" aria-label="Week, available with live data">Week</button>
        </span>
      </h3>
      {months.length === 0 ? <p className="pk-empty">No monthly figures yet for this sales rep.</p> : (
        <div style={{ display: "flex", gap: 18, alignItems: "center", flexWrap: "wrap" }}>
          <div style={{ flex: "1 1 320px", minWidth: 0, height: 200 }} role="img" aria-label="Bar chart of new MRC per month against the monthly target">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 14, right: 18, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="rgba(255,255,255,.06)" vertical={false} />
                <XAxis dataKey="m" tick={TICK} />
                <YAxis tickFormatter={kTick} tick={TICK} width={40} />
                <Tooltip {...TIP} formatter={(v: number) => fmtR(v)} labelFormatter={(_, p) => p?.[0]?.payload?.full + (p?.[0]?.payload?.partial ? " (part month)" : "")} cursor={{ fill: "rgba(255,255,255,.04)" }} />
                {target > 0 && <ReferenceLine y={target} stroke={C.yellow} strokeDasharray="5 4" label={{ value: "Target", fill: C.yellow, fontSize: 10, position: "insideTopRight" }} />}
                <Bar dataKey="v" name="New MRC" fill={C.sky} shape={<Bar3D />} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div style={{ textAlign: "center", width: 170 }}>
            <Gauge3D pct={pct} color={color} label="Percent of monthly target reached" sub={cur ? shortMonth(cur.month) : ""} />
            <div style={{ fontSize: ".72rem", color: "rgba(255,255,255,.6)" }}>of the monthly target</div>
            <div style={{ fontSize: ".78rem", fontWeight: 600 }}>{fmtR(cur?.newMrc ?? 0)} of {fmtR(target)}</div>
            {page.canEditTarget && <button type="button" className="rp-btn" style={{ marginTop: 8 }} onClick={() => setEditing(true)}><Pencil size={12} aria-hidden="true" />Edit targets</button>}
          </div>
        </div>
      )}
      <p style={{ margin: "8px 0 0", fontSize: ".62rem", color: "rgba(255,255,255,.4)" }}>
        {page.target.source === "setting" ? `Target set in SLiM by ${page.target.updatedByName || "a manager"}.` : page.target.source === "pack" ? "Target from the monthly workbook until a manager sets one in SLiM." : "No target set yet."}
        {page.pack ? ` Figures from the ${page.pack.period} monthly pack.` : ""}
      </p>
      {editing && <TargetDialog page={page} onClose={() => setEditing(false)} />}
    </section>
  );
}

/* ---- card 1: personal KPIs (mock-ups, coming soon) ---- */
export function KpiCard() {
  const b3 = (vals: number[]) => {
    const max = Math.max(...vals);
    return (
      <svg viewBox="0 0 90 40" width="100%" height={38} aria-hidden="true">
        {vals.map((v, i) => { const h = (v / max) * 28; const x = 6 + i * 20; return (
          <g key={i}><polygon points={`${x + 12},${36 - h} ${x + 16},${32 - h} ${x + 16},${32} ${x + 12},${36}`} fill="#2b8f69" /><polygon points={`${x},${36 - h} ${x + 4},${32 - h} ${x + 16},${32 - h} ${x + 12},${36 - h}`} fill="#9BE8CB" /><rect x={x} y={36 - h} width="12" height={h} fill={C.green} /></g>
        ); })}
      </svg>
    );
  };
  return (
    <Card title="1. Personal KPIs" tag="Coming soon">
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
        <div><div className="rp-lbl">Meetings per week</div><Spark points={[4, 6, 5, 8, 7, 10, 9]} color="sky" /><div className="rp-num" style={{ fontSize: "1.05rem" }}>9</div></div>
        <div><div className="rp-lbl">Quote to order</div>{b3([18, 26, 14, 34])}<div className="rp-num" style={{ fontSize: "1.05rem" }}>34%</div></div>
        <div><div className="rp-lbl">Average order value</div><Spark points={[9, 12, 8, 14, 11, 16, 13]} color="yellow" /><div className="rp-num" style={{ fontSize: "1.05rem" }}>R6.2k</div></div>
      </div>
      <p style={{ margin: "8px 0 0", fontSize: ".62rem", color: "rgba(255,255,255,.4)" }}>Sample graphs. Each rep's own KPIs will be tracked here.</p>
    </Card>
  );
}

/* ---- card 2: AI overview (example only) ---- */
export function AiCard({ name }: { name: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Card title="2. AI overview" tag="Example" tagClass="ex" className="rp-ai">
      <p><b style={{ color: C.green }}>Trend.</b> New MRC has been below target for the last three months, while renewals and upgrades are strong.</p>
      <p><b style={{ color: C.yellow }}>Gap.</b> Few new connectivity orders. Many inactive accounts could be won back.</p>
      <p><b style={{ color: C.violet }}>Training.</b> Solutions Architect scenario on backup connections.</p>
      <p><b style={{ color: C.sky }}>Opportunity.</b> Several contracts end within three months: renewals plus upgrades.</p>
      {open && (
        <div style={{ borderTop: "1px solid rgba(255,255,255,.1)", paddingTop: 8, marginTop: 4 }}>
          <p><b style={{ color: C.green }}>Where the focus is.</b> Most of {first(name)}'s MRC comes from renewals and upgrades on existing resellers. New business is the smallest share.</p>
          <p><b style={{ color: C.yellow }}>Potential gaps.</b> New MRC well under target for three months, and a high share of stopped accounts.</p>
          <p><b style={{ color: C.violet }}>Training suggestions.</b> Discovery questions for new connectivity deals, and Product Wheel practice on Voice and Collaboration.</p>
          <p><b style={{ color: C.sky }}>Opportunities.</b> Contracts ending soon, and active customers with no support service.</p>
        </div>
      )}
      <button type="button" className="rp-btn" onClick={() => setOpen((v) => !v)}>{open ? "Show less" : "See the full overview"}</button>
      <p style={{ margin: "8px 0 0", fontSize: ".62rem", color: "rgba(255,255,255,.45)" }}>Example text. Suggestions to discuss, not a review. Only {first(name)}, their manager and admins see this page.</p>
    </Card>
  );
}

/* ---- card 3: customer base ---- */
export function CustomerCard({ page, onOpen, onboardUrl }: { page: RepPage; onOpen: () => void; onboardUrl?: string }) {
  const k = page.rep.clients;
  const n = (f: (c: (typeof k)[number]) => boolean) => k.filter(f).length;
  const active = n((c) => (c.kind === "billing" || c.kind === "onboarding") && c.status === "Active");
  const isNewC = n((c) => c.kind === "onboarding" && c.status === "New");
  const vetting = n((c) => c.kind === "vetting");
  const inactive = n((c) => (c.kind === "billing" && c.status === "Stopped") || (c.kind === "onboarding" && (c.status === "Suspended" || c.status === "Inactive")));
  return (
    <Card title={`3. ${first(page.rep.name)}'s customer base`}>
      <div className="rp-counts">
        <div><div className="rp-num" style={{ color: C.green }}>{active}</div><div className="rp-lbl">Active</div></div>
        <div><div className="rp-num" style={{ color: C.yellow }}>{isNewC}</div><div className="rp-lbl">New</div></div>
        <div><div className="rp-num" style={{ color: C.yellow }}>{vetting}</div><div className="rp-lbl">Vetting</div></div>
        <div><div className="rp-num" style={{ color: C.red }}>{inactive}</div><div className="rp-lbl">Inactive</div></div>
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
        <button type="button" className="rp-btn pri" onClick={onOpen}>Open customer list</button>
        {onboardUrl && <Link to={onboardUrl} className="rp-btn"><UserPlus size={13} aria-hidden="true" />Onboard a customer</Link>}
      </div>
    </Card>
  );
}

/* ---- card 4: actual SOF performance ---- */
export function SofCard({ page, onViewSofs }: { page: RepPage; onViewSofs: () => void }) {
  return (
    <Card title="4. Actual SOF performance" className="rp-wide">
      {page.months.length === 0 ? <p className="pk-empty">No figures yet.</p> : (
        <div className="pk-scroll"><table className="pk-tbl">
          <thead><tr>{["Month", "New MRC", "vs target", "Upgrade", "Renewal", "NRC GP", "SOFs"].map((h) => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>
            {page.months.map((m) => (
              <tr key={m.month}>
                <td>{m.month}{m.partial && <span style={{ fontSize: ".56rem", color: "#F8D27A", marginLeft: 4 }}>part month</span>}</td>
                <td>{fmtR(m.newMrc)}</td><td><span className={`pk-bdg ${vsClass(m.vsTargetPct)}`}>{m.vsTargetPct}%</span></td>
                <td>{fmtR(m.upgradeMrc)}</td><td>{fmtR(m.renewalMrc)}</td><td>{fmtR(m.nrcGp)}</td><td style={{ color: "rgba(255,255,255,.55)" }}>{m.sofCount}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
      <button type="button" className="rp-btn" style={{ marginTop: 10 }} onClick={onViewSofs} disabled={page.sofs.length === 0}>View SOFs ({page.sofs.length})</button>
    </Card>
  );
}

/* ---- card 5: calendar (idea, not built) ---- */
export function CalendarCard({ name }: { name: string }) {
  const days = [
    ["Mon", [["Office", C.sky]]],
    ["Tue", [["Client visit 10:00", C.green], ["Call 14:00", C.yellow]]],
    ["Wed", [["Client visit", C.green]]],
    ["Thu", [["Team meeting", C.violet]]],
    ["Fri", [["Leave", "#94A3B8"]]],
  ] as const;
  return (
    <Card title={`5. ${first(name)}'s calendar`} tag="Planned: Outlook sync">
      <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 6 }}>
        {days.map(([d, slots]) => (
          <div key={d}>
            <div className="rp-lbl" style={{ textAlign: "center", marginBottom: 4 }}>{d}</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 4, minHeight: 70 }}>{slots.map(([t, col]) => <div key={t} className="rp-slot" style={{ background: col }}>{t}</div>)}</div>
          </div>
        ))}
      </div>
      <p style={{ margin: "8px 0 0", fontSize: ".62rem", color: "rgba(255,255,255,.45)" }}>Sample week. Availability, meetings and client visits, with notes and bookings, from Outlook (Microsoft 365).</p>
    </Card>
  );
}

/* ---- card 6: SLiM tools ---- */
export function ToolsCard() {
  const tools = [
    { id: "product-wheel", name: "Product Wheel", Art: WheelPreview, on: true },
    { id: "solutions-architect", name: "Solutions Architect", Art: ArchitectArt, on: true },
    { id: "intelligent-agents", name: "Intelligent Agents", Art: AgentsArt, on: true },
    { id: "sales-calculator", name: "Sales Calculator (soon)", Art: CalculatorArt, on: false },
  ];
  return (
    <Card title="6. SLiM tools">
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 10 }}>
        {tools.map((t) => (
          <Link key={t.id} to={`/tools?tool=${t.id}`} className={`rp-tile${t.on ? "" : " off"}`} aria-disabled={!t.on}>
            <div className="rp-tile-art" style={{ background: ART_BG }} aria-hidden="true"><t.Art /></div>
            <div className="rp-tile-name">{t.name}</div>
          </Link>
        ))}
      </div>
    </Card>
  );
}

export const repColor = (name: string) => {
  const ids = ["sky", "green", "yellow", "violet", "pink", "teal", "orange", "blue"];
  let h = 0; for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return colorOf(ids[h % ids.length]);
};
