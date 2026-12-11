import { useEffect, useState } from "react";
import { lighten, usePkTheme } from "@/components/performance/theme";
import { useNavigate, useSearchParams } from "react-router";
import {
  ComposedChart, Area, Line, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, Legend,
} from "recharts";
import { ArrowLeft, BarChart3, LayoutGrid, Gauge, Info } from "lucide-react";

import { Loader } from "@/components/loader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useKpisQuery, attainment, type Kpi } from "@/hooks/use-kpi";
import { DIVISIONS, DIVISION_VINTAGE } from "@/lib/divisions";

/* validated categorical palette for the scorecard (bright, per the mockup) */
const S = { blue: "#2563eb", teal: "#0d9488", amber: "#f59e0b", violet: "#7c3aed", pink: "#db2777", green: "#16a34a" };

const SHORT: Record<string, string> = {
  executive: "Exec", finance: "Finance", operations: "Ops",
  commercial_north: "Comm N", commercial_south: "Comm S", enterprise: "Enterprise",
  support_resellers: "Chan Sup", support_service_edge: "Dir Sup", projects: "Projects",
};

const fmtVal = (k: Kpi) => {
  const n = k.value?.toLocaleString(undefined, { maximumFractionDigits: 2 }) ?? "—";
  return k.unit === "%" ? `${n}%` : k.unit ? `${k.unit} ${n}` : n;
};
const fmtTarget = (k: Kpi) => {
  const n = k.target?.toLocaleString(undefined, { maximumFractionDigits: 2 }) ?? "—";
  return k.unit === "%" ? `${n}%` : k.unit ? `${k.unit} ${n}` : n;
};
const attainChip = (pct: number) => {
  if (pct >= 100) return { label: "On / above target", cls: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300" };
  if (pct >= 90) return { label: "Near target", cls: "bg-amber-100 text-amber-900 dark:bg-amber-950/40 dark:text-amber-300" };
  return { label: "Below target", cls: "bg-red-100 text-red-800 dark:bg-red-950/40 dark:text-red-300" };
};

/* ---------------- sample data (planning; live sync later) ---------------- */
const REVENUE = [
  { m: "Jul", actual: 820, target: 900 }, { m: "Aug", actual: 900, target: 950 },
  { m: "Sep", actual: 880, target: 1000 }, { m: "Oct", actual: 960, target: 1050 },
  { m: "Nov", actual: 1040, target: 1080 }, { m: "Dec", actual: 1010, target: 1100 },
  { m: "Jan", actual: 1120, target: 1150 }, { m: "Feb", actual: 1180, target: 1180 },
  { m: "Mar", actual: 1150, target: 1200 }, { m: "Apr", actual: 1240, target: 1250 },
  { m: "May", actual: 1300, target: 1280 }, { m: "Jun", actual: 1360, target: 1320 },
];
const PRODUCTS = [
  { name: "Connectivity", value: 34, color: S.blue },
  { name: "Cloud & Hosting", value: 25, color: S.teal },
  { name: "Managed Services", value: 18, color: S.violet },
  { name: "Voice / VoIP", value: 13, color: S.amber },
  { name: "Hardware", value: 10, color: S.pink },
];
const BUDGET = [
  { dept: "Operations", budget: 4300, actual: 4100 },
  { dept: "Connectivity", budget: 3700, actual: 3400 },
  { dept: "Commercial", budget: 3100, actual: 2200 },
  { dept: "Support", budget: 2500, actual: 1800 },
  { dept: "Projects", budget: 2000, actual: 1300 },
];
const FUNNEL = [
  { stage: "Leads", val: "R 9.8m", count: 142, w: 100, color: S.blue },
  { stage: "Qualified", val: "R 6.4m", count: 88, w: 82, color: S.teal },
  { stage: "Proposal", val: "R 4.1m", count: 47, w: 62, color: S.violet },
  { stage: "Negotiation", val: "R 2.6m", count: 23, w: 44, color: S.pink },
  { stage: "Won", val: "R 1.5m", count: 12, w: 28, color: S.green },
];
const TILES = [
  { label: "Revenue YTD", val: "R 14.6m", delta: "+8.2% vs target", up: true, color: S.blue, spark: "2,18 17,17 32,15 47,15 62,12 77,11 92,8 107,6 118,4" },
  { label: "MRR", val: "R 1.21m", delta: "+3.1% MoM", up: true, color: S.teal, spark: "2,16 17,15 32,15 47,13 62,12 77,11 92,10 107,8 118,7" },
  { label: "Gross margin", val: "42.8%", delta: "+1.4 pts", up: true, color: S.green, spark: "2,12 17,13 32,11 47,12 62,10 77,11 92,9 107,9 118,8" },
  { label: "Active services", val: "8,420", delta: "+214 net", up: true, color: S.violet, spark: "2,17 17,16 32,14 47,13 62,12 77,10 92,9 107,7 118,6" },
  { label: "Churn", val: "1.9%", delta: "+0.3 pts", up: false, color: S.amber, spark: "2,14 17,13 32,14 47,12 62,13 77,12 92,13 107,11 118,12" },
  { label: "NPS", val: "+46", delta: "+4", up: true, color: S.pink, spark: "2,15 17,14 32,13 47,13 62,11 77,10 92,10 107,8 118,7" },
];

const Kpis = () => {
  const { theme: pkTheme } = usePkTheme();
  const tint = (c: string) => (pkTheme === "dark" ? lighten(c, 0.5) : c); // division colours are lightened in dark mode so they stay readable
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const view = params.get("view") === "all" ? "all" : "division";
  const setView = (v: "division" | "all") => setParams({ view: v }, { replace: true });

  const { data, isLoading, isError } = useKpisQuery();
  const [mounted, setMounted] = useState(false);
  // Small delay so the layout settles before recharts' ResponsiveContainer
  // attaches — avoids it measuring 0 width on a direct ?view=all load.
  useEffect(() => {
    const id = setTimeout(() => setMounted(true), 60);
    return () => clearTimeout(id);
  }, []);

  if (isLoading) return <Loader />;
  if (isError) return <div className="text-muted-foreground">Unable to load KPIs (you may not have access to this section).</div>;

  const kpis = data?.kpis ?? [];
  const headlineFor = (key: string) =>
    kpis.find((k) => k.division === key && k.headline) ?? kpis.find((k) => k.division === key);
  const divisionAttain = DIVISIONS.map((d) => {
    const h = headlineFor(d.key);
    return { key: d.key, name: SHORT[d.key] ?? d.label, attain: h ? attainment(h) : 0, color: d.vintage };
  });

  return (
    <div className="space-y-6">
      {/* Header + toggle */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <button onClick={() => navigate(-1)} className="mb-1 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-4" /> Back
          </button>
          <h1 className="t-h1">ICTGlobe KPIs</h1>
          <p className="text-sm text-muted-foreground">
            Key performance indicators: division performance and the executive scorecard. Visible to Global members; edited per division from the EXCO page.
          </p>
        </div>
        <div className="inline-flex rounded-lg border border-[#d8cfc0] dark:border-[#3a3630] bg-[#f4efe6] dark:bg-[#211e1a] p-0.5 self-start">
          <button onClick={() => setView("division")} className={`inline-flex items-center gap-1.5 text-sm font-semibold px-3 py-1.5 rounded-md transition-colors ${view === "division" ? "bg-[#8a6d3b] text-white shadow-sm" : "text-[#6b5d45] dark:text-[#b3a892]"}`}>
            <LayoutGrid className="size-4" /> By Division
          </button>
          <button onClick={() => setView("all")} className={`inline-flex items-center gap-1.5 text-sm font-semibold px-3 py-1.5 rounded-md transition-colors ${view === "all" ? "bg-[#8a6d3b] text-white shadow-sm" : "text-[#6b5d45] dark:text-[#b3a892]"}`}>
            <BarChart3 className="size-4" /> View All
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2 text-xs text-muted-foreground bg-[#f4efe6] dark:bg-[#211e1a] border border-[#e6ddcd] dark:border-[#332f28] rounded-lg px-3 py-2">
        <Info className="size-4 shrink-0" style={{ color: "#8a6d3b" }} />
        Sample data — live figures sync from external tracking later. Per-division metrics confirmed with each division.
      </div>

      {view === "division" ? (
        /* ---------- BY DIVISION (vintage) ---------- */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {DIVISIONS.map((d) => {
            const h = headlineFor(d.key);
            const pct = h ? attainment(h) : 0;
            const chip = attainChip(pct);
            return (
              <Card key={d.key} className="shadow-sm overflow-hidden border-t-4 hover:shadow-md transition-shadow" style={{ borderTopColor: d.vintage }}>
                <CardHeader className="pb-2"><CardTitle className="text-base font-bold" style={{ color: tint(d.vintage) }}>{d.label}</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  {h ? (
                    <>
                      <div>
                        <p className="text-sm text-foreground/70">{h.label} <span className="text-foreground/40">· {h.period}</span></p>
                        <div className="flex items-end gap-2 mt-0.5">
                          <span className="text-3xl font-extrabold tabular-nums text-foreground">{fmtVal(h)}</span>
                          <span className="text-sm text-foreground/60 mb-1">/ {fmtTarget(h)} target</span>
                        </div>
                      </div>
                      <div>
                        <div className="h-2.5 rounded-full bg-[#ece5d8] dark:bg-[#2a2620] overflow-hidden">
                          <div className="h-full rounded-full" style={{ width: `${Math.min(pct, 100)}%`, backgroundColor: d.vintage }} />
                        </div>
                        <div className="flex items-center justify-between mt-1.5">
                          <span className={`text-[11px] font-semibold px-1.5 py-0.5 rounded ${chip.cls}`}>{chip.label}</span>
                          <span className="text-sm font-bold tabular-nums" style={{ color: tint(d.vintage) }}>{pct}%</span>
                        </div>
                      </div>
                      {h.updatedBy && <p className="text-[11px] text-foreground/50 pt-1 border-t">Updated by {h.updatedBy.name}</p>}
                    </>
                  ) : (
                    <p className="text-sm text-foreground/50 italic py-4">No KPI captured yet.</p>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        /* ---------- VIEW ALL — EXECUTIVE SCORECARD ---------- */
        <div className="space-y-4">
          {/* KPI tiles */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            {TILES.map((t) => (
              <Card key={t.label} className="shadow-sm">
                <CardContent className="p-3.5 flex flex-col gap-1.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-foreground/50">{t.label}</span>
                  <span className="text-2xl font-extrabold tabular-nums leading-none text-foreground">{t.val}</span>
                  <span className={`text-xs font-bold ${t.up ? "text-emerald-600" : "text-red-600"}`}>{t.up ? "▲" : "▼"} {t.delta}</span>
                  <svg viewBox="0 0 120 22" preserveAspectRatio="none" className="w-full h-5"><polyline fill="none" stroke={t.color} strokeWidth="2" points={t.spark} /></svg>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Revenue vs target | SLA gauge | product mix */}
          <div className="grid grid-cols-1 lg:grid-cols-[1.6fr_1fr_1fr] gap-4">
            <Card className="shadow-sm">
              <CardHeader className="pb-1"><CardTitle className="text-base font-semibold">Revenue vs Target</CardTitle><p className="text-xs text-muted-foreground">R'000 · rolling 12 months</p></CardHeader>
              <CardContent>
                {mounted ? (
                  <ResponsiveContainer width="100%" height={230}>
                    <ComposedChart data={REVENUE} margin={{ top: 8, right: 10, left: -10, bottom: 0 }}>
                      <defs><linearGradient id="rev" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={S.blue} stopOpacity={0.25} /><stop offset="100%" stopColor={S.blue} stopOpacity={0} /></linearGradient></defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border,#e6ddcd)" vertical={false} />
                      <XAxis dataKey="m" tick={{ fontSize: 11, fill: "currentColor" }} className="text-foreground/60" />
                      <YAxis tick={{ fontSize: 11, fill: "currentColor" }} className="text-foreground/60" />
                      <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12, background: "var(--card)", color: "var(--foreground)", border: "1px solid var(--border)" }} />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Area type="monotone" dataKey="actual" name="Actual" stroke={S.blue} strokeWidth={2.5} fill="url(#rev)" />
                      <Line type="monotone" dataKey="target" name="Target" stroke={S.amber} strokeWidth={2} strokeDasharray="5 4" dot={false} />
                    </ComposedChart>
                  </ResponsiveContainer>
                ) : <div style={{ height: 230 }} />}
              </CardContent>
            </Card>

            <Card className="shadow-sm">
              <CardHeader className="pb-1"><CardTitle className="text-base font-semibold">Network SLA</CardTitle><p className="text-xs text-muted-foreground">this month</p></CardHeader>
              <CardContent>
                <svg viewBox="0 0 220 130" width="100%" role="img" aria-label="Network uptime 99.95%">
                  <path d="M20,120 A90,90 0 0 1 200,120" fill="none" stroke="var(--muted,#e5e0d5)" strokeWidth="16" strokeLinecap="round" opacity="0.35" />
                  <path d="M20,120 A90,90 0 0 1 196,110" fill="none" stroke={S.green} strokeWidth="16" strokeLinecap="round" />
                  <text x="110" y="104" textAnchor="middle" fontSize="30" fontWeight="800" fill="currentColor" className="text-foreground tabular-nums">99.95%</text>
                  <text x="110" y="122" textAnchor="middle" fontSize="10" fill="currentColor" className="text-foreground/50">uptime · target 99.9%</text>
                </svg>
                <div className="flex items-center justify-between text-xs mt-1">
                  <span className="font-semibold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">Above SLA</span>
                  <span className="text-muted-foreground tabular-nums">MTTR 42m · 3 incidents</span>
                </div>
              </CardContent>
            </Card>

            <Card className="shadow-sm">
              <CardHeader className="pb-1"><CardTitle className="text-base font-semibold">Revenue by product</CardTitle><p className="text-xs text-muted-foreground">YTD mix</p></CardHeader>
              <CardContent>
                {mounted ? (
                  <div className="flex items-center gap-2">
                    <ResponsiveContainer width="55%" height={150}>
                      <PieChart>
                        <Pie data={PRODUCTS} dataKey="value" nameKey="name" innerRadius={38} outerRadius={62} paddingAngle={2} stroke="none">
                          {PRODUCTS.map((p) => <Cell key={p.name} fill={p.color} />)}
                        </Pie>
                        <Tooltip formatter={(v: any, n: any) => [`${v}%`, n]} contentStyle={{ borderRadius: 8, fontSize: 12, background: "var(--card)", color: "var(--foreground)", border: "1px solid var(--border)" }} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="flex-1 space-y-1 text-xs text-muted-foreground">
                      {PRODUCTS.map((p) => (
                        <div key={p.name} className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: p.color }} /> {p.name} <span className="ml-auto tabular-nums text-foreground/70">{p.value}%</span></div>
                      ))}
                    </div>
                  </div>
                ) : <div style={{ height: 150 }} />}
              </CardContent>
            </Card>
          </div>

          {/* budget vs actual | sales funnel */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card className="shadow-sm">
              <CardHeader className="pb-1"><CardTitle className="text-base font-semibold">Budget vs Actual</CardTitle><p className="text-xs text-muted-foreground">by department · R'000 · YTD</p></CardHeader>
              <CardContent>
                {mounted ? (
                  <ResponsiveContainer width="100%" height={230}>
                    <BarChart data={BUDGET} margin={{ top: 8, right: 10, left: -10, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border,#e6ddcd)" vertical={false} />
                      <XAxis dataKey="dept" tick={{ fontSize: 10, fill: "currentColor" }} className="text-foreground/60" interval={0} />
                      <YAxis tick={{ fontSize: 11, fill: "currentColor" }} className="text-foreground/60" />
                      <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12, background: "var(--card)", color: "var(--foreground)", border: "1px solid var(--border)" }} cursor={{ fill: "rgba(37,99,235,0.06)" }} />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Bar dataKey="budget" name="Budget" fill={S.violet} radius={[3, 3, 0, 0]} maxBarSize={22} />
                      <Bar dataKey="actual" name="Actual" fill={S.teal} radius={[3, 3, 0, 0]} maxBarSize={22} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : <div style={{ height: 230 }} />}
              </CardContent>
            </Card>

            <Card className="shadow-sm">
              <CardHeader className="pb-1"><CardTitle className="text-base font-semibold">Sales pipeline</CardTitle><p className="text-xs text-muted-foreground">this quarter · value &amp; count</p></CardHeader>
              <CardContent>
                <div className="flex flex-col gap-1.5 pt-2">
                  {FUNNEL.map((f) => (
                    <div key={f.stage} className="mx-auto text-white text-xs font-semibold rounded-md px-3 py-2 flex justify-between gap-4" style={{ width: `${f.w}%`, background: f.color }}>
                      <span>{f.stage}</span><span className="tabular-nums">{f.val} · {f.count}</span>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground mt-3">
                  <span>Win rate <b className="text-foreground">27%</b></span>
                  <span>Avg deal <b className="text-foreground">R 125k</b></span>
                  <span>Cycle <b className="text-foreground">38 days</b></span>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* division attainment (live data) */}
          <Card className="shadow-sm">
            <CardHeader className="pb-1"><CardTitle className="text-base font-semibold">Target attainment by division</CardTitle><p className="text-xs text-muted-foreground">headline metric · % of target · live data</p></CardHeader>
            <CardContent>
              {mounted ? (
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={divisionAttain} margin={{ top: 12, right: 10, left: -10, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border,#e6ddcd)" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: "currentColor" }} className="text-foreground/70" interval={0} angle={-15} textAnchor="end" height={46} />
                    <YAxis tick={{ fontSize: 11, fill: "currentColor" }} className="text-foreground/70" unit="%" />
                    <Tooltip formatter={(v: any) => [`${v}%`, "Attainment"]} contentStyle={{ borderRadius: 8, fontSize: 12, background: "var(--card)", color: "var(--foreground)", border: "1px solid var(--border)" }} cursor={{ fill: "rgba(138,109,59,0.08)" }} />
                    <ReferenceLine y={100} stroke="#8a6d3b" strokeDasharray="4 4" />
                    <Bar dataKey="attain" radius={[4, 4, 0, 0]} maxBarSize={50}>
                      {divisionAttain.map((c) => <Cell key={c.key} fill={c.color} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : <div style={{ height: 240 }} />}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};

export default Kpis;
