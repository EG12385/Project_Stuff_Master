import { useMemo, type ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Award, Medal, Trophy } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { C } from "@/lib/palette";
import { cn } from "@/lib/utils";
import type { PackMonth, PackReport } from "@/lib/performance-import";

// The monthly performance pack for a sales division, as in SLiM v1's Commercial page: headline numbers, top performers,
// targets per sales rep, account leaderboard, services and deal-type charts, monthly trend, SOF performance, contract
// risk and key highlights. Everything is worked out from the imported workbook (lib/performance-import.ts).
const REP_COLORS = [C.blue, C.green, C.yellow, C.violet, C.pink, C.teal, C.orange, C.sky];

const fmtR = (n: number) => (Math.abs(n) >= 1_000_000 ? `R${(n / 1_000_000).toFixed(2)}M` : Math.abs(n) >= 1000 ? `R${(n / 1000).toFixed(1)}k` : `R${Math.round(n)}`);
const fmtN = (n: number) => Math.round(n).toLocaleString("en-ZA");
const first = (name: string) => name.split(/\s+/)[0];

const pctTone = (pct: number) => (pct >= 100 ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300" : pct >= 80 ? "bg-amber-100 text-amber-900 dark:bg-amber-950/40 dark:text-amber-300" : "bg-red-100 text-red-800 dark:bg-red-950/40 dark:text-red-300");
const pctColor = (pct: number) => (pct >= 100 ? C.green : pct >= 80 ? C.yellow : C.red);

const Section = ({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) => (
  <Card className="shadow-sm">
    <CardContent className="space-y-4 pt-6">
      <div>
        <h3 className="text-base font-semibold">{title}</h3>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </CardContent>
  </Card>
);

const Kpi = ({ label, value, note }: { label: string; value: string; note?: string }) => (
  <Card className="shadow-sm">
    <CardContent className="pt-5">
      <p className="text-sm font-medium text-foreground/70">{label}</p>
      <p className="mt-1 text-3xl font-bold tabular-nums">{value}</p>
      {note && <p className="mt-0.5 text-xs text-muted-foreground">{note}</p>}
    </CardContent>
  </Card>
);

const Pct = ({ pct }: { pct: number }) => <span className={cn("rounded px-1.5 py-0.5 text-xs font-semibold tabular-nums", pctTone(pct))}>{pct}%</span>;

export function PackKpis({ report, inVetting }: { report: PackReport; inVetting?: number }) {
  const t = useMemo(() => derive(report), [report]);
  const active = report.accounts?.reduce((s, a) => s + a.active, 0);
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
      <Kpi label="MRC this month" value={fmtR(t.mrc)} note={`${t.curMonth}${t.partial ? " (part month)" : ""}`} />
      <Kpi label="NRC gross profit" value={fmtR(t.gp)} />
      <Kpi label="NRC GP as % of MRC" value={`${t.margin}%`} />
      <Kpi label="Active clients" value={active === undefined ? "No data" : fmtN(active)} note="From billing" />
      <Kpi label="In vetting" value={String(inVetting ?? 0)} note="Customers waiting" />
    </div>
  );
}

function derive(report: PackReport) {
  const curMonth = report.months[report.months.length - 1] ?? report.period;
  const reps = report.reps.map((r) => {
    const cur = r.months.find((m) => m.month === curMonth);
    return { name: r.name, target: r.target, cur, totalMrc: cur ? cur.newMrc + cur.upgradeMrc + cur.renewalMrc : 0 };
  });
  const mrc = reps.reduce((s, r) => s + r.totalMrc, 0);
  const gp = reps.reduce((s, r) => s + (r.cur?.nrcGp ?? 0), 0);
  return { curMonth, reps, mrc, gp, margin: mrc > 0 ? Math.round((gp / mrc) * 100) : 0, partial: reps.some((r) => r.cur?.partial) };
}

export function PackView({ report }: { report: PackReport }) {
  const d = useMemo(() => derive(report), [report]);
  const color = (name: string) => REP_COLORS[Math.max(0, report.reps.findIndex((r) => r.name === name)) % REP_COLORS.length];
  const ranked = [...d.reps].sort((a, b) => b.totalMrc - a.totalMrc);

  /* contract risk, from the SOF register: months left on the contract */
  const risk = useMemo(() => {
    const out = { critical: 0, atRisk: 0, stable: 0, unknown: 0 };
    for (const s of report.sofs) {
      if (!/^\d+$/.test(s.term)) out.unknown++;
      else if (+s.term <= 1) out.critical++;
      else if (+s.term <= 3) out.atRisk++;
      else out.stable++;
    }
    return out;
  }, [report.sofs]);

  const services = report.services;
  const svcData = services?.rows.map((r) => ({ service: r.service, ...r.mrc })) ?? [];
  const dealData = d.reps.map((r) => ({ rep: first(r.name), New: Math.round(r.cur?.newMrc ?? 0), Upgrade: Math.round(r.cur?.upgradeMrc ?? 0), Renewal: Math.round(r.cur?.renewalMrc ?? 0) }));
  const accounts = report.accounts;
  const kRand = (v: number) => fmtR(v);

  return (
    <div className="space-y-6">
      {/* Top performers */}
      <Section title="Top performers" hint={`Ranked by total MRC (new, upgrade and renewal) in ${d.curMonth}.`}>
        <div className="mx-auto grid max-w-xl grid-cols-3 items-end gap-3">
          {[ranked[1], ranked[0], ranked[2]].map((r, i) => {
            if (!r) return <div key={i} />;
            const place = r === ranked[0] ? 1 : r === ranked[1] ? 2 : 3;
            const Icon = place === 1 ? Trophy : place === 2 ? Medal : Award;
            const tone = place === 1 ? C.yellow : place === 2 ? C.slate : C.sand;
            return (
              <div key={r.name} className="text-center">
                <Icon className="mx-auto mb-1 size-6" style={{ color: tone }} aria-hidden="true" />
                <p className="text-sm font-semibold">{first(r.name)}</p>
                <div className="mt-1 flex flex-col items-center justify-end rounded-t-lg px-2 py-3 text-sm font-bold" style={{ background: `${tone}55`, height: place === 1 ? 110 : place === 2 ? 84 : 66 }}>
                  <span className="text-xs text-foreground/70">{place === 1 ? "1st" : place === 2 ? "2nd" : "3rd"}</span>
                  {fmtR(r.totalMrc)}
                </div>
              </div>
            );
          })}
        </div>
        {ranked[3] && <p className="text-center text-sm text-muted-foreground">4th: {first(ranked[3].name)}, {fmtR(ranked[3].totalMrc)}</p>}
      </Section>

      {/* Targets */}
      <Section title="Targets reached" hint="New MRC and NRC gross profit against each rep's monthly target. Green is on target, amber is within 20%.">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {d.reps.map((r) => (
            <div key={r.name} className="space-y-3 rounded-lg border p-4">
              <p className="font-semibold" style={{ borderLeft: `4px solid ${color(r.name)}`, paddingLeft: 8 }}>{r.name}</p>
              {([
                ["New MRC", r.cur?.newMrc ?? 0, r.target.newMrc, r.cur?.vsTargetPct ?? 0],
                ["NRC gross profit", r.cur?.nrcGp ?? 0, r.target.nrcGp, r.cur?.vsNrcPct ?? 0],
              ] as [string, number, number, number][]).map(([label, actual, target, pct]) => (
                <div key={label}>
                  <div className="mb-1 flex items-center justify-between text-xs"><span className="text-muted-foreground">{label}</span><Pct pct={pct} /></div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full" style={{ width: `${Math.min(pct, 100)}%`, background: pctColor(pct) }} /></div>
                  <p className="mt-1 text-xs text-muted-foreground">{fmtR(actual)} of {fmtR(target)}</p>
                </div>
              ))}
            </div>
          ))}
        </div>
        {d.partial && <p className="text-xs text-muted-foreground">{d.curMonth} is a part month, so the percentages are still building.</p>}
      </Section>

      {/* Accounts */}
      {accounts && (
        <Section title="Account leaderboard" hint="Counts from billing: all accounts per sales rep.">
          <div className="grid gap-3 sm:grid-cols-3">
            {([
              ["Most active clients", [...accounts].sort((a, b) => b.active - a.active)[0], (a: typeof accounts[number]) => `${a.active} active`],
              ["Top reseller mix", [...accounts].sort((a, b) => b.pctReseller - a.pctReseller)[0], (a: typeof accounts[number]) => `${Math.round(a.pctReseller)}% resellers`],
              ["Largest portfolio", [...accounts].sort((a, b) => b.total - a.total)[0], (a: typeof accounts[number]) => `${a.total} accounts`],
            ] as const).map(([label, a, fmt]) => (
              <div key={label} className="rounded-lg border bg-muted/30 p-3">
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="font-semibold">{first(a.rep)}</p>
                <p className="text-sm text-muted-foreground">{fmt(a)}</p>
              </div>
            ))}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead><tr className="border-b text-left text-xs text-muted-foreground">{["Sales rep", "Total", "Active", "Stopped", "Direct", "Resellers", "VSP / wholesale", "Reseller %"].map((h) => <th key={h} className="py-2 pr-3 font-medium">{h}</th>)}</tr></thead>
              <tbody>
                {accounts.map((a) => (
                  <tr key={a.rep} className="border-b">
                    <td className="py-2 pr-3 font-medium">{a.rep}</td><td className="pr-3 tabular-nums">{a.total}</td><td className="pr-3 tabular-nums">{a.active}</td><td className="pr-3 tabular-nums">{a.stopped}</td>
                    <td className="pr-3 tabular-nums">{a.direct}</td><td className="pr-3 tabular-nums">{a.resellers}</td><td className="pr-3 tabular-nums">{a.vsp}</td>
                    <td className="pr-3"><span className={cn("rounded px-1.5 py-0.5 text-xs font-semibold", a.pctReseller >= 70 ? pctTone(100) : a.pctReseller >= 50 ? pctTone(80) : pctTone(0))}>{Math.round(a.pctReseller)}%</span></td>
                  </tr>
                ))}
                <tr className="font-semibold"><td className="py-2 pr-3">Division total</td>{(["total", "active", "stopped", "direct", "resellers", "vsp"] as const).map((k) => <td key={k} className="pr-3 tabular-nums">{accounts.reduce((s, a) => s + a[k], 0)}</td>)}<td /></tr>
              </tbody>
            </table>
          </div>
        </Section>
      )}

      {/* Charts */}
      <div className="grid gap-6 xl:grid-cols-2">
        {services && (
          <Section title="MRC by service" hint="Monthly recurring revenue per service category and sales rep.">
            <div className="h-72" role="img" aria-label="Bar chart of MRC by service category and sales rep">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={svcData} margin={{ left: 0, right: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="service" tick={{ fontSize: 11 }} interval={0} angle={-20} textAnchor="end" height={60} />
                  <YAxis tickFormatter={kRand} tick={{ fontSize: 11 }} width={56} />
                  <Tooltip formatter={(v: number) => fmtR(v)} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  {services.reps.map((n) => <Bar key={n} dataKey={n} name={first(n)} fill={color(n)} radius={[3, 3, 0, 0]} />)}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Section>
        )}
        <Section title="Sales by deal type" hint={`New, upgrade and renewal MRC in ${d.curMonth}.`}>
          <div className="h-72" role="img" aria-label="Stacked bar chart of new, upgrade and renewal MRC per sales rep">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dealData} margin={{ left: 0, right: 8 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="rep" tick={{ fontSize: 12 }} />
                <YAxis tickFormatter={kRand} tick={{ fontSize: 11 }} width={56} />
                <Tooltip formatter={(v: number) => fmtR(v)} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="New" stackId="a" fill={C.blue} />
                <Bar dataKey="Upgrade" stackId="a" fill={C.green} />
                <Bar dataKey="Renewal" stackId="a" fill={C.yellow} radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Section>
      </div>

      {/* Monthly trend */}
      {report.months.length > 1 && (
        <Section title="Monthly performance trend" hint="Total MRC (new, upgrade and renewal) per sales rep per month.">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-sm">
              <thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-2 pr-3 font-medium">Sales rep</th>{report.months.map((m) => <th key={m} className="py-2 pr-3 text-right font-medium">{m}</th>)}</tr></thead>
              <tbody>
                {report.reps.map((r) => (
                  <tr key={r.name} className="border-b"><td className="py-2 pr-3 font-medium">{r.name}</td>
                    {report.months.map((m) => { const x = r.months.find((y) => y.month === m); return <td key={m} className="py-2 pr-3 text-right tabular-nums">{x ? fmtR(x.newMrc + x.upgradeMrc + x.renewalMrc) : "No data"}</td>; })}</tr>
                ))}
                <tr className="font-semibold"><td className="py-2 pr-3">Division total</td>
                  {report.months.map((m) => <td key={m} className="py-2 pr-3 text-right tabular-nums">{fmtR(report.reps.reduce((s, r) => { const x = r.months.find((y) => y.month === m); return s + (x ? x.newMrc + x.upgradeMrc + x.renewalMrc : 0); }, 0))}</td>)}</tr>
              </tbody>
            </table>
          </div>
        </Section>
      )}

      {/* Actual SOF performance */}
      <Section title="Actual SOF performance" hint="Every month in the workbook, per sales rep. A star marks a part month.">
        <div className="space-y-5">
          {report.reps.map((r) => (
            <div key={r.name}>
              <p className="mb-1 text-sm font-semibold">{r.name}</p>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-sm">
                  <thead><tr className="border-b text-left text-xs text-muted-foreground">{["Month", "New MRC", "vs target", "Upgrade MRC", "Renewal MRC", "NRC GP", "vs target", "SOFs"].map((h, i) => <th key={h + i} className={cn("py-1.5 pr-3 font-medium", i > 0 && "text-right")}>{h}</th>)}</tr></thead>
                  <tbody>
                    {r.months.map((m: PackMonth) => (
                      <tr key={m.month} className="border-b last:border-b-0">
                        <td className="py-1.5 pr-3">{m.month}{m.partial ? " *" : ""}</td>
                        <td className="pr-3 text-right tabular-nums">{fmtR(m.newMrc)}</td><td className="pr-3 text-right"><Pct pct={m.vsTargetPct} /></td>
                        <td className="pr-3 text-right tabular-nums">{fmtR(m.upgradeMrc)}</td><td className="pr-3 text-right tabular-nums">{fmtR(m.renewalMrc)}</td>
                        <td className="pr-3 text-right tabular-nums">{fmtR(m.nrcGp)}</td><td className="pr-3 text-right"><Pct pct={m.vsNrcPct} /></td>
                        <td className="pr-3 text-right tabular-nums">{m.sofCount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      </Section>

      {/* Contract risk */}
      {report.sofs.length > 0 && (
        <Section title="Contract risk" hint={`${fmtN(report.sofs.length)} active SOFs, by months left on the contract.`}>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {([["Critical", "1 month or less", risk.critical, C.red], ["At risk", "2 to 3 months", risk.atRisk, C.yellow], ["Stable", "Over 3 months", risk.stable, C.green], ["No term", "Not recorded", risk.unknown, C.slate]] as const).map(([label, sub, n, col]) => (
              <div key={label} className="rounded-lg border p-3" style={{ borderTop: `4px solid ${col}` }}>
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="text-2xl font-bold tabular-nums">{fmtN(n)}</p>
                <p className="text-xs text-muted-foreground">{sub}</p>
              </div>
            ))}
          </div>
        </Section>
      )}

      {/* Key highlights */}
      {report.highlights && (
        <Section title="Key highlights">
          <div className="grid gap-3 sm:grid-cols-2">
            {Object.entries(report.highlights).map(([rep, h]) => (
              <div key={rep} className="rounded-lg border p-4" style={{ borderLeft: `4px solid ${h.type === "alert" ? C.red : h.type === "warning" ? C.yellow : C.green}` }}>
                <p className="text-sm font-semibold">{h.icon ? `${h.icon} ` : ""}{h.name}</p>
                <dl className="mt-2 space-y-1.5 text-sm">{h.lines.map(([k, v]) => <div key={k}><dt className="inline font-medium">{k} </dt><dd className="inline text-muted-foreground">{v}</dd></div>)}</dl>
              </div>
            ))}
          </div>
        </Section>
      )}
    </div>
  );
}
