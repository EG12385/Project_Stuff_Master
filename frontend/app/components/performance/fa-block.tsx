import type { ReactNode } from "react";
import { Bars, Legend } from "./operations/charts";
import { Badge, Note, Person, Tbl } from "./operations/ui";
import { colorFor, num1, rand, sum } from "@/lib/operations";

// Finance administrators (FAs): who billed what this billing period and what each still has waiting. This one block is
// shown on BOTH the Operations page (Billing) and the Finance division, so the two always show the same thing.
// It must sit inside an element with the "ops" class (operations.css supplies its look). Data: the "by finance
// administrator" and "billed per day by FA" Metabase questions, passed through by the server unchanged.

const FA_COLORS: Record<string, string> = { xanthe: "#F5C451", mmathapelo: "#3FCBE2", favour: "#F477B6", unassigned: "#94a3b8" };
export const faColor = (name: string) => FA_COLORS[String(name).toLowerCase()] ?? colorFor(name);

// `side` (optional) is a second chart card shown next to the billed-per-day chart, at the same size.
export function FaBlock({ fas, daily, side }: { fas: any[]; daily: any[]; side?: ReactNode }) {
  if (!fas.length) return <Note>The finance administrator figures are not available right now.</Note>;
  const billed = sum(fas.map((f) => f.billed));
  const timed = fas.filter((f) => typeof f.avg_days_to_bill === "number" && f.billed > 0);
  const avg = timed.length ? sum(timed.map((f) => f.avg_days_to_bill * f.billed)) / sum(timed.map((f) => f.billed)) : null;
  return (
    <>
      <div className="hd" style={{ marginTop: 20 }}>Finance administrators (FAs) · billed this period and still to bill</div>
      <div className="fas">
        {fas.map((f) => (
          <div className="fa up" key={f.fa}>
            <span className="avl" style={{ background: faColor(f.fa) }}>{String(f.fa).slice(0, 2).toUpperCase()}</span>
            <div>
              <div className="cc-n">{f.fa}</div>
              <div className="muted" style={{ fontSize: "var(--fs-sm)" }}>Billed <b>{f.billed}</b> · To bill <b>{f.to_be_billed}</b><br />Oldest waiting <b>{f.oldest_to_bill_days ?? 0} days</b></div>
            </div>
          </div>
        ))}
      </div>
      <Tbl
        head={["FA", "Billed", "New services", "New MRC (R)", "NRC orders", "NRC (R)", "Replacements", "Migrations", "To be billed", "Oldest waiting (days)", "Avg days to bill"]}
        rows={fas.map((f) => [
          <Person key="p" name={f.fa} color={faColor(f.fa)} />, f.billed, f.new_services, rand(f.new_mrc ?? 0), f.nrc_orders, rand(f.nrc_value ?? 0, true), f.replacements, f.migrations, f.to_be_billed,
          <Badge key="o" tone={(f.oldest_to_bill_days ?? 0) > 10 ? "r" : "a"}>{f.oldest_to_bill_days ?? 0}</Badge>, num1(f.avg_days_to_bill),
        ])}
        foot={["Total", billed, sum(fas.map((f) => f.new_services)), rand(sum(fas.map((f) => f.new_mrc))), sum(fas.map((f) => f.nrc_orders)), rand(sum(fas.map((f) => f.nrc_value)), true), sum(fas.map((f) => f.replacements)), sum(fas.map((f) => f.migrations)), sum(fas.map((f) => f.to_be_billed)), "", avg == null ? "–" : num1(avg)]}
      />
      {daily.length || side ? (
        <div className={side ? "grid2e" : undefined} style={{ marginTop: 16 }}>
          {daily.length ? (
            <div className="card up">
              <div className="ttl">Orders billed per day <small>by FA</small></div>
              <Bars stacked labels={daily.map((r) => r.day_label)} series={fas.map((f) => ({ n: f.fa, c: faColor(f.fa), v: daily.map((r) => r[String(f.fa).toLowerCase()] ?? 0) }))} />
              <Legend items={fas.map((f) => ({ n: f.fa, c: faColor(f.fa) }))} />
            </div>
          ) : null}
          {side}
        </div>
      ) : null}
    </>
  );
}
