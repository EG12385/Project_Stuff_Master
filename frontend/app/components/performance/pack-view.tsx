import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { FileSpreadsheet, ListOrdered, Trash2, Users } from "lucide-react";
import { C } from "@/lib/palette";
import type { PackReport } from "@/lib/performance-import";
import type { DivisionMeta, PackPeriod, RepSummary } from "@/hooks/use-performance";
import { PackClientsPanel } from "./pack-clients-panel";
import { PackSofPanel } from "./pack-sof-panel";
import "./pack.css";

// The division performance dashboard, a port of SLiM v1's Commercial North page: period bar, KPI strip, top performers,
// targets, spotlights, account leaderboard, services charts, sales by deal type, monthly trend, SOF performance, four
// monthly charts and the client portfolio (View Clients opens the slide-over). It is drawn from the pack report only,
// so it works the same whether the report came from an Excel import or, later, from the Aluxium API.
const REP_COLORS = [C.sky, C.green, C.yellow, C.violet, C.pink, C.teal, C.orange, C.blue];
export const ACCENTS: Record<string, { div: string; dark: string; strip: string }> = {
  "commercial-north": { div: "#0ea5e9", dark: "#0369a1", strip: "#0c4a6e" },
  "commercial-south": { div: "#d97706", dark: "#92400e", strip: "#78350f" },
};
const DEFAULT_ACCENT = ACCENTS["commercial-north"];
const SLOGAN: Record<string, [string, string]> = {
  "commercial-north": ["Commercial North", "Where Every Connection Drives Growth"],
  "commercial-south": ["Commercial South", "Where Every Connection Drives Growth"],
};
const SERVICE_COLORS = [C.sky, C.green, C.yellow, C.violet, C.red, C.orange, C.teal, C.pink];

const fmtR = (n: number) => (Math.abs(n) >= 1_000_000 ? `R${(n / 1_000_000).toFixed(2)}M` : Math.abs(n) >= 1000 ? `R${(n / 1000).toFixed(1)}k` : `R${Math.round(n)}`);
const fmtN = (n: number) => Math.round(n).toLocaleString("en-ZA");
const first = (name: string) => name.split(/\s+/)[0];
const initials = (name: string) => { const p = name.trim().split(/\s+/); return p.length >= 2 ? p[0][0] + p[1][0] : (p[0]?.[0] ?? "?"); };
const kTick = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : String(v));
const TICK = { fill: "rgba(255,255,255,.82)", fontSize: 10 };
const GRID = "rgba(255,255,255,.06)";
const TIP = { contentStyle: { background: "#0f1e2e", border: "1px solid rgba(255,255,255,.15)", borderRadius: 6, color: "#fff", fontSize: 12 }, itemStyle: { color: "#fff" }, labelStyle: { color: "#fff" } } as const;

const Initials = ({ name, color, size = 26 }: { name: string; color: string; size?: number }) => (
  <span className="pk-ini" style={{ width: size, height: size, background: color, fontSize: Math.round(size * 0.4) }} aria-hidden="true">{initials(name)}</span>
);
const Frame = ({ title, className = "pk-dark", children, extra }: { title: string; className?: string; children: ReactNode; extra?: ReactNode }) => (
  <section className={className}>
    <h3 className="pk-hd" style={{ marginBottom: 16 }}>{title}</h3>
    {extra}
    {children}
  </section>
);
const Chart = ({ title, height = 220, children, label }: { title: string; height?: number; children: ReactNode; label: string }) => (
  <div className="pk-chart">
    <div className="pk-chart-ttl">{title}</div>
    <div className="pk-chart-wrap" style={{ height }} role="img" aria-label={label}>{children}</div>
  </div>
);
const vsClass = (p: number) => (p >= 100 ? "g" : p >= 80 ? "a" : "r");

// The most recent month that is not marked as a part month; the latest month if every month is partial.
const defaultMonth = (r: PackReport) => [...r.months].reverse().find((m) => !r.reps.some((x) => x.months.find((y) => y.month === m)?.partial)) ?? r.months[r.months.length - 1] ?? r.period;

export interface PackDashboardProps {
  division: DivisionMeta;
  report: PackReport;
  period: string;
  periods: PackPeriod[];
  currentId: string;
  onPeriodChange: (id: string) => void;
  canEdit: boolean;
  onImport: () => void;
  onRemove: () => void;
  importedInfo: string;
  /** reps with their merged client lists (billing, onboarding, vetting) */
  reps: RepSummary[];
  inVetting: number;
  isOfficer: boolean;
  onboardUrlFor: (rep: string) => string | undefined;
}

export function PackDashboard(p: PackDashboardProps) {
  const { report, division } = p;
  const a = ACCENTS[division.key] ?? DEFAULT_ACCENT;
  const accent = { "--div": a.div, "--div-dark": a.dark, "--div-strip": a.strip } as CSSProperties;
  const [month, setMonth] = useState(() => defaultMonth(report));
  const cur = report.months.includes(month) ? month : defaultMonth(report);
  const [dealRep, setDealRep] = useState("__all__");
  const [clientsRep, setClientsRep] = useState<string | null>(null);
  const [sofRep, setSofRep] = useState<string | null | undefined>(undefined); // undefined = closed, null = all reps

  const color = (name: string) => REP_COLORS[Math.max(0, report.reps.findIndex((r) => r.name === name)) % REP_COLORS.length];
  const rows = useMemo(() => report.reps.map((r) => {
    const m = r.months.find((x) => x.month === cur);
    return { name: r.name, target: r.target, m, total: m ? m.newMrc + m.upgradeMrc + m.renewalMrc : 0 };
  }), [report, cur]);
  const mrc = rows.reduce((s, r) => s + r.total, 0);
  const gp = rows.reduce((s, r) => s + (r.m?.nrcGp ?? 0), 0);
  const margin = mrc > 0 ? Math.round((gp / mrc) * 100) : 0;
  const accounts = report.accounts;
  const activeClients = accounts?.reduce((s, x) => s + x.active, 0);
  const ranked = [...rows].sort((x, y) => y.total - x.total);
  const services = report.services;
  const svcTotals = useMemo(() => (services?.rows ?? []).map((r) => ({ label: r.service, val: Object.values(r.mrc).reduce((s, v) => s + v, 0) })).filter((r) => r.val > 0), [services]);
  const dealData = useMemo(() => (services?.rows ?? []).map((r) => ({ label: r.service, val: dealRep === "__all__" ? Object.values(r.mrc).reduce((s, v) => s + v, 0) : r.mrc[dealRep] ?? 0 })).filter((r) => r.val > 0).sort((x, y) => y.val - x.val), [services, dealRep]);
  const svcTotal = svcTotals.reduce((s, r) => s + r.val, 0);
  const repList = useMemo(() => {
    const byName = new Map(p.reps.map((r) => [r.name, r]));
    const fromReport = report.reps.map((r) => byName.get(r.name)).filter((r): r is RepSummary => !!r);
    const extra = p.reps.filter((r) => !report.reps.some((x) => x.name === r.name) && r.name !== "Unassigned" && r.clients.length > 0);
    return [...fromReport, ...extra];
  }, [p.reps, report.reps]);
  const clientsPanelRep = clientsRep ? p.reps.find((r) => r.name === clientsRep) : undefined;
  const repClientNames = (name?: string | null) => (name ? (p.reps.find((r) => r.name === name)?.clients ?? []).map((c) => c.name) : []);
  const count = (r: RepSummary, k: "active" | "inactive") => (k === "active" ? r.counts.active : r.counts.inactive);
  const slogan = SLOGAN[division.key] ?? [division.name, "Where Every Connection Drives Growth"];

  return (
    <div className="pk" style={accent}>
      {/* Period bar */}
      <div className="pk-bar">
        <div className="pk-bar-l">
          <span className="pk-badge">{division.name}</span>
          <span className="pk-period-txt">{cur}</span>
          <label className="pk-period-txt" style={{ display: "flex", alignItems: "center", gap: 6 }}>
            Month
            <select className="pk-select" value={cur} aria-label="Choose the month shown" onChange={(e) => setMonth(e.target.value)}>
              {[...report.months].reverse().map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </label>
          {p.periods.length > 1 && (
            <label className="pk-period-txt" style={{ display: "flex", alignItems: "center", gap: 6 }}>
              Pack
              <select className="pk-select" value={p.currentId} aria-label="Choose which import to show" onChange={(e) => p.onPeriodChange(e.target.value)}>
                {p.periods.map((x) => <option key={x.id} value={x.id}>{x.period}</option>)}
              </select>
            </label>
          )}
        </div>
        <div className="pk-bar-r">
          {p.canEdit && <button type="button" className="pk-btn import" onClick={p.onImport}><FileSpreadsheet size={14} aria-hidden="true" />Import {division.name} report</button>}
          {p.canEdit && <button type="button" className="pk-btn danger" onClick={p.onRemove} aria-label="Remove this pack" title="Remove this pack"><Trash2 size={14} aria-hidden="true" /></button>}
        </div>
      </div>

      {/* KPI strip */}
      <div className="pk-kpis">
        <div className="pk-kpi"><div className="pk-kpi-val">{fmtR(mrc)}</div><div className="pk-kpi-lbl">Total MRC</div></div>
        <div className="pk-kpi"><div className="pk-kpi-val">{fmtR(gp)}</div><div className="pk-kpi-lbl">Gross profit (NRC)</div></div>
        <div className="pk-kpi"><div className="pk-kpi-val">{margin > 0 ? `${margin}%` : "No data"}</div><div className="pk-kpi-lbl">Avg margin</div></div>
        <div className="pk-kpi"><div className="pk-kpi-val">{activeClients === undefined ? "No data" : fmtN(activeClients)}</div><div className="pk-kpi-lbl">Active clients</div></div>
        <div className="pk-kpi"><div className="pk-kpi-val" style={{ color: p.inVetting > 0 ? "#fbbf24" : undefined }}>{p.inVetting}</div><div className="pk-kpi-lbl">In vetting</div></div>
      </div>

      {/* Top performers */}
      <section className="pk-podium">
        <div className="pk-podium-hd"><span className="pk-star">★</span><span className="pk-podium-txt">Top performers</span><span className="pk-star">★</span></div>
        <div className="pk-stage">
          {([[ranked[1], "silver", "🥈", "2ND", "s"], [ranked[0], "gold", "🏆", "1ST", "g"], [ranked[2], "bronze", "🥉", "3RD", "b"]] as const).map(([r, cls, ico, lbl, vc]) => r && (
            <div key={cls} className={`pk-slot ${cls}`}>
              <div className="pk-medal" aria-hidden="true">{ico}</div>
              <div className="pk-av" style={{ borderColor: color(r.name), color: color(r.name) }}>{initials(r.name)}</div>
              <div className="pk-pod-name" style={{ color: color(r.name) }}>{first(r.name)}</div>
              <div className={`pk-pod-val ${vc}`}>{fmtR(r.total)}</div>
              <div className="pk-block">{lbl}</div>
            </div>
          ))}
        </div>
        {ranked[3] && (
          <div className="pk-fourth"><span className="pk-fourth-rank">4</span><Initials name={ranked[3].name} color={color(ranked[3].name)} size={20} /><span className="pk-fourth-name">{first(ranked[3].name)}</span><span className="pk-fourth-val">{fmtR(ranked[3].total)}</span></div>
        )}
      </section>

      {/* Targets reached */}
      <section className="pk-targets">
        <h3 className="pk-hd">Targets reached</h3>
        <div className="pk-tgt-grid">
          {rows.map((r) => {
            const tgt = r.target.newMrc; const act = r.m?.newMrc ?? 0;
            const pct = tgt > 0 ? Math.min(Math.round((act / tgt) * 100), 150) : 0;
            const cls = pct >= 100 ? "hit" : pct >= 80 ? "close" : "miss";
            return (
              <div key={r.name} className="pk-tgt-card">
                <div className="pk-tgt-rep"><Initials name={r.name} color={color(r.name)} size={24} />{first(r.name)}</div>
                <div className="pk-tgt-row"><span className="pk-tgt-lbl">Target MRC</span><span className="pk-tgt-val">{fmtR(tgt)}</span></div>
                <div className="pk-tgt-row"><span className="pk-tgt-lbl">Actual MRC</span><span className="pk-tgt-val">{fmtR(act)}</span></div>
                <div className="pk-tgt-pct"><div className="pk-track"><div className={`pk-fill ${cls}`} style={{ width: `${Math.min(pct, 100)}%` }} /></div><span className={`pk-pct ${cls}`}>{pct}%</span></div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Spotlights */}
      {accounts && accounts.length > 0 && (
        <section className="pk-light">
          <h3 className="pk-hd">Spotlights</h3>
          <div className="pk-spots">
            {([
              ["⭐", "pos", "Most active clients", [...accounts].sort((x, y) => y.active - x.active)[0], (x: typeof accounts[number]) => `${x.active} active accounts`],
              ["🤝", "warn", "Top reseller mix", [...accounts].sort((x, y) => y.pctReseller - x.pctReseller)[0], (x: typeof accounts[number]) => `${Math.round(x.pctReseller)}% reseller channel`],
              ["📈", "pos", "Largest portfolio", [...accounts].sort((x, y) => y.total - x.total)[0], (x: typeof accounts[number]) => `${x.total} total accounts`],
            ] as const).map(([ico, cls, label, who, text]) => (
              <div key={label} className={`pk-spot ${cls}`}>
                <div className="pk-spot-ico" aria-hidden="true">{ico}</div>
                <div className="pk-spot-lbl">{label}</div>
                <div className="pk-spot-rep" style={{ color: color(who.rep) === C.yellow ? "#b45309" : "#0f1e2e" }}>{first(who.rep)}</div>
                <div className="pk-spot-txt">{text(who)}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Account leaderboard */}
      {accounts && accounts.length > 0 && (() => {
        const tot = accounts.reduce((t, x) => ({ total: t.total + x.total, active: t.active + x.active, stopped: t.stopped + x.stopped, direct: t.direct + x.direct, resellers: t.resellers + x.resellers }), { total: 0, active: 0, stopped: 0, direct: 0, resellers: 0 });
        const maxAct = Math.max(...accounts.map((x) => x.active));
        return (
          <Frame title="Account leaderboard">
            <div className="pk-scroll"><table className="pk-tbl">
              <thead><tr>{["#", "Rep", "Total", "Active", "Inactive", "Direct", "Resellers", "Reseller %", "Activity"].map((h) => <th key={h}>{h}</th>)}</tr></thead>
              <tbody>
                {[...accounts].sort((x, y) => y.active - x.active).map((x, i) => {
                  const c = color(x.rep); const pct = Math.round(x.pctReseller);
                  return (
                    <tr key={x.rep}>
                      <td style={{ color: "rgba(255,255,255,.3)", fontWeight: 600 }}>{i + 1}</td>
                      <td><span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}><Initials name={x.rep} color={c} /><b style={{ color: c }}>{first(x.rep)}</b></span></td>
                      <td>{x.total}</td><td style={{ color: "#34d399", fontWeight: 700 }}>{x.active}</td><td style={{ color: "rgba(239,68,68,.65)" }}>{x.stopped}</td>
                      <td style={{ color: "rgba(255,255,255,.5)" }}>{x.direct}</td><td style={{ color: "rgba(255,255,255,.5)" }}>{x.resellers}</td>
                      <td><span className={`pk-bdg ${pct >= 70 ? "g" : pct >= 50 ? "a" : "r"}`}>{pct}%</span></td>
                      <td><div className="pk-contrib"><div className="pk-contrib-track"><div className="pk-fill" style={{ width: `${maxAct ? Math.round((x.active / maxAct) * 100) : 0}%`, background: c }} /></div></div></td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot><tr><td /><td style={{ color: "rgba(255,255,255,.5)" }}>Total</td><td>{tot.total}</td><td style={{ color: "#34d399" }}>{tot.active}</td><td style={{ color: "rgba(239,68,68,.65)" }}>{tot.stopped}</td><td>{tot.direct}</td><td>{tot.resellers}</td><td /><td /></tr></tfoot>
            </table></div>
          </Frame>
        );
      })()}

      {/* Services breakdown */}
      {services && (
        <Frame title="Services breakdown">
          <div className="pk-charts-2">
            <Chart title="MRC by service and rep" height={190} label="Grouped bar chart of MRC by service and sales rep">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={services.rows.map((r) => ({ service: r.service, ...r.mrc }))} margin={{ left: 0, right: 8 }}>
                  <CartesianGrid stroke={GRID} vertical={false} />
                  <XAxis dataKey="service" tick={{ ...TICK, fontSize: 9 }} interval={0} />
                  <YAxis tickFormatter={kTick} tick={TICK} width={42} />
                  <Tooltip {...TIP} formatter={(v: number) => fmtR(v)} cursor={{ fill: "rgba(255,255,255,.04)" }} />
                  <Legend wrapperStyle={{ fontSize: 10, color: "#fff" }} />
                  {services.reps.map((n) => <Bar key={n} dataKey={n} name={first(n)} fill={color(n)} radius={[3, 3, 0, 0]} />)}
                </BarChart>
              </ResponsiveContainer>
            </Chart>
            {accounts && (
              <Chart title="Reseller vs direct" height={190} label="Doughnut chart of resellers, direct customers and VSP or wholesale accounts">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={[{ name: "Resellers", v: accounts.reduce((s, x) => s + x.resellers, 0) }, { name: "Direct", v: accounts.reduce((s, x) => s + x.direct, 0) }, { name: "VSP / wholesale", v: accounts.reduce((s, x) => s + x.vsp, 0) }].filter((d) => d.v > 0)} dataKey="v" nameKey="name" innerRadius="52%" outerRadius="82%" stroke="none">
                      {[C.sky, C.green, C.yellow].map((col, i) => <Cell key={i} fill={col} />)}
                    </Pie>
                    <Tooltip {...TIP} />
                    <Legend verticalAlign="bottom" wrapperStyle={{ fontSize: 10, color: "#fff" }} />
                  </PieChart>
                </ResponsiveContainer>
              </Chart>
            )}
          </div>
        </Frame>
      )}

      {/* Sales by deal type */}
      {services && (
        <Frame title="Sales by deal type">
          <div className="pk-rep-btns">
            <button type="button" className={`pk-rep-btn${dealRep === "__all__" ? " on" : ""}`} aria-pressed={dealRep === "__all__"} onClick={() => setDealRep("__all__")}>Division total</button>
            {report.reps.map((r) => <button key={r.name} type="button" className={`pk-rep-btn${dealRep === r.name ? " on" : ""}`} aria-pressed={dealRep === r.name} onClick={() => setDealRep(r.name)}>{first(r.name)}</button>)}
          </div>
          <Chart title={`MRC by service type: ${dealRep === "__all__" ? "division total" : first(dealRep)}`} height={280} label="Horizontal bar chart of MRC by service type">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dealData} layout="vertical" margin={{ left: 20, right: 16 }}>
                <CartesianGrid stroke={GRID} horizontal={false} />
                <XAxis type="number" tickFormatter={kTick} tick={TICK} />
                <YAxis type="category" dataKey="label" tick={{ ...TICK, fontSize: 10 }} width={120} />
                <Tooltip {...TIP} formatter={(v: number) => fmtR(v)} cursor={{ fill: "rgba(255,255,255,.04)" }} />
                <Bar dataKey="val" name="MRC" fill={dealRep === "__all__" ? C.sky : color(dealRep)} radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </Chart>
        </Frame>
      )}

      {/* Monthly performance trend */}
      {report.months.length > 1 && (
        <Frame title="Monthly performance trend">
          <div className="pk-scroll"><table className="pk-tbl" style={{ minWidth: 480 }}>
            <thead><tr><th>Period</th>{report.reps.map((r) => <th key={r.name} style={{ color: color(r.name) }}>{first(r.name)}</th>)}<th>Total</th></tr></thead>
            <tbody>
              {[...report.months].reverse().map((m) => {
                const isCur = m === cur;
                const vals = report.reps.map((r) => { const x = r.months.find((y) => y.month === m); return x ? x.newMrc + x.upgradeMrc + x.renewalMrc : 0; });
                return (
                  <tr key={m} style={isCur ? { background: "rgba(14,165,233,.07)" } : undefined}>
                    <td>{isCur ? <span className="pk-period-bdg">{m}</span> : <span style={{ color: "rgba(255,255,255,.4)" }}>{m}</span>}</td>
                    {vals.map((v, i) => <td key={i} style={{ color: isCur ? color(report.reps[i].name) : "rgba(255,255,255,.75)" }}>{fmtR(v)}</td>)}
                    <td><b>{fmtR(vals.reduce((s, v) => s + v, 0))}</b></td>
                  </tr>
                );
              })}
            </tbody>
          </table></div>
        </Frame>
      )}

      {/* Actual SOF performance */}
      <Frame title="Actual SOF performance">
        {report.sofs.length > 0 && <div style={{ textAlign: "right", paddingBottom: 10 }}><button type="button" className="pk-btn ghost" onClick={() => setSofRep(null)}><ListOrdered size={13} aria-hidden="true" />View all SOFs</button></div>}
        {report.reps.map((r) => {
          const c = color(r.name);
          return (
            <div key={r.name} style={{ marginBottom: 24 }}>
              <div style={{ fontSize: ".78rem", fontWeight: 700, color: c, marginBottom: 8, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <span style={{ display: "flex", alignItems: "center", gap: 8 }}><Initials name={r.name} color={c} />{first(r.name)}</span>
                {report.sofs.length > 0 && <button type="button" className="pk-btn ghost" style={{ padding: ".25rem .6rem", fontSize: ".65rem" }} onClick={() => setSofRep(r.name)}>View SOFs</button>}
              </div>
              <div className="pk-scroll"><table className="pk-tbl" style={{ minWidth: 620 }}>
                <thead><tr>{["Month", "New MRC", "vs target", "Upgrade MRC", "Renewal MRC", "Total MRC", "NRC GP", "SOF #"].map((h) => <th key={h}>{h}</th>)}</tr></thead>
                <tbody>
                  {r.months.map((m) => {
                    const isCur = m.month === cur;
                    return (
                      <tr key={m.month} style={isCur ? { background: "rgba(14,165,233,.05)" } : undefined}>
                        <td>{isCur ? <span className="pk-period-bdg" style={{ background: c, color: "#0c1628" }}>{m.month}</span> : <span style={{ color: "rgba(255,255,255,.45)" }}>{m.month}</span>}{m.partial && <span style={{ fontSize: ".58rem", color: "#fbbf24", marginLeft: 4 }}>part month</span>}</td>
                        <td style={{ color: isCur ? c : undefined }}>{fmtR(m.newMrc)}</td>
                        <td><span className={`pk-bdg ${vsClass(m.vsTargetPct)}`}>{m.vsTargetPct}%</span></td>
                        <td>{fmtR(m.upgradeMrc)}</td><td>{fmtR(m.renewalMrc)}</td>
                        <td style={{ fontWeight: isCur ? 700 : 400 }}>{fmtR(m.newMrc + m.upgradeMrc + m.renewalMrc)}</td>
                        <td>{fmtR(m.nrcGp)}</td><td style={{ color: "rgba(255,255,255,.5)" }}>{m.sofCount}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table></div>
            </div>
          );
        })}
      </Frame>

      {/* Monthly performance charts */}
      {(accounts || mrc > 0 || services) && (
        <Frame title="Monthly performance charts">
          <div className="pk-charts-4">
            {accounts && (
              <Chart title="Active clients by rep" label="Bar chart of active clients per sales rep">
                <ResponsiveContainer width="100%" height="100%"><BarChart data={report.reps.map((r) => ({ rep: first(r.name), v: accounts.find((x) => x.rep === r.name)?.active ?? 0, c: color(r.name) }))}>
                  <CartesianGrid stroke={GRID} vertical={false} /><XAxis dataKey="rep" tick={TICK} /><YAxis tick={TICK} width={36} /><Tooltip {...TIP} cursor={{ fill: "rgba(255,255,255,.04)" }} />
                  <Bar dataKey="v" name="Active clients" radius={[4, 4, 0, 0]}>{report.reps.map((r) => <Cell key={r.name} fill={color(r.name)} />)}</Bar>
                </BarChart></ResponsiveContainer>
              </Chart>
            )}
            {accounts && (
              <Chart title="Inactive clients by rep" label="Bar chart of inactive clients per sales rep">
                <ResponsiveContainer width="100%" height="100%"><BarChart data={report.reps.map((r) => ({ rep: first(r.name), v: accounts.find((x) => x.rep === r.name)?.stopped ?? 0 }))}>
                  <CartesianGrid stroke={GRID} vertical={false} /><XAxis dataKey="rep" tick={TICK} /><YAxis tick={TICK} width={36} /><Tooltip {...TIP} cursor={{ fill: "rgba(255,255,255,.04)" }} />
                  <Bar dataKey="v" name="Inactive clients" fill="rgba(239,68,68,.65)" radius={[4, 4, 0, 0]} />
                </BarChart></ResponsiveContainer>
              </Chart>
            )}
            {mrc > 0 && (
              <Chart title="MRC contribution %" label="Doughnut chart of each sales rep's share of MRC">
                <ResponsiveContainer width="100%" height="100%"><PieChart>
                  <Pie data={rows.map((r) => ({ name: first(r.name), v: r.total }))} dataKey="v" nameKey="name" innerRadius="48%" outerRadius="80%" stroke="none">{rows.map((r) => <Cell key={r.name} fill={color(r.name)} />)}</Pie>
                  <Tooltip {...TIP} formatter={(v: number, n: string) => [`${Math.round((v / mrc) * 100)}% (${fmtR(v)})`, n]} />
                  <Legend layout="vertical" align="right" verticalAlign="middle" wrapperStyle={{ fontSize: 10, color: "#fff" }} />
                </PieChart></ResponsiveContainer>
              </Chart>
            )}
            {services && svcTotal > 0 && (
              <Chart title="Service mix" label="Doughnut chart of MRC by service category">
                <ResponsiveContainer width="100%" height="100%"><PieChart>
                  <Pie data={svcTotals} dataKey="val" nameKey="label" innerRadius="48%" outerRadius="80%" stroke="none">{svcTotals.map((_, i) => <Cell key={i} fill={SERVICE_COLORS[i % SERVICE_COLORS.length]} />)}</Pie>
                  <Tooltip {...TIP} formatter={(v: number, n: string) => [`${Math.round((v / svcTotal) * 100)}% (${fmtR(v)})`, n]} />
                  <Legend layout="vertical" align="right" verticalAlign="middle" wrapperStyle={{ fontSize: 10, color: "#fff" }} />
                </PieChart></ResponsiveContainer>
              </Chart>
            )}
          </div>
        </Frame>
      )}

      {/* Contract risk, from the SOF register */}
      {report.sofs.length > 0 && (() => {
        const risk = { critical: 0, atRisk: 0, stable: 0, none: 0 };
        for (const s of report.sofs) { if (!/^\d+$/.test(s.term)) risk.none++; else if (+s.term <= 1) risk.critical++; else if (+s.term <= 3) risk.atRisk++; else risk.stable++; }
        return (
          <Frame title="Contract risk">
            <div className="pk-spots" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))" }}>
              {([["Critical", "1 month or less left", risk.critical, "#ef4444"], ["At risk", "2 to 3 months left", risk.atRisk, "#f59e0b"], ["Stable", "Over 3 months left", risk.stable, "#10b981"], ["No term", "Not recorded", risk.none, "#94a3b8"]] as const).map(([l, s, n, col]) => (
                <div key={l} className="pk-chart" style={{ borderTop: `4px solid ${col}` }}>
                  <div className="pk-chart-ttl" style={{ marginBottom: 4 }}>{l}</div>
                  <div style={{ fontSize: "1.5rem", fontWeight: 800, color: "#fff" }}>{fmtN(n)}</div>
                  <div style={{ fontSize: ".66rem", color: "rgba(255,255,255,.4)" }}>{s}</div>
                </div>
              ))}
            </div>
          </Frame>
        );
      })()}

      {/* Client portfolio */}
      <section className="pk-light">
        <h3 className="pk-hd">Client portfolio</h3>
        <div className="pk-port">
          {repList.map((r) => {
            const c = color(r.name);
            const hl = report.highlights?.[r.name];
            const ac = accounts?.find((x) => x.rep === r.name);
            return (
              <div key={r.name} className="pk-rpc">
                <div className="pk-rpc-hdr">
                  <Initials name={r.name} color={c} size={36} />
                  <div>
                    <div className="pk-rpc-name" style={{ color: "#0f1e2e" }}>{r.name}</div>
                    <div className="pk-rpc-stats">
                      <span className="pk-rpc-stat act">{count(r, "active")} active</span>
                      <span className="pk-rpc-stat stp">{count(r, "inactive")} inactive</span>
                      {r.counts.inVetting > 0 && <span className="pk-rpc-stat vet">{r.counts.inVetting} in vetting</span>}
                    </div>
                  </div>
                </div>
                <div className="pk-rpc-hl">
                  {hl ? (
                    <>
                      <div className="pk-rpc-hl-ttl" style={{ color: c }}>{hl.icon ? `${hl.icon} ` : ""}{hl.name}</div>
                      {hl.lines.map(([k, v]) => <div key={k} className="pk-rpc-hl-line"><b>{k}</b><span>{v}</span></div>)}
                    </>
                  ) : (
                    <div className="pk-rpc-hl-line"><b>Portfolio mix</b><span>Direct: {ac?.direct ?? 0} · Resellers: {ac?.resellers ?? 0} · VSP: {ac?.vsp ?? 0}</span></div>
                  )}
                </div>
                <button type="button" className="pk-rpc-btn" onClick={() => setClientsRep(r.name)}><Users size={15} aria-hidden="true" />View clients</button>
              </div>
            );
          })}
        </div>
      </section>

      <div className="pk-slogan"><div className="pk-slogan-txt">{slogan[0]}: <em>{slogan[1]}</em></div></div>
      <p style={{ padding: "10px 24px", fontSize: ".66rem", color: "rgba(255,255,255,.35)", background: "#060e1c", margin: 0 }}>{p.importedInfo}</p>

      {clientsPanelRep && (
        <PackClientsPanel rep={clientsPanelRep} accent={accent} isOfficer={p.isOfficer} onboardUrl={p.onboardUrlFor(clientsPanelRep.name)} onClose={() => setClientsRep(null)} />
      )}
      {sofRep !== undefined && (
        <PackSofPanel sofs={report.sofs} rep={sofRep ?? undefined} repClientNames={repClientNames(sofRep)} accent={accent} onClose={() => setSofRep(undefined)} />
      )}
    </div>
  );
}
