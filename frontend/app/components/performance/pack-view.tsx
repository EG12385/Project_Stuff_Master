import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router";
import { Bar, BarChart, CartesianGrid, Cell, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { FileSpreadsheet, Users } from "lucide-react";
import { C } from "@/lib/palette";
import type { PackReport } from "@/lib/performance-import";
import { newClientsSplit, type DivisionMeta, type NewClients, type RepSummary } from "@/hooks/use-performance";
import { Bar3D, Donut3D } from "./charts3d";
import { RepPicture } from "./avatars";
import { DivisionOnboarding } from "./division-onboarding";
import { ThemeToggle, chartTheme, usePkTheme } from "./theme";
import "./pack.css";

// The division performance dashboard, a port of SLiM v1's Commercial North page: period bar, KPI strip, top performers,
// targets, spotlights, account leaderboard, services charts, sales by deal type, monthly trend, SOF performance, four
// monthly charts and the client portfolio (View Clients opens the slide-over). It is drawn from the pack report only,
// so it works the same whether the report came from an Excel import or, later, from the Aluxium API.
const REP_COLORS = [C.sky, C.green, C.yellow, C.violet, C.pink, C.teal, C.orange, C.blue];
export const ACCENTS: Record<string, { div: string; dark: string; strip: string }> = {
  "commercial-north": { div: "#6CC3F0", dark: "#1E7BB0", strip: "#14486a" },
  "commercial-south": { div: "#FFA05C", dark: "#C2540E", strip: "#7a3410" },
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
  /** monthly targets set in SLiM, per rep; they replace the target read from the workbook */
  targets?: Record<string, { newMrc: number; nrcGp: number }>;
  canEdit: boolean;
  /** while data still comes from the Excel import: opens the import (editors only) */
  onImport: () => void;
  importedInfo: string;
  /** reps with their merged client lists (billing, onboarding, vetting) */
  reps: RepSummary[];
  /** new clients on their way in, division-wide (drafts, in vetting, needs information, approved): the same count as the Onboarding section */
  newClients: NewClients;
  /** the cartoon picture each rep has chosen */
  avatars?: Record<string, string>;
  photos?: Record<string, string>;
}

export function PackDashboard(p: PackDashboardProps) {
  const { report, division } = p;
  const { theme } = usePkTheme();
  const { TICK, GRID, TIP, LEGEND, CURSOR } = chartTheme(theme);
  const a = ACCENTS[division.key] ?? DEFAULT_ACCENT;
  const accent = { "--div": a.div, "--div-dark": a.dark, "--div-strip": a.strip } as CSSProperties;
  const [month, setMonth] = useState(() => defaultMonth(report));
  const cur = report.months.includes(month) ? month : defaultMonth(report);
  const [dealRep, setDealRep] = useState("__all__");

  const color = (name: string) => REP_COLORS[Math.max(0, report.reps.findIndex((r) => r.name === name)) % REP_COLORS.length];
  const rows = useMemo(() => report.reps.map((r) => {
    const m = r.months.find((x) => x.month === cur);
    return { name: r.name, target: p.targets?.[r.name] ?? r.target, m, total: m ? m.newMrc + m.upgradeMrc + m.renewalMrc : 0 };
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
  const count = (r: RepSummary, k: "active" | "inactive") => (k === "active" ? r.counts.active : r.counts.inactive);
  const slogan = SLOGAN[division.key] ?? [division.name, "Where Every Connection Drives Growth"];

  return (
    <div className="pk" style={accent} data-pk-theme={theme}>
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
        </div>
        <div className="pk-bar-r"><ThemeToggle /></div>
      </div>

      {/* KPI strip */}
      <div className="pk-kpis">
        <div className="pk-kpi"><div className="pk-kpi-val">{fmtR(mrc)}</div><div className="pk-kpi-lbl">Total MRC</div></div>
        <div className="pk-kpi"><div className="pk-kpi-val">{fmtR(gp)}</div><div className="pk-kpi-lbl">Gross profit (NRC)</div></div>
        <div className="pk-kpi"><div className="pk-kpi-val">{margin > 0 ? `${margin}%` : "No data"}</div><div className="pk-kpi-lbl">Avg margin</div></div>
        <div className="pk-kpi"><div className="pk-kpi-val">{activeClients === undefined ? "No data" : fmtN(activeClients)}</div><div className="pk-kpi-lbl">Active clients</div></div>
        <div className="pk-kpi" title="New clients on their way in: drafts, in vetting, needing information, and approved but not yet in Onboarding">
          <div className={`pk-kpi-val${p.newClients.total > 0 ? " pk-warn" : ""}`}>{p.newClients.total}</div>
          <div className="pk-kpi-lbl">New clients</div>
          {p.newClients.total > 0 && <div className="pk-kpi-sub">{newClientsSplit(p.newClients)}</div>}
        </div>
      </div>

      {/* Division performance over the last 12 months */}
      {report.months.length > 1 && (
        <section className="pk-dark" style={{ paddingTop: 24, paddingBottom: 24 }}>
          <h3 className="pk-hd">Division performance, last {Math.min(12, report.months.length)} months</h3>
          <Chart title="Total MRC per month (new, upgrade and renewal)" height={210} label="Bar chart of the division's total MRC per month">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={report.months.slice(-12).map((m) => ({ m: m.replace(/\s+\d{4}$/, "").slice(0, 3), full: m, v: Math.round(report.reps.reduce((t, r) => { const x = r.months.find((y) => y.month === m); return t + (x ? x.newMrc + x.upgradeMrc + x.renewalMrc : 0); }, 0)) }))} margin={{ top: 14, right: 18, left: 0 }}>
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis dataKey="m" tick={TICK} /><YAxis tickFormatter={kTick} tick={TICK} width={42} />
                <Tooltip {...TIP} formatter={(v: number) => fmtR(v)} labelFormatter={(_, pl) => pl?.[0]?.payload?.full} cursor={CURSOR} />
                <Bar dataKey="v" name="Total MRC" fill={a.div} shape={<Bar3D />} />
              </BarChart>
            </ResponsiveContainer>
          </Chart>
        </section>
      )}

      {/* Top performers */}
      <section className="pk-podium">
        <div className="pk-podium-hd"><span className="pk-star">★</span><span className="pk-podium-txt">Top performers</span><span className="pk-star">★</span></div>
        <div className="pk-stage">
          {([[ranked[1], "silver", "🥈", "2ND", "s"], [ranked[0], "gold", "🏆", "1ST", "g"], [ranked[2], "bronze", "🥉", "3RD", "b"]] as const).map(([r, cls, ico, lbl, vc]) => r && (
            <div key={cls} className={`pk-slot ${cls}`}>
              <div className="pk-medal" aria-hidden="true">{ico}</div>
              <div className="pk-av" style={{ borderColor: color(r.name), color: color(r.name) }} aria-hidden="true">{initials(r.name).toUpperCase()}</div>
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
                <div className="pk-spot-rep" style={{ color: color(who.rep) === C.yellow ? "#C2540E" : "#0f1e2e" }}>{first(who.rep)}</div>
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
                      <td style={{ color: "rgba(var(--w),.55)", fontWeight: 600 }}>{i + 1}</td>
                      <td><span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}><Initials name={x.rep} color={c} /><b style={{ color: c }}>{first(x.rep)}</b></span></td>
                      <td>{x.total}</td><td className="pk-good" style={{ fontWeight: 700 }}>{x.active}</td><td className="pk-bad">{x.stopped}</td>
                      <td style={{ color: "rgba(var(--w),.5)" }}>{x.direct}</td><td style={{ color: "rgba(var(--w),.5)" }}>{x.resellers}</td>
                      <td><span className={`pk-bdg ${pct >= 70 ? "g" : pct >= 50 ? "a" : "r"}`}>{pct}%</span></td>
                      <td><div className="pk-contrib"><div className="pk-contrib-track"><div className="pk-fill" style={{ width: `${maxAct ? Math.round((x.active / maxAct) * 100) : 0}%`, background: c }} /></div></div></td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot><tr><td /><td style={{ color: "rgba(var(--w),.5)" }}>Total</td><td>{tot.total}</td><td className="pk-good">{tot.active}</td><td className="pk-bad">{tot.stopped}</td><td>{tot.direct}</td><td>{tot.resellers}</td><td /><td /></tr></tfoot>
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
                <BarChart data={services.rows.map((r) => ({ service: r.service, ...r.mrc }))} margin={{ top: 12, left: 0, right: 14 }}>
                  <CartesianGrid stroke={GRID} vertical={false} />
                  <XAxis dataKey="service" tick={{ ...TICK, fontSize: 11 }} interval={0} />
                  <YAxis tickFormatter={kTick} tick={TICK} width={42} />
                  <Tooltip {...TIP} formatter={(v: number) => fmtR(v)} cursor={CURSOR} />
                  <Legend wrapperStyle={LEGEND} />
                  {services.reps.map((n) => <Bar key={n} dataKey={n} name={first(n)} fill={color(n)} shape={<Bar3D />} />)}
                </BarChart>
              </ResponsiveContainer>
            </Chart>
            {accounts && (
              <Chart title="Reseller vs direct" height={190} label="Doughnut chart of resellers, direct customers and VSP or wholesale accounts">
                <Donut3D legend="bottom" data={[{ name: "Resellers", value: accounts.reduce((t, x) => t + x.resellers, 0), color: C.sky }, { name: "Direct", value: accounts.reduce((t, x) => t + x.direct, 0), color: C.green }, { name: "VSP / wholesale", value: accounts.reduce((t, x) => t + x.vsp, 0), color: C.yellow }]} />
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
              <BarChart data={dealData} layout="vertical" margin={{ left: 20, right: 22, top: 10 }}>
                <CartesianGrid stroke={GRID} horizontal={false} />
                <XAxis type="number" tickFormatter={kTick} tick={TICK} />
                <YAxis type="category" dataKey="label" tick={{ ...TICK, fontSize: 12 }} width={120} />
                <Tooltip {...TIP} formatter={(v: number) => fmtR(v)} cursor={CURSOR} />
                <Bar dataKey="val" name="MRC" fill={dealRep === "__all__" ? C.sky : color(dealRep)} shape={<Bar3D />} />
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
                  <tr key={m} style={isCur ? { background: "rgba(108,195,240,.07)" } : undefined}>
                    <td>{isCur ? <span className="pk-period-bdg">{m}</span> : <span style={{ color: "rgba(var(--w),.6)" }}>{m}</span>}</td>
                    {vals.map((v, i) => <td key={i} style={{ color: isCur ? color(report.reps[i].name) : "rgba(var(--w),.75)" }}>{fmtR(v)}</td>)}
                    <td><b>{fmtR(vals.reduce((s, v) => s + v, 0))}</b></td>
                  </tr>
                );
              })}
            </tbody>
          </table></div>
        </Frame>
      )}

      {/* Monthly performance charts */}
      {(accounts || mrc > 0 || services) && (
        <Frame title="Monthly performance charts">
          <div className="pk-charts-4">
            {accounts && (
              <Chart title="Active clients by rep" label="Bar chart of active clients per sales rep">
                <ResponsiveContainer width="100%" height="100%"><BarChart data={report.reps.map((r) => ({ rep: first(r.name), v: accounts.find((x) => x.rep === r.name)?.active ?? 0, c: color(r.name) }))}>
                  <CartesianGrid stroke={GRID} vertical={false} /><XAxis dataKey="rep" tick={TICK} /><YAxis tick={TICK} width={36} /><Tooltip {...TIP} cursor={CURSOR} />
                  <Bar dataKey="v" name="Active clients" shape={<Bar3D />}>{report.reps.map((r) => <Cell key={r.name} fill={color(r.name)} />)}</Bar>
                </BarChart></ResponsiveContainer>
              </Chart>
            )}
            {accounts && (
              <Chart title="Inactive clients by rep" label="Bar chart of inactive clients per sales rep">
                <ResponsiveContainer width="100%" height="100%"><BarChart data={report.reps.map((r) => ({ rep: first(r.name), v: accounts.find((x) => x.rep === r.name)?.stopped ?? 0 }))}>
                  <CartesianGrid stroke={GRID} vertical={false} /><XAxis dataKey="rep" tick={TICK} /><YAxis tick={TICK} width={36} /><Tooltip {...TIP} cursor={CURSOR} />
                  <Bar dataKey="v" name="Inactive clients" fill={C.red} shape={<Bar3D />} />
                </BarChart></ResponsiveContainer>
              </Chart>
            )}
            {mrc > 0 && (
              <Chart title="MRC contribution %" label="Doughnut chart of each sales rep's share of MRC">
                <Donut3D data={rows.map((r) => ({ name: first(r.name), value: r.total, color: color(r.name) }))} format={(v: number, n: string) => [`${Math.round((v / mrc) * 100)}% (${fmtR(v)})`, n]} />
              </Chart>
            )}
            {services && svcTotal > 0 && (
              <Chart title="Service mix" label="Doughnut chart of MRC by service category">
                <Donut3D data={svcTotals.map((d, i) => ({ name: d.label, value: d.val, color: SERVICE_COLORS[i % SERVICE_COLORS.length] }))} format={(v: number, n: string) => [`${Math.round((v / svcTotal) * 100)}% (${fmtR(v)})`, n]} />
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
              {([["Critical", "1 month or less left", risk.critical, "#FF5C5C"], ["At risk", "2 to 3 months left", risk.atRisk, "#F5C451"], ["Stable", "Over 3 months left", risk.stable, "#47CD9B"], ["No term", "Not recorded", risk.none, "#94a3b8"]] as const).map(([l, s, n, col]) => (
                <div key={l} className="pk-chart" style={{ borderTop: `4px solid ${col}` }}>
                  <div className="pk-chart-ttl" style={{ marginBottom: 4 }}>{l}</div>
                  <div style={{ fontSize: "1.75rem", fontWeight: 800, color: "var(--pk-ink)" }}>{fmtN(n)}</div>
                  <div style={{ fontSize: ".8125rem", color: "rgba(var(--w),.65)" }}>{s}</div>
                </div>
              ))}
            </div>
          </Frame>
        );
      })()}

      {/* Onboarding: every new client of the division and where it is (read-only; clients are worked on from the rep's page) */}
      <DivisionOnboarding division={division.key} />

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
                  <span style={{ width: 46, height: 46, borderRadius: "50%", overflow: "hidden", flexShrink: 0, boxShadow: `0 0 0 2px ${c}` }}><RepPicture name={r.name} photo={p.photos?.[r.name]} chosen={p.avatars?.[r.name]} round /></span>
                  <div>
                    <div className="pk-rpc-name">{r.name}</div>
                    <div className="pk-rpc-stats">
                      <span className="pk-rpc-stat act">{count(r, "active")} active</span>
                      <span className="pk-rpc-stat stp">{count(r, "inactive")} inactive</span>
                      {r.counts.newClients > 0 && <span className="pk-rpc-stat vet">{r.counts.newClients} new</span>}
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
                <Link to={`/performance/${division.key}/rep/${encodeURIComponent(r.name)}`} className="pk-rpc-btn" style={{ textDecoration: "none" }}><Users size={15} aria-hidden="true" />View clients</Link>
              </div>
            );
          })}
        </div>
      </section>

      <div className="pk-slogan"><div className="pk-slogan-txt">{slogan[0]}: <em>{slogan[1]}</em></div></div>
      <div style={{ padding: "10px 24px", fontSize: ".8125rem", color: "rgba(var(--w),.6)", background: "var(--pk-slogan)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
        <span>{p.importedInfo} Figures will come live from Aluxium once it is connected.</span>
        {p.canEdit && <button type="button" className="pk-btn ghost" style={{ padding: ".25rem .7rem", fontSize: ".8125rem" }} onClick={p.onImport}><FileSpreadsheet size={12} aria-hidden="true" />Update data</button>}
      </div>
    </div>
  );
}
