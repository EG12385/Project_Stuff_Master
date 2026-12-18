import { memo, useCallback, useMemo, useState } from "react";
import { Link } from "react-router";
import { Sparkles } from "lucide-react";
import { DivisionShell, ago } from "../division-shell";
import { DivisionError } from "../division-error";
import { AiSection, GiaSummary } from "../ai-section";
import { Podium, Race, type RaceItem } from "../people";
import { Bars, Legend, Lines, Pie } from "../operations/charts";
import { Badge, Dl, Kpi, Kpis, Note, RefLink, Tbl, shown } from "../operations/ui";
import { flashElement, quoteItems, type SearchItem } from "../track-search";
import { toast } from "sonner";
import { fetchData } from "@/lib/fetch-util";
import { NewOnboarding, STAGES } from "./new-onboarding";
import { Quarterly } from "./quarterly";
import { DivisionBilling } from "./division-billing";
import { TargetDialog } from "./target-dialog";
import { useDivisionOnboarding } from "@/hooks/use-performance";
import { Loader } from "@/components/loader";
import { useCommercial } from "@/hooks/use-commercial";
import { useBillingMonitor } from "@/hooks/use-billing-monitor";
import { useEnterpriseCel } from "@/hooks/use-enterprise-cel";
import { EnterpriseCel, EnterpriseTeam } from "./enterprise-cel";
import { DIVISION_COLOR } from "@/lib/divisions";
import { divisionSummary } from "@/lib/commercial-gia";
import { colorFor, initials, rand, shortDate } from "@/lib/operations";
import type { CommercialData } from "@/lib/commercial";

// A Commercial division page (Commercial North, Commercial South, Enterprise) on live Metabase data, in the standard division layout:
// Overview, Charts, Quotes, Ticket pipeline, Onboarding (the new clients), then Race, CRM's (the reps, with personal pages) and AI last, the same last three on every division page.
const NAV: [string, string][] = [["s-overview", "📊 Overview"], ["s-charts", "📈 Charts"], ["s-billing", "💰 Billing"], ["s-cel", "📦 CEL orders"], ["s-quotes", "📝 Quotes"], ["s-pipeline", "🎫 Pipeline"], ["s-onboarding", "🆕 Onboarding"], ["s-race", "🏆 Race"], ["s-reps", "👤 CRM's"]];
// The month choice: this month, or 1 to 3 months back (the Metabase questions take a "months back" setting). Charts of the last twelve months are not affected.
const PERIODS = ["This month", "Last month", "2 months ago", "3 months ago"];
const whenOf = (d: { back?: number; period: string }) => (d.back ? `in ${d.period}` : "this month");
const pc = (v: number) => `${Math.round(v * 10) / 10}%`;
const tone = (s: string) => (s === "OVER" ? "g" : s === "NEAR" ? "a" : s === "UNDER" ? "r" : "n") as "g" | "a" | "r" | "n";
const statusWord = (s: string) => (s === "OVER" ? "Over pace" : s === "NEAR" ? "Near pace" : s === "UNDER" ? "Under pace" : "No target");
const BAND_COLORS: Record<string, string> = { "0-7 days": "#47CD9B", "8-30 days": "#F5C451", "Over 30 days": "#FF5C5C" };

function Overview({ d }: { d: CommercialData }) {
  const o = d.overview;
  return (
    <section id="s-overview">
      <Kpis>
        <Kpi value={rand(o.newMrc)} label={`New MRC ${whenOf(d)}`} sub={o.target > 0 ? `target ${rand(o.target)}` : "no target set"} tone="good" />
        <Kpi value={o.target > 0 ? pc(o.pctTarget) : "–"} label="Of the monthly target" tone={o.status === "UNDER" ? "bad" : o.status === "OVER" ? "good" : undefined} />
        <Kpi value={o.target > 0 ? pc(o.pctPace) : "–"} label="Of the pace expected today" sub={statusWord(o.status)} tone={o.status === "UNDER" ? "bad" : o.status === "OVER" ? "good" : undefined} />
        <Kpi value={rand(o.totalMrc)} label="Total MRC" sub="new, upgrades and renewals" />
        <Kpi value={rand(o.nrc)} label="NRC" sub={`${o.sofs} SOFs`} />
        <Kpi value={o.openQuotes} label="Open quotes" sub={`${rand(o.openQuotesMrc)} MRC`} />
        <Kpi value={o.quotesOver30} label="Quotes over 30 days" tone={o.quotesOver30 > 0 ? "bad" : "good"} />
        <Kpi value={`${o.repsOver} / ${o.reps}`} label="Reps over pace" sub={`${o.repsUnder} under half pace`} tone={o.repsUnder > 0 ? "bad" : undefined} />
      </Kpis>
    </section>
  );
}

function RaceSection({ d }: { d: CommercialData }) {
  const list = [...d.race].sort((a, b) => b.new_mrc - a.new_mrc);
  if (!list.length) return <section id="s-race"><div className="sec"><Note>No sales have been recorded for {d.branch} {whenOf(d)} yet.</Note></div></section>;
  const tot = list.reduce((s, r) => s + r.new_mrc, 0) || 1;
  const items: RaceItem[] = list.map((r) => {
    const expected = r.pct_pace > 0 ? Math.round((r.target * r.pct_target) / r.pct_pace) : undefined; // where they should be by today
    return {
      name: r.rep, value: r.new_mrc, valueText: rand(r.new_mrc), endText: rand(r.new_mrc), marker: expected,
      markerTip: `Pace expected by today: ${rand(expected)} of ${rand(r.target)}`,
      sub: `${pc(r.pct_target)} of target · ${statusWord(r.status)}`,
      tip: [r.rep, `${rand(r.new_mrc)} new MRC · ${Math.round((100 * r.new_mrc) / tot)}% of the branch`, `${r.sofs} SOFs · NRC ${rand(r.total_nrc)}`],
    };
  });
  return (
    <section id="s-race">
      <div className="sec">
        <Podium items={items} title="Top sellers" />
        <Race items={items} title="The race to target" />
        <Dl title="Leaderboard" count={`${list.length} reps`} open>
          <Tbl
            head={["#", "Rep", "Target", "New MRC", "Upgrade", "Renewal", "Total MRC", "NRC", "SOFs", "% of target", "% of pace", "Gap to target"]}
            rows={d.race.map((r) => [r.rank, <b key="n">{r.rep}</b>, rand(r.target), rand(r.new_mrc), rand(r.upgrade_mrc), rand(r.renewal_mrc), rand(r.total_mrc), rand(r.total_nrc), r.sofs, pc(r.pct_target), <Badge key="s" tone={tone(r.status)}>{pc(r.pct_pace)} · {statusWord(r.status)}</Badge>, rand(r.gap_to_target)])}
          />
        </Dl>
      </div>
    </section>
  );
}

function Charts({ d }: { d: CommercialData }) {
  const { daily, monthly, churn } = d.charts;
  const bands = Object.entries(d.quotes.bands).map(([n, v]) => ({ n, c: BAND_COLORS[n] ?? "#A58CFF", v }));
  return (
    <section id="s-charts">
      <div className="sec alt">
        <div className="hd">Quarters</div>
        <Quarterly monthly={d.monthly} target={d.overview.target} who={d.name || d.branch} division={d.division} quarterTargets={d.quarterTargets} canEdit={d.canEditQuarterTargets} />
        <div className="hd" style={{ marginTop: 26 }}>Charts</div>
        <div className="grid2e">
          <div className="card up">
            <div className="ttl">New MRC {whenOf(d)} against the pace <small>cumulative, in rand</small></div>
            {daily.length ? <><Lines labels={daily.map((r) => shortDate(r.day))} series={[{ n: "New MRC", c: "#47CD9B", v: daily.map((r) => r.cumulative_new_mrc ?? 0) }, { n: "Target pace", c: "#F5C451", v: daily.map((r) => r.target_pace ?? 0) }]} unit="" /><Legend items={[{ n: "New MRC", c: "#47CD9B" }, { n: "Target pace", c: "#F5C451" }]} /></> : <Note>No daily figures yet.</Note>}
          </div>
          <div className="card up">
            <div className="ttl">New MRC by month <small>from SOFs and from Ninja, in rand</small></div>
            {monthly.length ? <><Bars labels={monthly.map((r) => String(r.month_label))} stacked unit="" series={[{ n: "From SOFs", c: "#5B85FF", v: monthly.map((r) => r.new_mrc_sof ?? 0) }, { n: "From Ninja", c: "#3FCBE2", v: monthly.map((r) => r.new_mrc_ninja ?? 0) }]} /><Legend items={[{ n: "From SOFs", c: "#5B85FF" }, { n: "From Ninja", c: "#3FCBE2" }]} /></> : <Note>No monthly figures yet.</Note>}
          </div>
        </div>
        <div className="grid2e" style={{ marginTop: 16 }}>
          <div className="card up">
            <div className="ttl">Churned MRC by month <small>cancellations and migrations, in rand</small></div>
            {churn.length ? <Bars labels={churn.map((r) => String(r.month_label))} unit="" series={[{ n: "Churned MRC", c: "#FF5C5C", v: churn.map((r) => r.churn_mrc ?? 0) }]} /> : <Note>No churn figures yet.</Note>}
          </div>
          <div className="card up">
            <div className="ttl">Open quotes by age <small>{d.quotes.total} quotes</small></div>
            <div style={{ display: "grid", gridTemplateColumns: "minmax(180px, 260px) 1fr", gap: 20, alignItems: "center" }}>
              <Pie parts={bands} />
              <div>{bands.length ? bands.map((m) => (
                <div key={m.n} style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid rgba(var(--w),.07)" }}>
                  <span><i style={{ display: "inline-block", width: 10, height: 10, borderRadius: "50%", background: m.c, marginRight: 8 }} />{m.n}</span><b>{m.v}</b>
                </div>
              )) : <div className="muted">No open quotes.</div>}</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Quotes({ d }: { d: CommercialData }) {
  const q = d.quotes;
  const [find, setFind] = useState("");
  const [band, setBand] = useState("all");
  const needle = find.trim().toLowerCase().replace(/#/g, "");
  const found = q.rows.filter((r) => !needle || [r.reference, r.order_ref, r.rep, r.company, r.account].join(" ").toLowerCase().replace(/#/g, "").includes(needle));
  const list = found.filter((r) => band === "all" || r.age_band === band);
  return (
    <section id="s-quotes">
      <div className="sec">
        <div className="hd">Quotes</div>
        <div className="tools">
          <button type="button" className={`pill ${band === "all" ? "on" : ""}`} onClick={() => setBand("all")}>All<span className="cnt">{found.length}</span></button>
          {Object.keys(q.bands).map((b) => <button key={b} type="button" className={`pill ${band === b ? "on" : ""}`} onClick={() => setBand(b)}>{b}<span className="cnt">{found.filter((r) => r.age_band === b).length}</span></button>)}
          <input className="srch" type="search" placeholder="Search quote, order, rep or company…" aria-label="Search the open quotes" value={find} onChange={(e) => setFind(e.target.value)} />
        </div>
        <Dl title="Open quotes, oldest first" count={list.length === q.rows.length ? shown(q.rows.length, q.total) : `${list.length} of ${q.rows.length} shown`} open>
          <Tbl
            head={["Aluxium order", "Quote", "Rep", "Company", "Account", "Issued", "Age (days)", "Band", "MRC", "NRC"]}
            empty="No quotes match."
            rows={list.map((r) => [r.order_ref ? <RefLink key="o" url={r.url}>{r.order_ref}</RefLink> : <span key="o" className="muted">–</span>, r.reference, r.rep, r.company, r.account, shortDate(r.issued_on), r.age_days, <Badge key="b" tone={r.age_days > 30 ? "r" : r.age_days > 7 ? "a" : "g"}>{r.age_band}</Badge>, rand(r.mrc), rand(r.nrc)])}
          />
        </Dl>
        <Dl title="Quotes by rep" count={`${q.byRep.length} reps`}>
          <Tbl
            head={["Rep", "Open quotes", "Open MRC", "Issued", "Signed", "Expired", "Conversion", "Average days to sign"]}
            rows={q.byRep.map((r) => [<b key="n">{r.rep}</b>, r.open_quotes, rand(r.open_mrc), r.issued, r.signed, r.expired, <Badge key="c" tone={r.conversion_pct >= 40 ? "g" : r.conversion_pct >= 20 ? "a" : "r"}>{pc(r.conversion_pct)}</Badge>, r.avg_days_to_sign])}
          />
        </Dl>
      </div>
    </section>
  );
}

function Pipeline({ d }: { d: CommercialData }) {
  return (
    <section id="s-pipeline">
      <div className="sec alt">
        <div className="hd">Reseller tickets in the {d.pipeline} pipeline</div>
        <Dl title="Rep accountability" count={`${d.pipelineRows.length} reps`} open>
          <Tbl
            head={["Rep", "Open", "With ICTGlobe", "Waiting externally", "Red", "Amber", "Green", "Grey", "Follow-ups", "Overdue commitments", "No next action", "Oldest untouched (days)", "Last meaningful engagement"]}
            rows={d.pipelineRows.map((r) => [<b key="n">{r.rep}</b>, r.open, r.with_ictglobe, r.waiting_externally, <Badge key="r" tone={r.red > 0 ? "r" : "n"}>{r.red}</Badge>, <Badge key="a" tone={r.amber > 0 ? "a" : "n"}>{r.amber}</Badge>, r.green, r.grey, r.outstanding_follow_ups, <Badge key="o" tone={r.overdue_commitments > 0 ? "r" : "n"}>{r.overdue_commitments}</Badge>, r.no_next_action, r.oldest_untouched_wd, r.last_meaningful_engagement])}
          />
        </Dl>
      </div>
    </section>
  );
}

function Reps({ d, editTarget }: { d: CommercialData; editTarget: (rep: string) => void }) {
  return (
    <section id="s-reps">
      <div className="sec">
        <div className="hd">CRM&apos;s · {d.race.length} team members</div>
        <div className="cels">
          {d.race.map((r, i) => {
            const pct = Math.min(100, Math.round(r.pct_target));
            return (
              <div className="cc up" key={r.rep} style={{ animationDelay: `${i * 0.05}s` }}>
                <div className="cc-h">
                  <span className="avl" style={{ background: colorFor(r.rep) }}>{initials(r.rep)}</span>
                  <div><div className="cc-n">{r.rep}</div><div className="cc-u">CRM · {d.branch}</div></div>
                  <span className="cc-rk">#{r.rank}</span>
                </div>
                <div className="cc-st"><span className="g"><b>{rand(r.new_mrc)}</b>new MRC</span><span><b>{rand(r.total_mrc)}</b>total</span><span><b>{r.sofs}</b>SOFs</span><span className={r.status === "UNDER" ? "r" : ""}><b>{pc(r.pct_pace)}</b>of pace</span></div>
                <div className="cc-hl">
                  <div className="ln"><b>Target:</b><span>{rand(r.target)} (gap {rand(r.gap_to_target)})</span></div>
                  <div className="pr"><span>Of the monthly target</span><b>{pc(r.pct_target)}</b></div>
                  <div className="bar7"><i style={{ width: `${pct}%`, background: r.status === "OVER" ? "#47CD9B" : r.status === "NEAR" ? "#F5C451" : "#FF8A8A" }} /></div>
                </div>
                {d.editableReps?.includes(r.rep) ? <button type="button" className="cc-btn" onClick={() => editTarget(r.rep)} style={{ marginBottom: 6 }}>🎯 {r.target_source === "slim" ? "Edit target" : r.target > 0 ? "Set target in SLiM" : "Set target"}</button> : null}
                {d.viewableReps?.some((n) => n.toLowerCase() === r.rep.toLowerCase()) ? <Link className="cc-btn" to={`/performance/${d.division}/rep/${encodeURIComponent(r.rep)}`} style={{ textDecoration: "none" }}>📂 View rep page</Link> : null}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

const MOverview = memo(Overview), MRace = memo(RaceSection), MCharts = memo(Charts), MQuotes = memo(Quotes), MPipeline = memo(Pipeline), MReps = memo(Reps);

export function CommercialPage({ divisionKey }: { divisionKey: string }) {
  const [period, setPeriod] = useState(PERIODS[0]);
  const back = PERIODS.indexOf(period);
  const { data, isLoading, isError, error } = useCommercial(divisionKey, true, back);
  const [summary, setSummary] = useState<Date | null>(null);
  const [targetFor, setTargetFor] = useState<string | null>(null); // the CRM whose monthly target is being set
  // The new-client list is SLiM's own (vetting and Onboarding records), not Metabase; people who may not see it simply do not get the section.
  const ob = useDivisionOnboarding(divisionKey).data;
  // The billing summary is for managers and admins only; for anyone else the request is refused and the section (and its menu entry) simply does not appear.
  const billing = useBillingMonitor();
  // Enterprise also has its CEL (order handling) section; nobody else asks for it.
  const ent = useEnterpriseCel(divisionKey === "enterprise");
  const nav = useMemo<[string, string][]>(() => {
    const base = NAV.filter(([id]) => (ob || id !== "s-onboarding") && (billing.data || id !== "s-billing") && (ent.data || id !== "s-cel"));
    return data?.canSummarise ? [...base, ["s-ai", "🤖 AI"]] : base;
  }, [data?.canSummarise, ob, billing.data, ent.data]);
  // A client or account number: which CRM is it linked to? Highlight that CRM's card (whoever can open this page may do this; the client page keeps its own access rule).
  const findAccount = useCallback(async (q: string): Promise<SearchItem[]> => {
    const r = await fetchData(`/performance/commercial/${divisionKey}/client-find?q=${encodeURIComponent(q)}`) as { matches: { account: string; company: string; type: string; crm: string; partnerAccount: string }[] };
    return r.matches.map((m) => ({
      ref: m.account, title: m.company, tag: m.type === "reseller" ? "Reseller / Business Partner" : m.partnerAccount ? `Client of ${m.partnerAccount}` : "Client",
      detail: m.crm ? `CRM: ${m.crm}` : "No CRM linked",
      pick: () => {
        const names = m.crm.split(",").map((n) => n.trim().toLowerCase()).filter(Boolean);
        const cards = Array.from(document.querySelectorAll("#s-reps .cc")).filter((c) => names.includes((c.querySelector(".cc-n")?.textContent ?? "").trim().toLowerCase()));
        if (cards.length) { flashElement(cards[0]); cards.slice(1).forEach((c) => flashElement(c)); toast.success(`${m.account} · ${m.company} is linked to ${m.crm}.`); }
        else toast.info(m.crm ? `${m.account} · ${m.company} is linked to ${m.crm}, who is not in this division's list this month.` : `${m.account} · ${m.company} has no CRM linked in billing.`);
      },
    }));
  }, [divisionKey]);
  const searchItems = useMemo<SearchItem[]>(() => [
    ...quoteItems(data?.quotes.rows),
    ...(ob?.items ?? []).map((i) => ({ ref: i.name, title: i.salesRepName ? `Sales rep: ${i.salesRepName}` : "Sales rep not set", tag: `New client · ${STAGES.find((s) => s.key === i.stage)?.label ?? i.stage}` })),
  ], [data?.quotes.rows, ob]);
  if (isLoading) return <Loader />;
  if (isError || !data) return <DivisionError error={error} what={`the ${divisionKey.replace(/-/g, " ")}`} />;
  return (
    <DivisionShell
      badge={data.name} period={data.period} periodLabel="Month" periodPicker={{ options: PERIODS, value: period, onChange: setPeriod, hint: "Month for the figures, the race, the quotes and the pipeline. The last-twelve-months charts always show the whole year." }} demo={data.demo} live={data.live} updated={ago(data.updatedAt)} nav={nav}
      accent={DIVISION_COLOR[divisionKey.replace(/-/g, "_")]} canExport={data.canExport} search={{ items: searchItems, placeholder: "Find a quote, client or account…", remote: findAccount }}
      notes={<>
        {data.stale ? <span className="muted">Showing the last answer while the figures refresh</span> : null}
        {data.missing ? <span className="muted" style={{ color: "var(--pk-bad)" }}>{data.missing} question{data.missing === 1 ? "" : "s"} could not be loaded</span> : null}
      </>}
    >
      {ent.data ? <EnterpriseTeam team={ent.data.team} /> : null}
      <MOverview d={data} />
      <MCharts d={data} />
      {billing.data ? <DivisionBilling data={billing.data} divisionKey={divisionKey} /> : null}
      {ent.data ? <EnterpriseCel data={ent.data} /> : null}
      <MQuotes d={data} />
      <MPipeline d={data} />
      {ob ? <NewOnboarding ob={ob} /> : null}
      <MRace d={data} />
      <MReps d={data} editTarget={setTargetFor} />
      {data.canSummarise ? (
        <AiSection id="s-ai" options={[{ key: "sum", label: "Write AI Summary", hint: "Where to focus, gaps to close, coaching and opportunities for the team", icon: <Sparkles size={17} />, onPick: () => setSummary(new Date()) }]}>
          {summary ? <GiaSummary when={summary} sections={divisionSummary(data)} note="Built from this page's numbers only, only when asked. Suggestions to discuss, not a review. Only managers and admins can ask for this." onHide={() => setSummary(null)} /> : <p className="muted">No AI assistance requested yet. Use Ask GIA above to write a summary.</p>}
        </AiSection>
      ) : null}
      {targetFor ? <TargetDialog division={divisionKey} rep={targetFor.replace(/\s*\*$/, "")} current={data.race.find((r) => r.rep === targetFor)?.target ?? 0} note={data.race.find((r) => r.rep === targetFor)?.target_source === "slim" ? undefined : "The target now shown comes from Metabase; saving one here replaces it."} onClose={() => setTargetFor(null)} /> : null}
    </DivisionShell>
  );
}
