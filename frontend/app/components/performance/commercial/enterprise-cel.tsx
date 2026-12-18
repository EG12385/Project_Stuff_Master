import { useState } from "react";
import { Badge, Kpi, Kpis, Note, RefLink, Tbl } from "../operations/ui";
import type { EnterpriseCelData, EntOrder } from "@/lib/enterprise-cel";

// The Enterprise team and its CEL section. Enterprise is run separately from the Operations division: one manager, one CRM and one CEL.
// The CEL's orders come from the "Enterprise Orders" team in Aluxium; every order reference opens its Aluxium record in a new tab.
const day = (s: string) => (s ? new Date(`${s}T00:00:00`).toLocaleDateString("en-ZA", { day: "numeric", month: "short", year: "numeric" }) : "–");
const FLAG_TONE: Record<string, "a" | "r" | "n"> = { "Pending cancellation": "r", Stagnant: "a", "On hold": "a", "High priority": "r", "Target TBC": "n" };
const short = (s: string) => (s.length > 70 ? `${s.slice(0, 67)}…` : s);

export function EnterpriseTeam({ team }: { team: EnterpriseCelData["team"] }) {
  const person = (role: string, name?: string) => (name ? (
    <div key={role} style={{ minWidth: 180, padding: "8px 14px", border: "1px solid rgba(var(--w),.25)", borderRadius: 10 }}>
      <div className="muted" style={{ fontSize: 12 }}>{role}</div><div style={{ color: "var(--pk-ink)", fontWeight: 700 }}>{name}</div>
    </div>
  ) : null);
  return <div style={{ display: "flex", flexWrap: "wrap", gap: 10, margin: "0 0 14px" }}>{person("Manager", team.manager)}{person("CRM", team.crm)}{person("CEL", team.cel)}</div>;
}

const orderRow = (o: EntOrder, done: boolean) => [
  <RefLink key="r" url={o.url}>{o.ref}</RefLink>, short(o.subject.replace(/^OR#\d+\s*\|\s*/, "")), o.sof || "–", o.stage, o.annuity, o.cel,
  done ? day(o.completedOn) : `${Math.round(o.daysInStage)} days`,
  done ? "" : (o.flags.length ? <span key="f" style={{ display: "inline-flex", gap: 4, flexWrap: "wrap" }}>{o.flags.map((f) => <Badge key={f} tone={FLAG_TONE[f] ?? "n"}>{f}</Badge>)}</span> : <Badge tone="g">Progressing</Badge>),
];

export function EnterpriseCel({ data }: { data: EnterpriseCelData }) {
  const [view, setView] = useState<string>(data.period.key); // the billing period whose completed orders are listed
  const t = data.tiles;
  const done = data.completed.filter((o) => o.period === view);
  const picked = data.periods.find((p) => p.key === view) ?? data.periods[0];
  const others = data.owners.filter((o) => o.name !== data.cel);
  const change = t.completedThis - t.completedLast;
  return (
    <section id="s-cel">
      <div className="sec alt">
        <div className="hd">CEL · Enterprise orders{data.cel ? ` · ${data.cel}` : ""}</div>
        {!data.available ? <Note>The Enterprise orders could not be loaded from Metabase just now. Try again in a minute.</Note> : (
          <>
            <Kpis tiles>
              <Kpi value={t.completedThis} label="Completed this period" sub={`${data.period.label} · ${change === 0 ? "same as" : change > 0 ? `${change} more than` : `${-change} fewer than`} last period (${t.completedLast})`} />
              <Kpi value={t.average} label="Average per period" sub="the last 4 completed periods" />
              <Kpi value={t.open} label="Open orders" sub={t.open ? `oldest ${t.oldestDays} days in its stage` : "nothing open"} />
              <Kpi value={t.attention} label="Need attention" tone={t.attention ? "bad" : "good"} sub="stagnant, on hold, pending cancellation or high priority" />
            </Kpis>

            <div className="hd2" style={{ margin: "14px 0 6px", fontWeight: 700 }}>Open orders · {t.open}</div>
            <Tbl name="Enterprise open orders" head={["Order", "Description", "SOF", "Stage", "Type", "CEL", "In this stage", "Status"]} rows={data.open.map((o) => orderRow(o, false))} empty="No open Enterprise orders." />

            <div className="hd2" style={{ margin: "18px 0 6px", fontWeight: 700 }}>Completed orders · {picked?.completed ?? 0}</div>
            <div className="tools" style={{ flexWrap: "wrap" }}>
              <span className="muted">Billing period</span>
              {data.periods.map((p) => <button key={p.key} type="button" className={`pill${view === p.key ? " on" : ""}`} onClick={() => setView(p.key)} title={p.label}>{p.current ? "This period" : p.label.replace(/ 20\d\d/g, "")} · {p.completed}</button>)}
            </div>
            <Tbl name={`Enterprise completed orders ${view}`} head={["Order", "Description", "SOF", "Stage", "Type", "CEL", "Completed", ""]} rows={done.map((o) => orderRow(o, true))} empty="No orders were completed in this period." />
            <div className="hint">{picked?.label}{picked?.current ? " (still running)" : ""}. A billing period runs from the 4th of a month to the 3rd of the next, the same as Operations. Orders come from the Enterprise Orders team in Aluxium; a completed order is one in Billing, Quality Assurance or Done. Status words come from the order&apos;s own name and tags.</div>
            {others.length ? <div className="hint">{data.cel} owns {t.ownedByCel} of the {t.activeTotal} active Enterprise orders. The rest: {others.map((o) => `${o.name} ${o.orders}`).join(", ")}.</div> : null}
          </>
        )}
      </div>
    </section>
  );
}
