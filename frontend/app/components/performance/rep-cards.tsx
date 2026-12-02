import { useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";
import { ArrowRight, Pencil, Trash2, Upload, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ART_BG, AgentsArt, ArchitectArt, CalculatorArt, WheelPreview } from "@/components/tools/tool-art";
import { C } from "@/lib/palette";
import { QUARTER_RANGE, fiscalOf } from "@/lib/fiscal";
import type { PackMonth } from "@/lib/performance-import";
import { errorMessage } from "@/hooks/use-vetting";
import { useSaveAvatar, useSavePhoto, useSaveTarget, type RepPage } from "@/hooks/use-performance";
import { resizeImage } from "@/lib/resize-image";
import { AVATAR_IDS, CartoonAvatar, RepPicture } from "./avatars";
import { Bar3D, Gauge3D } from "./charts3d";
import { chartTheme, usePkTheme } from "./theme";

// The cards on a sales rep's page. Real data: the performance graph, customer base and SOF performance. Mock-ups for
// now (marked): personal KPIs, the AI overview and the calendar.
const fmtR = (n: number) => (Math.abs(n) >= 1_000_000 ? `R${(n / 1_000_000).toFixed(2)}M` : Math.abs(n) >= 1000 ? `R${(n / 1000).toFixed(1)}k` : `R${Math.round(n)}`);
const kTick = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : String(v));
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

/* ---------------- the top section: new MRC against target, by business quarter ---------------- */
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
          <DialogDescription>Set in SLiM by the rep's manager or an admin. A quarter's target is three months of these.</DialogDescription>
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

type View = "quarter" | "month";

export function TrendCard({ page }: { page: RepPage }) {
  const { theme } = usePkTheme();
  const { TICK, GRID, TIP, CURSOR } = chartTheme(theme);
  const [editing, setEditing] = useState(false);
  const [view, setView] = useState<View>("quarter");
  const [qPick, setQPick] = useState("");

  const tagged = useMemo(() => page.months.map((m) => ({ m, f: fiscalOf(m.month) })).filter((x): x is { m: PackMonth; f: { fy: number; q: 1 | 2 | 3 | 4 } } => !!x.f), [page.months]);
  const fy = tagged[tagged.length - 1]?.f.fy;
  const quarters = useMemo(() => [1, 2, 3, 4].map((q) => {
    const ms = tagged.filter((x) => x.f.fy === fy && x.f.q === q).map((x) => x.m);
    return { q, ms, n: ms.length, sum: ms.reduce((t, m) => t + m.newMrc, 0) };
  }), [tagged, fy]);
  const withData = quarters.filter((x) => x.n > 0);
  const latestQ = withData[withData.length - 1];
  const showAll = withData.length > 1;
  const target = page.target.newMrc;

  // month view: the months of the chosen quarter ("All quarters" when more than one has data)
  const chosen = qPick || (latestQ ? String(latestQ.q) : "all");
  const monthPool = chosen === "all" ? tagged.filter((x) => x.f.fy === fy).map((x) => x.m) : (quarters.find((x) => String(x.q) === chosen)?.ms ?? []);

  const data = view === "quarter"
    ? quarters.map((x) => ({ k: `Q${x.q}`, full: `Q${x.q} (${QUARTER_RANGE[x.q]})${x.n > 0 && x.n < 3 ? `, ${x.n} of 3 months so far` : x.n === 0 ? ", no data yet" : ""}`, v: Math.round(x.sum) }))
    : monthPool.map((m) => ({ k: shortMonth(m.month), full: m.month + (m.partial ? " (part month)" : ""), v: Math.round(m.newMrc) }));
  const refLine = view === "quarter" ? target * 3 : target;

  let pct = 0, gaugeSub = "", gaugeActual = 0, gaugeTarget = 0;
  if (view === "quarter" && latestQ) {
    gaugeActual = latestQ.sum; gaugeTarget = target * latestQ.n;
    pct = gaugeTarget > 0 ? Math.round((gaugeActual / gaugeTarget) * 100) : 0;
    gaugeSub = latestQ.n < 3 ? `Q${latestQ.q} to date` : `Q${latestQ.q}`;
  } else if (view === "month") {
    const cur = latestFull(monthPool);
    if (cur) { gaugeActual = cur.newMrc; gaugeTarget = target; pct = target > 0 ? Math.round((cur.newMrc / target) * 100) : 0; gaugeSub = shortMonth(cur.month); }
  }
  const color = pct >= 100 ? "green" : pct >= 80 ? "yellow" : "red";
  const fyText = fy !== undefined ? `FY${fy}: Mar ${fy} to Feb ${fy + 1}` : "";

  return (
    <section className="rp-card">
      <h3 className="rp-ttl">
        <span>New MRC against target{fyText && <span style={{ fontSize: ".8125rem", fontWeight: 500, marginLeft: 10, color: "rgba(var(--w),.65)" }}>{fyText}</span>}</span>
        <span className="rp-seg">
          <span className="grp" role="group" aria-label="Group by">
            <button type="button" className={view === "quarter" ? "on" : ""} aria-pressed={view === "quarter"} onClick={() => setView("quarter")}>Quarter</button>
            <button type="button" className={view === "month" ? "on" : ""} aria-pressed={view === "month"} onClick={() => setView("month")}>Month</button>
            <button type="button" disabled title="Week to date arrives with the live Aluxium data" aria-label="Week to date, available with live data">Week to date</button>
          </span>
          {view === "month" && (
            <select className="pk-select" value={chosen} onChange={(e) => setQPick(e.target.value)} aria-label="Choose the quarter">
              {showAll && <option value="all">All quarters</option>}
              {withData.map((x) => <option key={x.q} value={String(x.q)}>Q{x.q} ({QUARTER_RANGE[x.q]})</option>)}
            </select>
          )}
        </span>
      </h3>
      {tagged.length === 0 ? <p className="pk-empty">No monthly figures yet for this sales rep.</p> : (
        <div style={{ display: "flex", gap: 22, alignItems: "center", flexWrap: "wrap" }}>
          <div style={{ flex: "1 1 360px", minWidth: 0, height: 230 }} role="img" aria-label="Bar chart of new MRC against target">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 16, right: 22, left: 0, bottom: 0 }}>
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis dataKey="k" tick={TICK} />
                <YAxis tickFormatter={kTick} tick={TICK} width={44} />
                <Tooltip {...TIP} formatter={(v: number) => fmtR(v)} labelFormatter={(_, p) => p?.[0]?.payload?.full} cursor={CURSOR} />
                {refLine > 0 && <ReferenceLine y={refLine} stroke={C.yellow} strokeDasharray="5 4" label={{ value: view === "quarter" ? "Quarter target" : "Monthly target", fill: C.yellow, fontSize: 12, position: "insideTopRight" }} />}
                <Bar dataKey="v" name="New MRC" fill={C.sky} shape={<Bar3D />} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div style={{ textAlign: "center", width: 190 }}>
            <Gauge3D pct={pct} color={color} label="Percent of target reached" sub={gaugeSub} size={170} />
            <div className="rp-lbl">of the target reached</div>
            <div style={{ fontSize: "1rem", fontWeight: 700 }}>{fmtR(gaugeActual)} of {fmtR(gaugeTarget)}</div>
            {page.canEditTarget && <button type="button" className="rp-btn" style={{ marginTop: 8 }} onClick={() => setEditing(true)}><Pencil size={13} aria-hidden="true" />Edit targets</button>}
          </div>
        </div>
      )}
      <p className="rp-note">
        {page.target.source === "setting" ? `Target set in SLiM by ${page.target.updatedByName || "a manager"}.` : page.target.source === "pack" ? "Target from the monthly workbook until a manager sets one in SLiM." : "No target set yet."}
        {page.pack ? ` Figures from the ${page.pack.period} monthly pack. Weekly and full-year figures arrive with the live Aluxium data.` : ""}
      </p>
      {editing && <TargetDialog page={page} onClose={() => setEditing(false)} />}
    </section>
  );
}

/* ---------------- Personal KPIs: stacked, bigger sample graphs (coming soon) ---------------- */
export function KpiCard() {
  const { theme } = usePkTheme();
  const { TICK, GRID, TIP } = chartTheme(theme);
  const wk = ["W1", "W2", "W3", "W4", "W5", "W6", "W7", "W8"];
  const meetings = [4, 6, 5, 8, 7, 10, 9, 11].map((v, i) => ({ k: wk[i], v }));
  const conv = [18, 26, 14, 34, 22, 31].map((v, i) => ({ k: ["Jun", "Jul", "Aug", "Sep", "Oct", "Nov"][i], v }));
  const order = [9, 12, 8, 14, 11, 16, 13, 17].map((v, i) => ({ k: wk[i], v }));
  const area = (data: { k: string; v: number }[], col: string, id: string, fmt: (v: number) => string) => (
    <div style={{ height: 120 }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 14, left: 0, bottom: 0 }}>
          <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={col} stopOpacity=".55" /><stop offset="1" stopColor={col} stopOpacity=".02" /></linearGradient></defs>
          <CartesianGrid stroke={GRID} vertical={false} /><XAxis dataKey="k" tick={TICK} /><YAxis tick={TICK} width={34} />
          <Tooltip {...TIP} formatter={(v: number) => fmt(v)} />
          <Area type="monotone" dataKey="v" stroke={col} strokeWidth={2.5} fill={`url(#${id})`} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
  return (
    <Card title="Personal KPIs" tag="Coming soon">
      <div className="rp-kpi-block"><div className="rp-kpi-head"><span>Meetings per week</span><b>11</b></div>{area(meetings, C.sky, "kpi1", (v) => `${v} meetings`)}</div>
      <div className="rp-kpi-block"><div className="rp-kpi-head"><span>Quote to order conversion</span><b>31%</b></div>
        <div style={{ height: 120 }}><ResponsiveContainer width="100%" height="100%"><BarChart data={conv} margin={{ top: 14, right: 18, left: 0, bottom: 0 }}><CartesianGrid stroke={GRID} vertical={false} /><XAxis dataKey="k" tick={TICK} /><YAxis tick={TICK} width={34} tickFormatter={(v) => `${v}%`} /><Tooltip {...TIP} formatter={(v: number) => `${v}%`} /><Bar dataKey="v" name="Conversion" fill={C.green} shape={<Bar3D />} /></BarChart></ResponsiveContainer></div></div>
      <div className="rp-kpi-block"><div className="rp-kpi-head"><span>Average order value</span><b>R6.2k</b></div>{area(order, C.yellow, "kpi3", (v) => `R${v}k`)}</div>
      <p className="rp-note">Sample graphs. Each rep's own KPIs will be tracked here.</p>
    </Card>
  );
}

/* ---------------- AI overview (example only) ---------------- */
export function AiCard({ name }: { name: string }) {
  const f = first(name);
  const items = [
    { h: "Where the focus is", c: "var(--pk-good)", a: "New MRC has been below target for the last three months, while renewals and upgrades are strong.", b: `Most of ${f}'s MRC comes from renewals and upgrades on existing resellers. New business is the smallest share.` },
    { h: "Potential gaps", c: "var(--pk-warn)", a: "Few new connectivity orders. Many inactive accounts could be won back.", b: "New MRC well under target for three months, and a high share of stopped accounts." },
    { h: "Training suggestions", c: "var(--pk-violet-t)", a: "Solutions Architect scenario on backup connections.", b: "Discovery questions for new connectivity deals, and Product Wheel practice on Voice and Collaboration." },
    { h: "Opportunities", c: "var(--pk-sky-t)", a: "Several contracts end within three months: renewals plus upgrades.", b: "Contracts ending soon, and active customers with no support service." },
  ];
  return (
    <Card title="AI overview" tag="Example" tagClass="ex" className="rp-wide rp-ai">
      <div className="rp-ai-grid">
        {items.map((i) => <div key={i.h} className="rp-ai-item"><h4 style={{ color: i.c }}>{i.h}</h4><p>{i.a}</p><p>{i.b}</p></div>)}
      </div>
      <p className="rp-note">Example text. Suggestions to discuss, not a review. Only {f}, their manager and admins see this page.</p>
    </Card>
  );
}

/* ---------------- customer base ---------------- */
export function CustomerCard({ page, onOpen, onboardUrl }: { page: RepPage; onOpen: () => void; onboardUrl?: string }) {
  const k = page.rep.clients;
  const n = (f: (c: (typeof k)[number]) => boolean) => k.filter(f).length;
  const active = n((c) => (c.kind === "billing" || c.kind === "onboarding") && c.status === "Active");
  const isNewC = n((c) => c.kind === "onboarding" && c.status === "New");
  const vetting = n((c) => c.kind === "vetting");
  const inactive = n((c) => (c.kind === "billing" && c.status === "Stopped") || (c.kind === "onboarding" && (c.status === "Suspended" || c.status === "Inactive")));
  const hl = page.highlight, ac = page.account;
  return (
    <Card title={`${first(page.rep.name)}'s customer base`} className="rp-cust">
      <div className="rp-counts">
        <div><div className="rp-num pk-good">{active}</div><div className="rp-lbl">Active</div></div>
        <div><div className="rp-num pk-warn">{isNewC}</div><div className="rp-lbl">New</div></div>
        <div><div className="rp-num pk-warn">{vetting}</div><div className="rp-lbl">Vetting</div></div>
        <div><div className="rp-num pk-bad">{inactive}</div><div className="rp-lbl">Inactive</div></div>
      </div>
      <div className="rp-hl">
        {hl ? (
          <>
            <div className="rp-hl-ttl">{hl.icon ? `${hl.icon} ` : ""}{hl.name}</div>
            {hl.lines.map(([a, b]) => <div key={a} className="pk-rpc-hl-line"><b>{a}</b><span>{b}</span></div>)}
          </>
        ) : (
          <div className="pk-rpc-hl-line"><b>Portfolio mix</b><span>Direct: {ac?.direct ?? 0} · Resellers: {ac?.resellers ?? 0} · VSP: {ac?.vsp ?? 0}</span></div>
        )}
        {ac && <div className="pk-rpc-hl-line"><b>Accounts</b><span>{ac.total} in total · {Math.round(ac.pctReseller)}% resellers</span></div>}
      </div>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <button type="button" className="rp-btn pri" onClick={onOpen}>Open customer list</button>
        {onboardUrl && <Link to={onboardUrl} className="rp-btn grn"><UserPlus size={14} aria-hidden="true" />New client</Link>}
      </div>
    </Card>
  );
}

/* ---------------- actual SOF performance (full width) ---------------- */
export function SofCard({ page, onViewSofs }: { page: RepPage; onViewSofs: () => void }) {
  return (
    <Card title="Actual SOF performance" className="rp-wide">
      {page.months.length === 0 ? <p className="pk-empty">No figures yet.</p> : (
        <div className="pk-scroll"><table className="pk-tbl">
          <thead><tr>{["Month", "New MRC", "vs target", "Upgrade MRC", "Renewal MRC", "Total MRC", "NRC GP", "SOF #"].map((h) => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>
            {page.months.map((m) => (
              <tr key={m.month}>
                <td>{m.month}{m.partial && <span className="pk-warn" style={{ fontSize: ".8125rem", marginLeft: 6 }}>part month</span>}</td>
                <td>{fmtR(m.newMrc)}</td><td><span className={`pk-bdg ${vsClass(m.vsTargetPct)}`}>{m.vsTargetPct}%</span></td>
                <td>{fmtR(m.upgradeMrc)}</td><td>{fmtR(m.renewalMrc)}</td><td style={{ fontWeight: 700 }}>{fmtR(m.newMrc + m.upgradeMrc + m.renewalMrc)}</td>
                <td>{fmtR(m.nrcGp)}</td><td style={{ color: "rgba(var(--w),.7)" }}>{m.sofCount}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
      <button type="button" className="rp-btn" style={{ marginTop: 12 }} onClick={onViewSofs} disabled={page.sofs.length === 0}>View SOFs ({page.sofs.length})</button>
    </Card>
  );
}

/* ---------------- SLiM tools ---------------- */
export function ToolsCard() {
  const tools = [
    { id: "product-wheel", name: "Product Wheel", blurb: "Find what ICTGlobe offers by category, search or customer need.", Art: WheelPreview, on: true },
    { id: "solutions-architect", name: "Solutions Architect", blurb: "Customer scenarios with suggested products and what to check before quoting.", Art: ArchitectArt, on: true },
    { id: "intelligent-agents", name: "Intelligent Agents", blurb: "AI agents trained to work with ICTGlobe's own products and data.", Art: AgentsArt, on: true },
    { id: "sales-calculator", name: "Sales Calculator", blurb: "Work out a customer quote quickly and consistently.", Art: CalculatorArt, on: false },
  ];
  return (
    <Card title="SLiM tools" className="rp-wide">
      <div className="rp-tools">
        {tools.map((t) => (
          <div key={t.id} className="rp-tile">
            <div className="rp-tile-art" style={{ background: ART_BG }} aria-hidden="true"><div><t.Art /></div></div>
            <div className="rp-tile-body">
              <div className="rp-tile-name">{t.name}</div>
              <div className="rp-tile-blurb">{t.blurb}</div>
              {t.on ? <Link to={`/tools?tool=${t.id}`} className="rp-tile-go">Explore<ArrowRight size={16} aria-hidden="true" /></Link> : <span className="rp-tile-go off" aria-disabled="true">Soon...</span>}
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

/* ---------------- choose the cartoon picture ---------------- */
export function AvatarPicker({ page, current, onClose }: { page: RepPage; current: string; onClose: () => void }) {
  const save = useSaveAvatar(page.division.key, page.rep.name);
  const savePhoto = useSavePhoto(page.division.key, page.rep.name);
  const fileRef = useRef<HTMLInputElement>(null);
  const hasPhoto = !!page.photo;
  const upload = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) { toast.error("Please choose a picture file (JPG, PNG or WebP)"); return; }
    let dataUrl: string;
    try { dataUrl = await resizeImage(file); } catch { toast.error("Could not read that picture"); return; }
    savePhoto.mutate(dataUrl, { onSuccess: () => toast.success("Photo saved"), onError: (e) => toast.error(errorMessage(e)) });
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader className="text-left">
          <DialogTitle>Picture for {page.rep.name}</DialogTitle>
          <DialogDescription>The rep, their manager or an admin can change it. Upload a real photo, or use one of the characters below when there is no photo.</DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-4 rounded-lg border bg-muted/30 p-3">
          <div className="size-20 shrink-0 overflow-hidden rounded-full border bg-background"><RepPicture name={page.rep.name} photo={page.photo} chosen={page.avatar} round /></div>
          <div className="min-w-0 flex-1 space-y-2">
            <p className="text-sm font-medium">{hasPhoto ? "Showing the profile photo" : "Showing a character"}</p>
            {page.canChangePhoto ? (
              <div className="flex flex-wrap gap-2">
                <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label="Choose a photo" onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} />
                <Button size="sm" className="gap-1.5" disabled={savePhoto.isPending} onClick={() => fileRef.current?.click()}><Upload className="size-4" aria-hidden="true" />{hasPhoto ? "Replace photo" : "Upload photo"}</Button>
                {hasPhoto && <Button size="sm" variant="outline" className="gap-1.5" disabled={savePhoto.isPending} onClick={() => savePhoto.mutate(null, { onSuccess: () => toast.success("Photo removed"), onError: (e) => toast.error(errorMessage(e)) })}><Trash2 className="size-4" aria-hidden="true" />Remove photo</Button>}
              </div>
            ) : <p className="text-sm text-muted-foreground">A photo can be added once this rep has a SLiM account (Members).</p>}
          </div>
        </div>

        <p className="text-sm text-muted-foreground">{hasPhoto ? "Characters are used when there is no photo. Remove the photo to pick one." : "Or choose a character:"}</p>
        <div className={`grid max-h-[40vh] grid-cols-4 gap-3 overflow-y-auto p-1 sm:grid-cols-6 ${hasPhoto ? "pointer-events-none opacity-40" : ""}`} role="radiogroup" aria-label="Pictures" aria-disabled={hasPhoto}>
          {AVATAR_IDS.map((id) => (
            <button
              key={id} type="button" role="radio" aria-checked={id === current} aria-label={`Picture ${id.slice(1)}`} tabIndex={hasPhoto ? -1 : 0}
              className={`overflow-hidden rounded-xl border-2 transition-transform hover:scale-105 ${id === current ? "border-primary ring-2 ring-primary/40" : "border-transparent"}`}
              disabled={save.isPending || hasPhoto}
              onClick={() => save.mutate(id, { onSuccess: () => { toast.success("Picture saved"); onClose(); }, onError: (e) => toast.error(errorMessage(e)) })}
            >
              <CartoonAvatar id={id} size="100%" />
            </button>
          ))}
        </div>
        <DialogFooter><Button variant="outline" onClick={onClose}>Close</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
