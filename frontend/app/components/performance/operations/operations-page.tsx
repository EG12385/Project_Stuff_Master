import { memo, useCallback, useMemo, useState } from "react";
import { Billing } from "./billing";
import { CelStats, Portfolios, Team } from "./cels";
import { Churn } from "./churn";
import { Orders } from "./orders";
import { Sla } from "./sla";
import { DivisionError } from "../division-error";
import { DailyChecklist } from "../daily-checklist";
import { opsChecklist } from "@/lib/ops-gia";
import { AiSection, GiaStamp } from "../ai-section";
import { jump } from "./jump-nav";
import { orderItems } from "../track-search";
import { DivisionShell, ago } from "../division-shell";
import { ClipboardList, Sparkles } from "lucide-react";
import { Overview, Pipeline } from "./overview";
import { Loader } from "@/components/loader";
import { useOperations, useSummary } from "@/hooks/use-operations";
import type { UnitFilter } from "@/lib/operations";

// The Operations division page (Performance → Operations): one long page on live data with a sticky jump menu.
// Order: the informative sections first (Overview, Pipeline, CEL stats, Orders, Billing, Churn), then Race, Staff (the CEL portfolios) and AI last,
// the same last three on every division page.
const NAV: [string, string][] = [["s-overview", "📊 Overview"], ["s-pipeline", "🚚 Pipeline"], ["s-charts", "📈 CEL stats"], ["s-orders", "📦 Orders"], ["s-sla", "⏱ SLA"], ["s-billing", "💰 Billing"], ["s-churn", "📉 Churn"], ["s-team", "🏆 Race"], ["s-cels", "👤 Staff"]];
// The billing period choice: now, or 1 to 3 periods back. It changes Billing and Churn (their Metabase questions take a "months back" setting); the pipeline, order register, SLA and CEL questions are live and always show now.
const PERIODS = ["Current billing period", "Previous billing period", "2 periods back", "3 periods back"];

function SummaryPanel({ s, onClose }: { s: { yesterday: string; attention: string; focus: string; generatedAt: string }; onClose: () => void }) {
  return (
    <>
      <GiaStamp when={s.generatedAt} />
      <div className="brief up">
        <div className="bf y"><h4>☀️ Yesterday</h4><p>{s.yesterday}</p></div>
        <div className="bf a"><h4>🚨 Needs attention today</h4><p>{s.attention}</p></div>
        <div className="bf f"><h4>🎯 Focus</h4><p>{s.focus}</p></div>
      </div>
      <div className="tools" style={{ marginTop: 12 }}><button type="button" className="pill" onClick={onClose}>Hide summary</button><span className="muted">Only the Operations manager and admins can ask for this. It is written from the live figures when you ask, and is not kept.</span></div>
    </>
  );
}

// The sections only re-draw when the data, the unit or the order filter changes.
const MOverview = memo(Overview), MPipeline = memo(Pipeline), MTeam = memo(Team), MPortfolios = memo(Portfolios), MCelStats = memo(CelStats), MOrders = memo(Orders), MSla = memo(Sla), MBilling = memo(Billing), MChurn = memo(Churn);

export function OperationsPage() {
  const [period, setPeriod] = useState(PERIODS[0]);
  const back = PERIODS.indexOf(period);
  const { data, isLoading, isError, error } = useOperations(true, back);
  // The unit filter lives in the order register only; every other section always shows all units.
  const [ordersUnit, setOrdersUnit] = useState<UnitFilter>("all");
  const [flt, setFlt] = useState("all");
  const [list, setList] = useState<Date | null>(null); // the task list, only produced when asked
  const summary = useSummary();
  const nav = useMemo<[string, string][]>(() => (data?.canSummarise ? [...NAV, ["s-ai", "🤖 AI"]] : NAV), [data?.canSummarise]);

  // Set the filter first, let the register draw, then scroll to it (so the scroll is not disturbed by the re-draw).
  const goOrders = useCallback((f: string, u?: UnitFilter) => { setFlt(f); if (u) setOrdersUnit(u); requestAnimationFrame(() => requestAnimationFrame(() => jump("s-orders"))); }, []);

  const searchItems = useMemo(() => {
    if (!data) return [];
    const b = data.billing.lists, c = data.churn.lists;
    return [
      ...orderItems(data.orders.register.rows, "Open order"),
      ...orderItems(data.cels.completed.rows, "Completed"),
      ...orderItems(b.toBill.rows, "To bill"), ...orderItems(b.newServices.rows, "New service"), ...orderItems(b.billed.rows, "Billed"),
      ...orderItems(b.replacements.rows, "Replacement"), ...orderItems(b.migrations.rows, "Migration"),
      ...orderItems(c.outstanding.rows, "AB outstanding"), ...orderItems(c.removed.rows, "AB removed"), ...orderItems(c.cutoff.rows, "Cut-off"), ...orderItems(c.reconciliation.rows, "Reconciliation"),
    ];
  }, [data]);
  if (isLoading) return <Loader />;
  if (isError || !data) return <DivisionError error={error} what="Operations" />;

  return (
    <DivisionShell
      badge="Operations" period={data.period} periodPicker={{ options: PERIODS, value: period, onChange: setPeriod, hint: "Changes Billing and Churn. The pipeline, order register, service levels and CEL race are live and always show now." }} demo={data.demo} live={data.live} updated={ago(data.updatedAt)} nav={nav}
      canExport={data.canExport} search={{ items: searchItems, placeholder: "Find an order…" }} slogan={<>“Every order is a customer waiting. <em>Let&apos;s get them live.</em>”</>}
      notes={<>
        {back > 0 ? <span className="muted" style={{ color: "var(--pk-warn)" }}>Billing and Churn show {PERIODS[back].toLowerCase()}; everything else is live</span> : null}
        {data.stale ? <span className="muted">Showing the last answer while the figures refresh</span> : null}
        {data.missing ? <span className="muted" style={{ color: "var(--pk-bad)" }}>{data.missing} question{data.missing === 1 ? "" : "s"} could not be loaded</span> : null}
      </>}
    >
      <MOverview d={data} goOrders={goOrders} />
      <MPipeline d={data} goOrders={goOrders} />
      <MCelStats d={data} />
      <MOrders d={data} unit={ordersUnit} setUnit={setOrdersUnit} flt={flt} setFlt={setFlt} />
      <MSla d={data} goOrders={goOrders} />
      <MBilling d={data} />
      <MChurn d={data} />
      <MTeam d={data} />
      <MPortfolios d={data} />
      {data.canSummarise ? (
        <AiSection id="s-ai" options={[
          { key: "sum", label: "Write AI Summary", hint: "Yesterday, what needs attention and the focus for today", icon: <Sparkles size={17} />, busy: summary.isPending, onPick: () => summary.mutate() },
          { key: "list", label: "Task list", hint: "What to chase today across the team, most urgent first. Export to Excel or print", icon: <ClipboardList size={17} />, onPick: () => setList(new Date()) },
        ]}>
          {summary.data ? <SummaryPanel s={summary.data} onClose={() => summary.reset()} /> : summary.isPending ? <p className="muted">GIA is writing the summary…</p> : !list ? <p className="muted">No AI assistance requested yet. Use Ask GIA above to write a Globe Intelligent Agent summary or a suggested task list for today.</p> : null}
          {list ? <DailyChecklist id="ops-checklist" title="Task list · Operations" when={list} source="live orders, billing and churn figures" items={opsChecklist(data)} file={`Task list - Operations - ${new Date().toISOString().slice(0, 10)}.xlsx`} onClose={() => setList(null)} /> : null}
          {summary.isError ? <div className="note">The summary could not be written right now. Please try again in a moment.</div> : null}
        </AiSection>
      ) : null}
    </DivisionShell>
  );
}
