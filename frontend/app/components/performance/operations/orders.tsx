import { useState } from "react";
import { Badge, ExportBtn, Note, UnitChip, UnitPills, RefLink } from "./ui";
import { pipelineUnits } from "./overview";
import { ALL_UNITS, UNITS, type OperationsData, type UnitFilter, type UnitKey } from "@/lib/operations";

// The live order register: every open order in the pipeline with its stage, how long it has been there, its CEL and its status.
// Order numbers, SOF references and subjects (which include the customer) show to everyone who can open Operations.

export const FILTERS: Record<string, string> = { all: "All", delayed: "Delayed", stag: "Stagnant", high: "High priority", pend: "Pending cancellation", nocel: "No CEL" };

export const statusTone = (s: string): "g" | "a" | "r" | "n" => (s === "Over stage limit" ? "r" : s === "Pending cancellation" || s === "Stagnant" ? "a" : s === "Target TBC" ? "n" : "g");

export const matches = (r: any, flt: string) => {
  switch (flt) {
    // The same rule as the Delayed figure: over the stage limit, or stagnant / pending cancellation and also past the limit (so the count here equals the card).
    case "delayed": return r.status === "Over stage limit" || ((r.status === "Stagnant" || r.status === "Pending cancellation") && r.stage_limit > 0 && r.days_in_stage > r.stage_limit);
    case "stag": return r.status === "Stagnant";
    case "high": return r.high_priority === true;
    case "pend": return r.status === "Pending cancellation";
    case "nocel": return !r.cel || r.cel === "Unassigned";
    default: return true;
  }
};

export function Orders({ d, unit, setUnit, flt, setFlt }: { d: OperationsData; unit: UnitFilter; setUnit: (u: UnitFilter) => void; flt: string; setFlt: (f: string) => void }) {
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const found = (r: any) => !needle || [r.order_ref, r.sof, r.subject, r.cel].join(" ").toLowerCase().includes(needle);
  // Every order is listed (the page scrolls); the counts show how many each choice would give with the other choices kept.
  const inUnit = (r: any, u: UnitFilter) => (u === "all" ? pipelineUnits("all").includes(r.unit as UnitKey) : r.unit === u);
  const base = d.orders.register.rows.filter(found);
  const rows = base.filter((r) => inUnit(r, unit) && matches(r, flt));
  const unitCounts = Object.fromEntries((["all", ...ALL_UNITS] as UnitFilter[]).map((u) => [u, base.filter((r) => inUnit(r, u) && matches(r, flt)).length])) as Partial<Record<UnitFilter, number>>;
  const unitName = unit === "all" ? "all units" : UNITS[unit].name;
  const us = pipelineUnits(unit);
  return (
    <section id="s-orders" data-xl>
      <div className="sec alt">
        <div className="hd">Live order register</div>
        <UnitPills unit={unit} setUnit={setUnit} counts={unitCounts} />
        <div className="tools">
          {Object.entries(FILTERS).map(([k, l]) => <button key={k} type="button" className={`pill ${flt === k ? "on" : ""}`} onClick={() => setFlt(k)}>{l}<span className="cnt">{base.filter((r) => inUnit(r, unit) && matches(r, k)).length}</span></button>)}
          <input className="srch" placeholder="Search order, SOF, subject or CEL…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search orders" />
          <ExportBtn name="Live order register" />
        </div>
        <div className="muted" style={{ margin: "0 0 10px" }}>Showing <b>{rows.length}</b> order{rows.length === 1 ? "" : "s"} · {unitName} · {FILTERS[flt]}{needle ? ` · matching "${q.trim()}"` : ""}</div>
        {!us.length ? <Note>Enterprise and Networks orders are not part of the live pipeline questions, so the register has nothing to show for this entity. Billing and Churn include it.</Note> : null}
        <div className="card scroll">
          <table>
            <thead><tr>{["Order", "SOF", "Unit", "Stage", "CEL", "Status", "Days in stage", "Target month", "Order subject"].map((h) => <th key={h}>{h}</th>)}</tr></thead>
            <tbody>
              {rows.map((r) => {
                const lim = r.stage_limit || 0, days = r.days_in_stage || 0, p = lim ? Math.min(100, (100 * days) / lim) : 0, c = days > lim ? "#FF5C5C" : p > 80 ? "#F5C451" : "#47CD9B";
                return (
                  <tr key={r.order_ref}>
                    <td><RefLink url={r.url}>{r.order_ref}</RefLink></td><td>{r.sof}</td><td><UnitChip unit={r.unit} /></td><td>{r.stage}</td><td>{r.cel || "–"}</td>
                    <td><Badge tone={statusTone(r.status)}>{r.status}</Badge>{r.high_priority ? <> <Badge tone="r">High priority</Badge></> : null}</td>
                    <td><div className="cb"><div className="tk"><i style={{ width: `${p}%`, background: c }} /></div>{Math.round(days)} / {lim}</div></td>
                    <td>{r.target_month ? r.target_month : "–"}</td>
                    <td style={{ whiteSpace: "normal", minWidth: 360 }}>{r.subject}</td>
                  </tr>
                );
              })}
              {!rows.length ? <tr><td colSpan={9} style={{ textAlign: "center", padding: 26 }}>Nothing here. 🎉</td></tr> : null}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
