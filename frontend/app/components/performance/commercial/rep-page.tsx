import { useState } from "react";
import { BACK_CLASS, DESC_CLASS, TITLE_STYLE } from "../page-head";
import { Link, useSearchParams } from "react-router";
import { ArrowLeft, CalendarDays, ClipboardList, ShieldAlert, Sparkles } from "lucide-react";
import { DivisionShell, ago } from "../division-shell";
import { quoteItems } from "../track-search";
import { AiSection, GiaSummary, giaTime } from "../ai-section";
import { DailyChecklist } from "../daily-checklist";
import { RepPicture } from "../avatars";
import { RepCalendar } from "../rep-calendar";
import { PackClientsPanel } from "../pack-clients-panel";
import { PackSofPanel } from "../pack-sof-panel";
import { Quarterly } from "./quarterly";
import { TargetDialog } from "./target-dialog";
import { ACCENTS } from "../pack-view";
import { Badge, Dl, Kpi, Kpis, Note, RefLink, Tbl, shown } from "../operations/ui";
import { Loader } from "@/components/loader";
import { useCommercialRep } from "@/hooks/use-commercial";
import { useRep } from "@/hooks/use-performance";
import { useAuth } from "@/provider/auth-context";
import { DIVISION_COLOR } from "@/lib/divisions";
import { repChecklist, repSummary } from "@/lib/commercial-gia";
import { rand, shortDate } from "@/lib/operations";

// A sales rep's own page, on live data, in the standard personal-page layout (Overview, Against target, Quotes, Ticket pipeline,
// Clients, AI Notes and Recommendations). It is for the rep, the person they report to and admins (the server decides).
// The client portfolio, SOF list and "Onboard a customer" still come from SLiM's own customer records.
const NAV: [string, string][] = [["r-top", "📊 Overview"], ["r-pace", "🎯 Target"], ["r-quotes", "📝 Quotes"], ["r-pipeline", "🎫 Tickets"], ["r-clients", "👥 Clients"], ["r-ai", "🤖 AI"]];
const HEALTH_ORDER: Record<string, number> = { R: 0, A: 1, G: 2, X: 3 };
const pc = (v: number) => `${Math.round(v * 10) / 10}%`;
const word = (s: string) => (s === "OVER" ? "Over pace" : s === "NEAR" ? "Near pace" : "Under pace");

export function CommercialRepPage({ divisionKey, rep }: { divisionKey: string; rep: string }) {
  const live = useCommercialRep(divisionKey, rep);
  const pk = useRep(divisionKey, rep); // the customer records
  const { isAdmin } = useAuth();
  const [gia, setGia] = useState<{ summary: Date | null; list: Date | null }>({ summary: null, list: null });
  // Coming back from a client page (Back to ...) reopens the client list it was opened from.
  const [sp, setSp] = useSearchParams();
  const [clientsOpen, setClientsOpen] = useState(sp.get("clients") === "1");
  const closeClients = () => { setClientsOpen(false); if (sp.has("clients")) setSp((p) => { p.delete("clients"); return p; }, { replace: true }); };
  const [sofsOpen, setSofsOpen] = useState(false);
  const [editingTarget, setEditingTarget] = useState(false);
  const [calOpen, setCalOpen] = useState(false); // the rep's calendar pop-up (example entries for now, see rep-calendar.tsx)
  const back = <Link to={`/performance/${divisionKey}`} className={BACK_CLASS}><ArrowLeft className="size-4" />Back to the division</Link>;

  if (live.isLoading) return <Loader />;
  if (live.isError || !live.data) {
    const forbidden = (live.error as any)?.response?.status === 403;
    return (
      <div className="space-y-2 py-10 text-center">
        {forbidden ? <ShieldAlert className="mx-auto size-8 text-muted-foreground" aria-hidden="true" /> : null}
        <p className="text-lg font-semibold">{forbidden ? "This page is private" : "We could not find that sales rep this month"}</p>
        <p className="mx-auto max-w-md text-sm text-muted-foreground">{forbidden ? "A sales rep's page is open to the rep, the person they report to, and admins." : "They may not be in this division, or the figures could not be loaded."}</p>
        <Link to={`/performance/${divisionKey}`} className="text-sm underline">Back to the division</Link>
      </div>
    );
  }
  const c = live.data, m = c.me;
  const quotes = [...c.quotes].sort((a, b) => b.age_days - a.age_days);
  const a = c.accountability;
  const pct = Math.min(100, Math.round(m.pct_target));
  const share = c.team.newMrc > 0 ? Math.round((100 * m.new_mrc) / c.team.newMrc) : 0;
  const c1 = pk.data;
  const a1 = ACCENTS[divisionKey] ?? ACCENTS["commercial-north"];
  const accent = { "--div": a1.div, "--div-dark": a1.dark, "--div-strip": a1.strip } as React.CSSProperties;
  const onboardUrl = c1 && (c1.isSelf || isAdmin) ? `/vetting/new?${new URLSearchParams({ rep: c1.rep.name, branch: c1.division.branch }).toString()}` : undefined;
  const first = m.rep.split(" ")[0];

  return (
    <div className="space-y-4">
      <div>{back}<h1 className="text-2xl font-bold" style={TITLE_STYLE}>{m.rep}</h1><p className={DESC_CLASS}>CRM · {c.branch} · {c.period}</p></div>
      <DivisionShell badge="CRM" period={c.period} periodLabel="Month" demo={c.demo} live={c.live} updated={ago(c.updatedAt)} nav={NAV} accent={DIVISION_COLOR[divisionKey.replace(/-/g, "_")]} canExport search={{ items: quoteItems(c.quotes), placeholder: "Find a quote…" }}>
        <div className="sec" id="r-top">
          <div className="cc-h" style={{ borderRadius: 12, border: "1px solid rgba(var(--w),.14)" }}>
            <span className="avl" style={{ width: 64, height: 64, overflow: "hidden", padding: 0 }}>{c1 ? <RepPicture name={m.rep} photo={c1.photo} chosen={c1.avatar} round /> : null}</span>
            <div><div className="cc-n" style={{ fontSize: "1.25rem" }}>{m.rep}</div><div className="cc-u">CRM · {c.branch}</div></div>
            <span className="cc-rk" style={{ fontSize: "1.4rem" }}>#{c.rank} of {c.teamSize}</span>
            <button type="button" className="rp-iconbtn" style={{ marginLeft: 12 }} onClick={() => setCalOpen(true)}><CalendarDays size={18} aria-hidden="true" />Calendar</button>
          </div>
        </div>
        <Kpis>
          <Kpi value={rand(m.new_mrc)} label="New MRC this month" tone="good" />
          <Kpi value={pc(m.pct_target)} label="Of the monthly target" tone={m.status === "UNDER" ? "bad" : m.status === "OVER" ? "good" : undefined} />
          <Kpi value={pc(m.pct_pace)} label="Of the pace expected today" sub={word(m.status)} tone={m.status === "UNDER" ? "bad" : m.status === "OVER" ? "good" : undefined} />
          <Kpi value={rand(m.total_mrc)} label="Total MRC" />
          <Kpi value={rand(m.total_nrc)} label="NRC" sub={`${m.sofs} SOFs`} />
          <Kpi value={c.quotes.length} label="Open quotes" sub={rand(c.quotes.reduce((s, q) => s + q.mrc, 0)) + " MRC"} />
          <Kpi value={a?.red ?? 0} label="Red tickets" tone={(a?.red ?? 0) > 0 ? "bad" : "good"} />
        </Kpis>
        <div className="sec alt" id="r-pace">
          <div className="hd">This month against the target</div>
          {c.canEditTarget ? <div className="tools"><button type="button" className="pill on" onClick={() => setEditingTarget(true)}>🎯 {c.targetSetting ? "Edit monthly target" : "Set monthly target"}</button><span className="muted">{c.targetSetting ? `Set in SLiM${c.targetSetting.updatedByName ? ` by ${c.targetSetting.updatedByName}` : ""}` : "Now from Metabase; saving one here replaces it"}</span></div> : null}
          <div className="grid2e">
            <div className="card up">
              <div className="ttl">Against the monthly target <small>{rand(m.new_mrc)} of {rand(m.target)}</small></div>
              <div className="bar7"><i style={{ width: `${pct}%`, background: m.status === "OVER" ? "#47CD9B" : m.status === "NEAR" ? "#F5C451" : "#FF8A8A" }} /></div>
              <div className="muted" style={{ marginTop: 8 }}>{pc(m.pct_target)} of the target · {rand(m.gap_to_target)} still to go</div>
            </div>
            <div className="card up">
              <div className="ttl">Against the branch <small>{c.branch}</small></div>
              <div><b style={{ fontSize: "1.4rem", color: "var(--pk-ink)" }}>#{c.rank}</b> <span className="muted">of {c.teamSize} reps</span> <Badge tone={m.status === "OVER" ? "g" : m.status === "NEAR" ? "a" : "r"}>{word(m.status)}</Badge></div>
              <div className="muted" style={{ marginTop: 8 }}>{share}% of the branch&apos;s new MRC this month</div>
            </div>
          </div>
        </div>
        <div className="sec">
          <div className="hd">Quarters</div>
          <Quarterly monthly={c.monthly} target={m.target ?? 0} who={m.rep} division={divisionKey} rep={m.rep.replace(/\s*\*$/, "")} quarterTargets={c.quarterTargets} canEdit={c.canEditQuarterTargets} />
        </div>
        <div className="sec" id="r-quotes">
          <div className="hd">Open quotes</div>
          {c.quoteStats ? (
            <Kpis>
              <Kpi value={c.quoteStats.issued} label="Quotes issued" />
              <Kpi value={c.quoteStats.signed} label="Signed" tone="good" />
              <Kpi value={pc(c.quoteStats.conversion_pct)} label="Conversion" />
              <Kpi value={c.quoteStats.avg_days_to_sign} label="Average days to sign" />
            </Kpis>
          ) : null}
          <Dl title="Open quotes, oldest first" count={shown(quotes.length, quotes.length)}>
            <Tbl
              head={["Aluxium order", "Quote", "Company", "Account", "Issued", "Age (days)", "Band", "MRC", "NRC"]}
              rows={quotes.map((q) => [q.order_ref ? <RefLink key="o" url={q.url}>{q.order_ref}</RefLink> : <span key="o" className="muted">–</span>, q.reference, q.company, q.account, shortDate(q.issued_on), q.age_days, <Badge key="b" tone={q.age_days > 30 ? "r" : q.age_days > 7 ? "a" : "g"}>{q.age_band}</Badge>, rand(q.mrc), rand(q.nrc)])}
              empty="No open quotes."
            />
          </Dl>
        </div>
        <div className="sec alt" id="r-pipeline">
          <div className="hd">Reseller tickets</div>
          {a ? (
            <Kpis>
              <Kpi value={a.open} label="Open tickets" />
              <Kpi value={a.with_ictglobe} label="With ICTGlobe" />
              <Kpi value={a.waiting_externally} label="Waiting externally" />
              <Kpi value={a.red} label="Red" tone={a.red > 0 ? "bad" : "good"} />
              <Kpi value={a.amber} label="Amber" />
              <Kpi value={a.overdue_commitments} label="Overdue commitments" tone={a.overdue_commitments > 0 ? "bad" : "good"} />
              <Kpi value={a.no_next_action} label="No next action" />
              <Kpi value={a.outstanding_follow_ups} label="Follow-ups outstanding" />
            </Kpis>
          ) : <Note>No ticket figures for this rep this month.</Note>}
          <Dl title="Open reseller tickets, most urgent first" count={shown(c.tickets.length, c.tickets.length)}>
            <Tbl
              name={`Reseller tickets ${m.rep}`}
              head={["Aluxium ticket", "Subject", "Reseller", "Status", "Health", "With", "Age (days)", "Days without progress", "Next action"]}
              rows={[...c.tickets].sort((x, y) => HEALTH_ORDER[x.health_code] - HEALTH_ORDER[y.health_code] || y.wd_since_progress - x.wd_since_progress).map((t) => [
                <RefLink key="t" url={t.url}>#{t.ticket}</RefLink>, t.subject, t.reseller || "–", t.status, <Badge key="h" tone={t.health_code === "R" ? "r" : t.health_code === "A" ? "a" : t.health_code === "G" ? "g" : "n"}>{t.health}</Badge>,
                t.ball, t.age, t.wd_since_progress, t.next_action || (t.no_next_action ? "None recorded" : "–"),
              ])}
              empty="No open reseller tickets for this rep."
            />
          </Dl>
        </div>
        <div className="sec" id="r-clients">
          <div className="hd">Client portfolio</div>
          <div className="card up">
            {c1 ? (
              <>
                <div className="muted" style={{ marginBottom: 12 }}>{c1.rep.counts.active} active clients · {c1.rep.counts.newClients} new · from SLiM&apos;s customer records</div>
                <div className="tools">
                  <button type="button" className="pill on" onClick={() => setClientsOpen(true)}>View clients</button>
                  <button type="button" className="pill" onClick={() => setSofsOpen(true)}>View SOF list</button>
                  {onboardUrl ? <Link className="pill" to={onboardUrl}>Onboard a customer</Link> : null}
                </div>
              </>
            ) : <div className="muted">{pk.isLoading ? "Loading the client records…" : "The client records could not be loaded for this rep."}</div>}
          </div>
        </div>
        <AiSection id="r-ai" options={[
          { key: "sum", label: "Write AI Summary", hint: "Where to focus, gaps to close, coaching and opportunities", icon: <Sparkles size={17} />, onPick: () => setGia((g) => ({ ...g, summary: new Date() })) },
          { key: "list", label: "Task list", hint: "Today's tasks, most urgent first. Export to Excel or print", icon: <ClipboardList size={17} />, onPick: () => setGia((g) => ({ ...g, list: new Date() })) },
        ]}>
          {gia.summary ? <GiaSummary when={gia.summary} sections={repSummary(c)} note={`Built from ${first}'s own numbers only, only when asked. Suggestions to discuss, not a review. Only ${first}, their manager and admins see this page.`} onHide={() => setGia((g) => ({ ...g, summary: null }))} /> : null}
          {gia.list ? <DailyChecklist id="r-checklist" title={`Task list · ${m.rep}`} when={gia.list} source="quotes and tickets" items={repChecklist(c)} file={`Task list - ${m.rep} - ${new Date().toISOString().slice(0, 10)}.xlsx`} onClose={() => setGia((g) => ({ ...g, list: null }))} /> : null}
          {!gia.summary && !gia.list ? <p className="muted">No AI assistance requested yet. Use Ask GIA above to write a Globe Intelligent Agent summary or a suggested task list for today.</p> : null}
        </AiSection>
      </DivisionShell>
      {editingTarget ? <TargetDialog division={divisionKey} rep={m.rep.replace(/\s*\*$/, "")} current={m.target ?? 0} note={c.targetSetting ? undefined : "The target now shown comes from Metabase; saving one here replaces it."} onClose={() => setEditingTarget(false)} /> : null}
      {calOpen && <RepCalendar name={m.rep} accent={accent} onClose={() => setCalOpen(false)} />}
      {clientsOpen && c1 && <PackClientsPanel rep={c1.rep} divisionKey={c1.division.key} accent={accent} isOfficer={isAdmin} onboardUrl={onboardUrl} onClose={closeClients} />}
      {sofsOpen && c1 && (
        <PackSofPanel
          sofs={c1.sofs} title={`${first} — SOF List`} total={c1.sofTotal} asOf={c1.sofsLive ? new Date().toISOString() : c1.pack?.importedAt ?? new Date().toISOString()}
          source={c1.sofsLive ? "Live from the billing system: the active SOFs of this rep's clients." : c1.pack ? `Refreshed monthly from the billing system. Pack: ${c1.pack.period}.` : "No data yet."} accent={accent} onClose={() => setSofsOpen(false)}
        />
      )}
    </div>
  );
}
