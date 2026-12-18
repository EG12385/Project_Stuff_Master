import { useState } from "react";
import { BACK_CLASS, DESC_CLASS, TITLE_STYLE } from "../page-head";
import { Link, useSearchParams } from "react-router";
import { Sparkles } from "lucide-react";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { DivisionShell, ago } from "../division-shell";
import { AiSection, GiaSummary } from "../ai-section";
import { Bars, Legend, Pie } from "../operations/charts";
import { Kpi, Kpis } from "../operations/ui";
import { Badge, Dl, Note, RefLink, Tbl, shown } from "../operations/ui";
import { Loader } from "@/components/loader";
import { useClient, useClientSupport } from "@/hooks/use-commercial";
import { ClientSupport } from "./client-support";
import { rangeOf } from "@/lib/client-support";
import { DIVISION_COLOR } from "@/lib/divisions";
import { dateYear, rand, shortDate } from "@/lib/operations";
import { clientOpportunities } from "@/lib/client-gia";
import type { ClientData, NinjaClients, ProductMix, ServiceSummary } from "@/lib/client";

// One client account of a CRM, on live data: the same layout as the CRM's page, with everything about this client. The cards under the
// name are shortcuts to the sections below. Sections: Active SOFs, Customers, Services and products, then Contact and Customer summary.
const NAV: [string, string][] = [["c-top", "📊 Overview"], ["c-sofs", "📝 Active SOFs"], ["c-base", "👥 Customers"], ["c-services", "🧩 Services"], ["c-voice", "📞 Voice"], ["c-support", "🎧 Support"], ["c-opps", "💡 Opportunities"], ["c-contact", "☎️ Contact"]];
const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
const monthName = (ym: string) => (ym ? new Date(`${ym}-01T00:00:00`).toLocaleDateString("en-ZA", { month: "short", year: "numeric" }) : "–");
const KIND_COLOR: Record<string, string> = { Connectivity: "#5B85FF", "Hosting and cloud": "#3FCBE2", Voice: "#A58CFF", Other: "#F5C451" };

const Shortcut = ({ target, value, label, sub, tone }: { target: string; value: React.ReactNode; label: string; sub?: React.ReactNode; tone?: "good" | "bad" }) => (
  <button type="button" onClick={() => go(target)} className={`kpi ${tone ?? ""}`} style={{ cursor: "pointer", background: "none", border: 0, font: "inherit", color: "inherit" }} title={`Go to ${label}`}>
    <b>{value}</b><span>{label}</span>{sub ? <em>{sub}</em> : null}
  </button>
);

const STATUS_TONE: Record<string, "g" | "a" | "r" | "n"> = { Billed: "g", "Never billed": "r", "Partly billed": "r", "Removed from billing": "a", "Partly removed from billing": "a", "No SOF": "n", "SOF no longer active": "n", "No charge": "n" };

// What is sold on the active SOFs, grouped by service, against what billing charges. A line is billed when billing has a line that points at it.
function ServiceSummaryTable({ c, ss }: { c: ClientData; ss: ServiceSummary }) {
  const [f, setF] = useState<"all" | "never" | "removed" | "nosof">("all");
  const t = ss.totals;
  const rows = ss.rows.filter((r) => f === "all" || (f === "never" && r.not_billed > 0) || (f === "removed" && r.removed > 0) || (f === "nosof" && r.status === "No SOF"));
  return (
    <>
      <Kpis tiles>
        <Kpi value={t.services} label="Services sold" sub={`${rand(t.soldMonthly)} per month on the SOFs`} />
        <Kpi value={rand(t.billedMonthly)} label="Billed per month" sub="what billing charges" />
        <Kpi value={t.notBilled} label="Never billed" tone={t.notBilled ? "bad" : undefined} sub={t.notBilled ? `${rand(t.notBilledMonthly)} per month sold` : "nothing missing"} />
        <Kpi value={t.removed} label="Removed from billing" sub={t.removed ? `${rand(t.removedMonthly)} per month, SOF still active` : "none"} />
        <Kpi value={t.noSof} label="Billed, no SOF" sub="added in Ninja or by hand" />
      </Kpis>
      <div className="tools" style={{ flexWrap: "wrap", margin: "10px 0" }}>
        {([["all", `All (${ss.rows.length})`], ["never", `Never billed (${t.notBilled})`], ["removed", `Removed from billing (${t.removed})`], ["nosof", `Billed, no SOF (${t.noSof})`]] as const).map(([k, l]) => <button key={k} type="button" className={`pill${f === k ? " on" : ""}`} onClick={() => setF(k)}>{l}</button>)}
      </div>
      <Tbl
        name={`Services summary ${c.account}`}
        head={["Service", "Type", "Sold", "Billed", "Per month sold", "Per month billed", "Months left", "Status", "SOFs"]}
        rows={rows.map((r) => [r.name, r.type, r.sold, r.billed, rand(r.sold_monthly, true), rand(r.billed_monthly, true), r.months_left ?? "–", <Badge key="s" tone={STATUS_TONE[r.status] ?? "n"}>{r.status}</Badge>, r.sofs.length ? (r.sofs.length > 2 ? `${r.sofs.length} SOFs` : r.sofs.join(", ")) : "–"])}
        empty="Nothing in this view."
      />
      <Note><b>Never billed</b>: sold on an active SOF but billing has never had a line for it, so this may be an opportunity to bill (or a SOF to correct). <b>Removed from billing</b>: billing once had a line that was taken off while the SOF is still active, so the service may have been cancelled and the SOF is out of date. Check before acting. Monthly values are per month, excl VAT. Months left is the shortest term left on its SOF lines. Lines with no charge are free items (rebates, rates).</Note>
      {ss.once.length ? (
        <Dl title="Hardware, set-up and once-off items" count={shown(ss.once.length, ss.once.length)}>
          <Tbl name={`Once-off items ${c.account}`} head={["Item", "Type", "Qty", "Lines", "Value (ex VAT)", "SOFs"]} rows={ss.once.map((o) => [o.name, o.type, o.qty, o.lines, rand(o.value, true), o.sofs])} />
        </Dl>
      ) : null}
    </>
  );
}

const WHEEL_COLORS = ["#5B85FF", "#FF6FA5", "#A58CFF", "#F59E0B", "#2FB5A8", "#5FD08A"];
const OTHER_COLOR = "#8A94A6";
const WHEEL_ICON: Record<string, string> = { connectivity: "📶", voice: "📞", callint: "🎙️", cloud: "☁️", managed: "🛡️", platforms: "🧩", other: "📦" };

// The ICTGlobe Product Wheel for this account: a segment per category with how many of its products are in use (one dot per product, filled when in use).
// Select a segment to see its products next to the wheel. Not in use = something to propose (to the reseller / partner to confirm, never to its clients).
function ProductWheel({ c, mix }: { c: ClientData; mix: ProductMix }) {
  const partner = c.kind !== "direct";
  const n = mix.categories.length || 1;
  const strongest = Math.max(0, mix.categories.filter((k) => !k.other).reduce((bi, k, i, all) => (k.used / Math.max(k.total, 1) > all[bi].used / Math.max(all[bi].total, 1) ? i : bi), 0));
  const [sel, setSel] = useState(strongest);
  const cat = mix.categories[Math.min(sel, n - 1)];
  const col = (i: number) => (mix.categories[i]?.other ? OTHER_COLOR : WHEEL_COLORS[i % WHEEL_COLORS.length]);
  const C = 200, R1 = 62, R2 = 160, RD = 179;
  const pt = (a: number, r: number) => [C + r * Math.cos(a), C + r * Math.sin(a)];
  const seg = (i: number) => { const a0 = (i / n) * 2 * Math.PI - Math.PI / 2 + 0.035, a1 = ((i + 1) / n) * 2 * Math.PI - Math.PI / 2 - 0.035; const [x0, y0] = pt(a0, R2), [x1, y1] = pt(a1, R2), [x2, y2] = pt(a1, R1), [x3, y3] = pt(a0, R1); return `M${x0},${y0} A${R2},${R2} 0 0 1 ${x1},${y1} L${x2},${y2} A${R1},${R1} 0 0 0 ${x3},${y3} Z`; };
  return (
    <div style={{ display: "flex", gap: 20, flexWrap: "wrap", alignItems: "flex-start", marginBottom: 22 }}>
      <div style={{ flex: "3 1 440px", maxWidth: 600, minWidth: 300 }}>
        <svg viewBox="0 0 400 400" width="100%" role="img" aria-label="Product wheel: select a segment to see its products" style={{ display: "block" }}>
          {mix.categories.map((k, i) => {
            const mid = ((i + 0.5) / n) * 2 * Math.PI - Math.PI / 2, on = i === sel;
            const [lx, ly] = pt(mid, (R1 + R2) / 2 + 2);
            const lines = k.wheel.length ? k.wheel : [k.name];
            return (
              <g key={k.slug} onClick={() => setSel(i)} style={{ cursor: "pointer" }} role="button" aria-label={k.other ? `${k.name}: ${k.used} services not mapped to a wheel product yet` : `${k.name}: ${k.used} of ${k.total} in use`}>
                <path d={seg(i)} fill={col(i)} fillOpacity={on ? 1 : k.other ? 0.16 : 0.14 + (0.3 * k.used) / Math.max(k.total, 1)} stroke={col(i)} strokeWidth={on ? 2 : 1} />
                <text x={lx} y={ly - 22} textAnchor="middle" fontSize="19">{WHEEL_ICON[k.slug] ?? "◻️"}</text>
                {lines.map((t, j) => <text key={j} x={lx} y={ly + 1 + j * 14} textAnchor="middle" fontSize="12.5" fontWeight="700" fill={on ? "#fff" : "currentColor"}>{t}</text>)}
                <text x={lx} y={ly + 5 + lines.length * 14} textAnchor="middle" fontSize="11" fill={on ? "#fff" : "currentColor"} fillOpacity={on ? 0.95 : 0.7}>{k.other ? `${k.used} service${k.used === 1 ? "" : "s"}` : `${k.used} of ${k.total} in use`}</text>
                {k.other ? null : k.products.map((p, j) => { const a = ((i + (j + 0.5) / k.products.length) / n) * 2 * Math.PI - Math.PI / 2; const [dx, dy] = pt(a, RD); return <circle key={p.slug} cx={dx} cy={dy} r={6.5} fill={p.used ? col(i) : "none"} stroke={col(i)} strokeWidth={1.6} fillOpacity={0.95}><title>{`${p.name}: ${p.used ? "in use" : "not in use"}`}</title></circle>; })}
              </g>
            );
          })}
          <circle cx={C} cy={C} r={R1 - 8} fill="none" stroke="currentColor" strokeOpacity=".25" />
          <text x={C} y={C - 3} textAnchor="middle" fontSize="24" fontWeight="800" fill="currentColor">{mix.used}/{mix.total}</text>
          <text x={C} y={C + 13} textAnchor="middle" fontSize="8.5" fontWeight="700" fill="currentColor" fillOpacity=".7" letterSpacing=".6">IN USE</text>
        </svg>
        <div className="muted" style={{ textAlign: "center", fontSize: "var(--fs-sm)" }}>Filled dot = in use, empty dot = not in use. Select a segment to see its products. Other lists what no wheel product matches yet.</div>
      </div>
      <div style={{ flex: "2 1 300px", minWidth: 280 }}>
        <div className="card up" style={{ borderTop: `4px solid ${col(sel)}`, padding: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
            <b style={{ fontSize: "1.1rem" }}>{WHEEL_ICON[cat.slug] ?? ""} {cat.name}</b>
            <span className="muted">{cat.other ? `${cat.used} services not mapped to a wheel product yet` : `${cat.used} of ${cat.total} products in use`}</span>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10, ...(cat.other ? { maxHeight: 460, overflowY: "auto", paddingRight: 4 } : {}) }}>
            {cat.products.map((p) => (
              <div key={p.slug} style={{ border: "1px solid rgba(var(--w),.14)", borderLeft: `4px solid ${p.used ? col(sel) : "rgba(var(--w),.2)"}`, borderRadius: 8, padding: "8px 10px", opacity: p.used ? 1 : 0.6 }}>
                <b>{p.name}</b>
                <div style={{ marginTop: 3 }}>
                  {p.used ? <>{"✅ In use"}{p.qty ? ` ×${p.qty}` : ""}{p.monthly ? ` · ${rand(p.monthly)} per month` : ""} {p.sources.includes("SOF, not billed") ? <Badge tone="r">incl. unbilled</Badge> : null}</> : p.removed ? <Badge tone="a">removed from billing</Badge> : <span className="muted">Not in use</span>}
                </div>
                {p.lines.length ? <div className="muted" style={{ fontSize: ".78rem", marginTop: 4 }}>{p.lines.slice(0, 3).join(" · ")}</div> : null}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div style={{ flexBasis: "100%" }}>
        <Note><b>{mix.used} of {mix.total} wheel products in use.</b> Built from the active SOFs, billing, Ninja and the voice invoices, matched by keywords from the product text, so check a surprising result. Products not in use are what could be proposed{partner ? " to the reseller / business partner to confirm (never to its clients)" : ""}. {mix.unmatched ? `${mix.unmatched} services did not match a wheel product yet (hardware, IP blocks, fees and similar): see Other on the wheel.` : ""}</Note>
      </div>
    </div>
  );
}

// The renewal view: the monthly services with a fixed term, by when their term ends. Month to month lines have no end and are left out.
function RenewalView({ c }: { c: ClientData }) {
  const [win, setWin] = useState<3 | 6 | 12 | 999>(12);
  const now = new Date();
  const monthOf = (m: number) => new Date(now.getFullYear(), now.getMonth() + m, 1).toISOString().slice(0, 7);
  const groups = new Map<string, { name: string; type: string; sof: string; qty: number; value: number; left: number; client: string; signed: string; billing: string }>();
  for (const p of c.productsInUse) {
    if (!p.recurring || p.term <= 1 || p.months_left == null) continue;
    const k = `${p.sof}|${p.description}`; const g = groups.get(k) ?? { name: p.description, type: p.type, sof: p.sof, qty: 0, value: 0, left: p.months_left, client: p.client ?? "", signed: p.signed_on, billing: p.live_items > 0 ? "Billed" : p.removed_items > 0 ? "Removed from billing" : "Never billed" };
    g.qty += p.qty; g.value += p.price * p.qty; groups.set(k, g);
  }
  const all = [...groups.values()].sort((a, b) => a.left - b.left || b.value - a.value);
  const within = (m: number) => all.filter((g) => g.left <= m);
  const sum = (l: typeof all) => l.reduce((t, g) => t + g.value, 0);
  const shownRows = all.filter((g) => g.left <= win);
  const byMonth = Array.from({ length: 12 }, (_, i) => ({ m: monthOf(i), v: sum(all.filter((g) => g.left === i)) }));
  const mtm = c.productsInUse.filter((p) => p.recurring && (p.term <= 1 || p.months_left == null));
  return (
    <div style={{ margin: "18px 0" }}>
      <div className="ttl" style={{ margin: "4px 0 8px" }}>Renewals - services by end of term</div>
      <Kpis tiles>
        <Kpi value={within(3).length} label="End within 3 months" tone={within(3).length ? "bad" : undefined} sub={`${rand(sum(within(3)))} per month`} />
        <Kpi value={within(6).length} label="End within 6 months" sub={`${rand(sum(within(6)))} per month`} />
        <Kpi value={within(12).length} label="End within 12 months" sub={`${rand(sum(within(12)))} per month`} />
        <Kpi value={all.length} label="Services with a fixed term" sub={`${rand(sum(all))} per month`} />
        <Kpi value={mtm.length} label="Month to month" sub="no end date to chase" />
      </Kpis>
      {all.length ? (
        <div className="card up" style={{ marginTop: 12 }}>
          <div className="ttl">Monthly value ending, next 12 months <small>in rand per month, excl VAT</small></div>
          <Bars labels={byMonth.map((x) => monthName(x.m).replace(" 20", " "))} unit="" h={170} fs={11} series={[{ n: "Ending", c: "#F59E0B", v: byMonth.map((x) => Math.round(x.v)) }]} />
        </div>
      ) : null}
      <div className="tools" style={{ flexWrap: "wrap", margin: "10px 0" }}>
        {([[3, "Next 3 months"], [6, "Next 6 months"], [12, "Next 12 months"], [999, "All terms"]] as const).map(([k, l]) => <button key={k} type="button" className={`pill${win === k ? " on" : ""}`} onClick={() => setWin(k)}>{l}</button>)}
      </div>
      <Tbl
        name={`Renewals ${c.account}`}
        head={["Service", "Type", "SOF", "Qty", "Per month", "Ends", "Months left", "Billing", "Client"]}
        rows={shownRows.map((g) => [g.name, g.type, g.sof, g.qty, rand(g.value, true), monthName(monthOf(g.left)), <Badge key="b" tone={expiryTone(g.left)}>{g.left === 0 ? "This month" : `${g.left} month${g.left === 1 ? "" : "s"}`}</Badge>, <Badge key="g" tone={STATUS_TONE[g.billing] ?? "n"}>{g.billing}</Badge>, g.client || "–"])}
        empty="No service with a fixed term ends in this window."
      />
      <Note>Months left is the term left on the SOF line. A renewal is a chance to review the service, upgrade it, or confirm it is still wanted. A line marked Removed from billing may already be cancelled, so confirm before renewing it. {c.kind !== "direct" ? "For a reseller / business partner, take renewals to the reseller / business partner, not to their clients." : ""}</Note>
    </div>
  );
}

// The clients Ninja holds under a reseller / business partner and what each has, so it is clear where the reseller sells.
function NinjaClientsTable({ c, nc }: { c: ClientData; nc: NinjaClients }) {
  const [only, setOnly] = useState(false);
  const [wide, setWide] = useState(false);
  const [q, setQ] = useState("");
  const rows = nc.clients.filter((x) => (!only || x.total > 0) && (!q.trim() || `${x.company} ${x.account}`.toLowerCase().includes(q.trim().toLowerCase())));
  const mix = nc.mix.filter((m) => m.total > 0);
  return (
    <Dl title="Clients in Ninja and what they have" count={shown(rows.length, nc.clients.length)}>
      <div className="tools" style={{ flexWrap: "wrap" }}>
        <button type="button" className={`pill${only ? " on" : ""}`} onClick={() => setOnly(true)}>With services ({nc.withServices})</button>
        <button type="button" className={`pill${only ? "" : " on"}`} onClick={() => setOnly(false)}>All clients ({nc.clients.length})</button>
        <button type="button" className={`pill${wide ? " on" : ""}`} onClick={() => setWide((w) => !w)}>{wide ? "Key columns" : "All columns"}</button>
        <input className="srch" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a client…" aria-label="Find a client" style={{ maxWidth: 260 }} />
      </div>
      {mix.length ? (
        <div className="card up" style={{ margin: "10px 0" }}>
          <div className="ttl">Where this {c.kind === "reseller" ? "reseller" : "partner"} sells <small>services in Ninja, and how many clients have each</small></div>
          <Bars labels={mix.map((m) => m.label)} unit="" h={170} fs={11} series={[{ n: "Services", c: "#5B85FF", v: mix.map((m) => m.total) }, { n: "Clients with it", c: "#A58CFF", v: mix.map((m) => m.clients) }]} />
        </div>
      ) : <Note>None of these clients has a service recorded in Ninja yet.</Note>}
      <Tbl
        name={`Ninja clients ${c.account}`}
        head={wide
          ? ["Client", "Account", "Type", "Since", "Active SOFs", "Connectivity billed", "Hosting billed", "Voice billed", "Other billed", "SIP accounts", "Numbers", "PBXs", "Licences", "Servers", "Connectivity (Ninja)", "Hosting (Ninja)", "VPNs", "Total"]
          : ["Client", "Account", "Type", "Since", "Active SOFs", "Connectivity billed", "Hosting billed", "Voice billed", "Other billed", "In Ninja", "Total"]}
        rows={rows.map((x) => {
          const ninja = x.total - x.billed_total;
          const key = [x.company, x.account || "–", x.type, monthName(x.created), x.sofs, x.billed["Connectivity"], x.billed["Hosting and cloud"], x.billed["Voice"], x.billed["Other"]];
          return wide ? [...key, x.sip_accounts, x.numbers, x.pbxs, x.licences, x.servers, x.connectivity, x.hosting, x.vpns, <b key="t">{x.total}</b>] : [...key, ninja, <b key="t">{x.total}</b>];
        })}
        empty="No clients match."
      />
      <Note>"Billed" counts the monthly services on this account's active SOFs that name the client (in the Aluxium order or the product text). "In Ninja" is what Ninja holds for the client. {nc.unattributed.sofs ? `${nc.unattributed.sofs} SOFs (${nc.unattributed.services} monthly services) name no client, so they are the ${c.kind === "reseller" ? "reseller's" : "partner's"} own or unnamed. They are listed under Services and products.` : ""}</Note>
    </Dl>
  );
}

function expiryTone(m: number | null): "g" | "a" | "r" | "n" { return m === null ? "n" : m <= 3 ? "r" : m <= 6 ? "a" : "g"; }

export function ClientPage({ divisionKey, account }: { divisionKey: string; account: string }) {
  const live = useClient(divisionKey, account);
  const [sp] = useSearchParams();
  const rep = sp.get("rep") || "";
  const backTo = rep ? `/performance/${divisionKey}/rep/${encodeURIComponent(rep)}${sp.get("from") === "clients" ? "?clients=1" : ""}` : `/performance/${divisionKey}`;
  const back = <Link to={backTo} className={BACK_CLASS}><ArrowLeft className="size-4" />{rep ? `Back to ${rep}` : "Back to the division"}</Link>;
  if (live.isLoading) return <Loader />;
  if (live.isError || !live.data) {
    const status = (live.error as any)?.response?.status;
    const msg = (live.error as any)?.response?.data?.message as string | undefined;
    return (
      <div className="space-y-2 py-10 text-center">
        {status === 403 ? <ShieldAlert className="mx-auto size-8 text-muted-foreground" aria-hidden="true" /> : null}
        <p className="text-lg font-semibold">{status === 403 ? "This client is private" : status === 404 ? "We could not find that client" : "The client could not be loaded"}</p>
        <p className="mx-auto max-w-md text-sm text-muted-foreground">{msg || "Try again in a moment."}</p>
        <Link to={backTo} className="text-sm underline">Go back</Link>
      </div>
    );
  }
  return <Body c={live.data} back={back} divisionKey={divisionKey} />;
}

function Body({ c, back, divisionKey }: { c: ClientData; back: React.ReactNode; divisionKey: string }) {
  const s = c.summary;
  const hasBase = c.customerBase.length > 0;
  const hasCustomers = hasBase || (c.ninjaClients?.clients.length ?? 0) > 0;
  const [opps, setOpps] = useState<Date | null>(null);
  const v = c.voice;
  const totalSpend = c.spendByKind.reduce((t, k) => t + k.monthly, 0);
  // The Support card: tickets of the last 30 days (the same request the Support section uses, so Aluxium is asked once).
  const sup = useClientSupport(divisionKey, c.account).data;
  const supRange = rangeOf("30d", { from: "", to: "" });
  const supCount = sup?.available ? sup.tickets.filter((t) => t.created >= supRange.from && t.created <= supRange.to).length : null;
  return (
    <div className="space-y-4">
      <div>{back}<h1 className="text-2xl font-bold" style={TITLE_STYLE}>{c.company}</h1><p className={DESC_CLASS}>Client · {c.account} · {c.divisionName}</p></div>
      <DivisionShell badge="Client" demo={!!c.demo} live={c.live} updated={ago(c.updatedAt)} nav={NAV} accent={DIVISION_COLOR[divisionKey.replace(/-/g, "_")]} canExport>
        <div className="sec" id="c-top">
          <div className="cc-h" style={{ borderRadius: 12, border: "1px solid rgba(var(--w),.14)", flexWrap: "wrap" }}>
            <div style={{ flex: 1, minWidth: 220 }}>
              <div className="cc-n" style={{ fontSize: "1.25rem" }}>{c.company} <small style={{ opacity: 0.7 }}>· {c.account}</small></div>
              <div className="cc-u">{c.trading_as ? `t/a ${c.trading_as} · ` : ""}CRM {c.crm || "not set"}{c.since ? ` · client since ${monthName(c.since)}` : ""}</div>
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <Badge tone={c.kind === "reseller" ? "a" : "g"}>{c.label}</Badge>
              {c.partner?.account ? <span className="muted">under the business partner <b>{c.partner.name}</b> ({c.partner.account})</span> : null}
              {c.stop_supply ? <Badge tone="r">Supply stopped</Badge> : null}
            </div>
          </div>
        </div>
        <div className="kpis up tiles" style={{ marginTop: 14 }}>
          <Shortcut target="c-sofs" value={s.active_sofs} label="Active SOFs" sub={s.next_expiry ? `Next expiry ${monthName(s.next_expiry)}` : "No fixed terms"} tone={s.expiring_3 > 0 ? "bad" : undefined} />
          <Shortcut target="c-base" value={hasCustomers ? s.customers : "–"} label="Customers" sub={hasCustomers ? (hasBase ? "customers under this account" : "clients in Ninja") : "direct customer"} />
          <Shortcut target="c-services" value={s.services} label="Services and products" sub={`${rand(s.monthly_billed)} per month`} />
          <Shortcut target="c-voice" value={v?.previous ? rand(v.previous.calls, true) : "–"} label="Voice" sub={v?.previous ? `${monthName(v.previous.month)} usage, ex DIDs and VAT` : "no voice billed"} />
          <Shortcut target="c-support" value={supCount ?? "–"} label="Support" sub={supCount == null ? "tickets not connected" : "tickets, last 30 days"} />
        </div>

        <div className="sec" id="c-graphs">
          <div className="hd">At a glance</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 16, alignItems: "start" }}>
            <div className="card up">
              <div className="ttl">When SOFs expire <small>number of SOFs</small></div>
              <Bars labels={c.expiry.map((e) => e.label.replace(" months", "m").replace("Month to month", "M2M"))} unit="" h={170} fs={11} series={[{ n: "SOFs", c: "#47CD9B", v: c.expiry.map((e) => e.count) }]} />
              <div className="muted" style={{ fontSize: "var(--fs-sm)" }}>M2M = month to month, no term to chase.</div>
            </div>
            <div className="card up">
              <div className="ttl">Monthly billing by service type <small>{rand(totalSpend)}</small></div>
              {totalSpend > 0 ? (() => { const parts = c.spendByKind.filter((k) => k.monthly > 0).map((k) => ({ n: `${k.kind} · ${rand(k.monthly)}`, c: KIND_COLOR[k.kind] ?? "#A58CFF", v: k.monthly })); return <><Pie max={150} parts={parts} /><Legend items={parts.map((p) => ({ n: p.n, c: p.c }))} /></>; })() : <Note>No billed services yet.</Note>}
            </div>
            <div className="card up">
              <div className="ttl">SOFs signed by year <small>still active</small></div>
              {c.signedByYear.length ? <><Bars labels={c.signedByYear.map((y) => y.year)} unit="" h={170} fs={11} series={[{ n: "SOFs", c: "#5B85FF", v: c.signedByYear.map((y) => y.count) }]} /></> : <Note>No SOFs.</Note>}
            </div>
          </div>
        </div>

        <div className="sec alt" id="c-sofs">
          <div className="hd">Active SOFs</div>
          <Dl title="Soonest expiry first" count={shown(c.sofs.length, c.sofs.length)}>
            <Tbl
              name={`Active SOFs ${c.account}`}
              head={["Aluxium order", "SOF", "Product", "Signed", "Term", "Remaining", "Ends", "MRC"]}
              rows={c.sofs.map((r) => [
                r.order_ref ? <RefLink key="o" url={r.url}>{r.order_ref}</RefLink> : <span key="o" className="muted">–</span>, r.sof, r.product || "–", dateYear(r.signed_on),
                r.term > 1 ? `${r.term} months` : "Month to month",
                <Badge key="b" tone={expiryTone(r.months_left)}>{r.months_left === null ? "No term" : `${r.months_left} month${r.months_left === 1 ? "" : "s"} left`}</Badge>,
                r.expires ? monthName(r.expires) : "–", rand(r.mrc),
              ])}
              empty="No active SOFs on this account."
            />
          </Dl>
          <Note>These are the SOFs on {c.kind === "reseller" ? "the reseller's own account" : "this account"}. {c.kind === "reseller" ? "The end clients behind them show where the Aluxium order name carries one; the Customers section below lists customers recorded under this account in billing." : ""}</Note>
        </div>

        <div className="sec" id="c-base">
          <div className="hd">Customers</div>
          {hasBase ? (
            <Dl title={c.kind === "reseller" ? "Customers of this reseller / business partner" : "Customers"} count={shown(c.customerBase.length, c.customerBase.length)}>
              <Tbl
                name={`Customers ${c.account}`}
                head={["Account", "Customer", "Type", "Since", "Active SOFs", "Services", "Last billed", ""]}
                rows={c.customerBase.map((k) => [<b key="a">{k.account || "–"}</b>, k.company, k.type, monthName(k.created), k.active_sofs, k.services, shortDate(k.last_billed), k.stopped ? <Badge key="s" tone="r">Stopped</Badge> : ""])}
              />
            </Dl>
          ) : null}
          {c.ninjaClients ? <NinjaClientsTable c={c} nc={c.ninjaClients} /> : null}
          {!hasBase && !c.ninjaClients ? <Note>{c.kind === "reseller" ? "No customers are recorded under this account in billing. The end clients of its SOFs show in the Aluxium order names." : "This is a direct customer, so it has no customer base of its own."}</Note> : null}
        </div>

        <div className="sec alt" id="c-services">
          <div className="hd">Services and products</div>
          {c.productMix ? <ProductWheel c={c} mix={c.productMix} /> : null}
          <div className="ttl" style={{ margin: "4px 0 8px" }}>Services and Products - Summary</div>
          <ServiceSummaryTable c={c} ss={c.serviceSummary} />
          <RenewalView c={c} />
          <Dl title="Services billed on this account" count={shown(c.services.length, c.services.length)}>
            <Tbl
              name={`Services ${c.account}`}
              head={["Service", "Type", "Per month", "Qty", "Term", "Live since", "SOF", "Source", "Latest invoice", "Invoice date", "Invoiced (ex VAT)", "Last billed"]}
              rows={c.services.map((x) => [x.service, x.kind, rand(x.price * x.quantity), x.quantity, x.term > 1 ? `${x.term} m` : "–", dateYear(x.live_date), x.sof || "–", <Badge key="s" tone={x.sof ? "g" : "a"}>{x.sof ? "SOF" : "No SOF (Ninja or billing)"}</Badge>, x.invoice || "–", x.invoice ? dateYear(x.invoice_date) : "–", x.invoice_excl == null ? "–" : rand(x.invoice_excl, true), shortDate(x.last_billed)])}
              empty="No services billed on this account."
            />
          </Dl>
          <Dl title="Products and services in use (active SOFs)" count={shown(c.productsInUse.length, c.productsInUse.length)}>
            <Tbl
              name={`Products in use ${c.account}`}
              head={["SOF", "Product or service", "Type", "Qty", "Price (ex VAT)", "Term", "Months left", "Recurring", "SOF signed", "Client"]}
              rows={c.productsInUse.map((p) => [p.sof, p.description || p.code || "–", p.type, p.qty, rand(p.price, true), p.term > 1 ? `${p.term} m` : "–", p.months_left == null || p.term <= 1 ? "–" : p.months_left, <Badge key="r" tone={p.recurring ? "g" : "n"}>{p.recurring ? "Monthly" : "Once-off"}</Badge>, dateYear(p.signed_on), p.client || "–"])}
              empty="No product lines on active SOFs."
            />
          </Dl>
          <Note>Every product line on the account's signed, active SOFs, as the sales team sold them (hardware, installation and set-up lines too). "Services billed on this account" above is what billing actually charges each month. Client shows where the SOF names one of the clients in the customer base.</Note>
          <Dl title="Invoice lines, last 12 months" count={shown(c.invoiceLines.length, c.invoiceLines.length)}>
            <Tbl
              name={`Invoice lines ${c.account}`}
              head={["Invoice", "Date", "Line", "Type", "Qty", "Ex VAT", "Incl VAT", "Status"]}
              rows={c.invoiceLines.map((l) => [l.invoice, dateYear(l.date), l.description, <Badge key="k" tone={l.kind === "Voice" ? "g" : "n"}>{l.kind}</Badge>, l.quantity, rand(l.excl, true), rand(l.incl, true), l.status])}
              empty="No invoice lines in the last 12 months."
            />
          </Dl>
          <Note>Invoice lines come from billing for the last 12 months{c.invoiceLines.length >= 2000 ? " (this account has more than are shown: the newest 2,000 lines)" : ""}, so voice usage and fees that are not tied to a service can be seen. Type is worked out from the line text. For a business partner's clients we bill on their behalf; a reseller bills its own clients, so its end clients may have no invoices here.</Note>
          {c.ninjaOrders.length ? (
            <Dl title="Bought through Ninja" count={shown(c.ninjaOrders.length, c.ninjaOrders.length)}>
              <Tbl name={`Ninja orders ${c.account}`} head={["Reference", "Type", "Status", "Total", "Date"]} rows={c.ninjaOrders.map((o) => [o.reference, o.type, <Badge key="s" tone={o.status === "DRAFT" ? "n" : "g"}>{o.status}</Badge>, rand(o.total), shortDate(o.created)])} />
            </Dl>
          ) : null}
          <div className="hd" style={{ marginTop: 22 }} id="c-voice">Voice</div>
          {v ? (
            <>
              <Kpis tiles>
                <Kpi value={rand(v.yearSpend, true)} label="Voice usage, last 12 months" sub={`${v.yearMonths} invoiced month${v.yearMonths === 1 ? "" : "s"} · ex VAT`} />
                <Kpi value={v.previous ? rand(v.previous.calls, true) : "–"} label="Previous voice usage" sub={v.previous ? `${monthName(v.previous.month)} · ex VAT` : ""} />
                <Kpi value={rand(v.average, true)} label="Average per month" sub="voice usage and DIDs · ex VAT" />
                <Kpi value={v.previous ? rand(v.previous.dids, true) : "–"} label="DID usage, previous invoice" sub={v.previous ? `${monthName(v.previous.month)} · ex VAT` : ""} />
              </Kpis>
              <div className="card up" style={{ marginTop: 14 }}>
                <div className="ttl">Voice billed by month <small>in rand, excl VAT</small></div>
                <Bars labels={v.months.slice(-14).map((x) => monthName(x.month).replace(" 20", " "))} unit="" h={170} fs={11} series={[{ n: "Voice calls", c: "#A58CFF", v: v.months.slice(-14).map((x) => x.calls) }, { n: "DID usage", c: "#5B85FF", v: v.months.slice(-14).map((x) => x.dids) }]} />
              </div>
              <Dl title="Voice invoices" count={shown(v.invoices.length, v.invoices.length)}>
                <Tbl
                  name={`Voice invoices ${c.account}`}
                  head={["Invoice", "Date", "Billing reference", "Voice usage", "DID usage", "Total ex VAT", "Total incl VAT", "Status"]}
                  rows={v.invoices.map((x) => [x.invoice, dateYear(x.date), x.reference || "–", rand(x.calls, true), rand(x.dids, true), <b key="t">{rand(x.total, true)}</b>, rand(x.incl, true), x.status])}
                />
              </Dl>
              <Note>Voice is read from the voice lines on the account's invoices in billing: "Voice Calls" and "DID Usage" lines, billed on the Porta invoice. Amounts are excl VAT per line (the invoice total adds VAT). Months follow the invoice date. The invoices carry amounts only, so minutes are not shown.</Note>
            </>
          ) : <Note>No voice calls or DID usage lines were billed on this account in the last 24 months.</Note>}
          {c.openQuotes.length ? (
            <Dl title="Open quotes for this client" count={shown(c.openQuotes.length, c.openQuotes.length)} open>
              <Tbl name={`Open quotes ${c.account}`} head={["Aluxium order", "Quote", "CRM", "Issued", "Age (days)", "MRC", "NRC"]} rows={c.openQuotes.map((q) => [q.order_ref ? <RefLink key="o" url={q.url}>{q.order_ref}</RefLink> : <span key="o" className="muted">–</span>, q.reference, q.rep, shortDate(q.issued_on), q.age_days, rand(q.mrc), rand(q.nrc)])} />
            </Dl>
          ) : null}
        </div>

        <div className="sec alt" id="c-support">
          <div className="hd">Support</div>
          <ClientSupport divisionKey={divisionKey} account={c.account} />
        </div>

        <AiSection id="c-opps" options={[{ key: "opps", label: "Write AI Summary", hint: "Open opportunities, renewals and services to propose to this client", icon: <Sparkles size={17} />, onPick: () => setOpps(new Date()) }]}>
          {opps ? <GiaSummary when={opps} sections={clientOpportunities(c)} note="Built from this client's own records only, when asked. Suggestions to discuss, not a decision. GIA's own wording comes later." onHide={() => setOpps(null)} /> : <p className="muted">No AI assistance requested yet. Use Ask GIA above to see the Globe Intelligent Agent recommended opportunities for this client.</p>}
        </AiSection>

        <div className="sec" id="c-contact">
          <div className="hd">Contact and summary</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 16, alignItems: "start" }}>
            <div className="card up">
              <div className="ttl">Contact</div>
              {c.contact.people.length ? c.contact.people.map((p, i) => (
                <div key={i} style={{ marginBottom: 10 }}>
                  <b>{p.name}</b>{p.roles.length ? <span className="muted"> · {p.roles.join(", ")}</span> : null}
                  <div>{p.number || "–"}</div><div>{p.email ? <a href={`mailto:${p.email}`} style={{ textDecoration: "underline" }}>{p.email}</a> : "–"}</div>
                </div>
              )) : <div className="muted">No contact person on the account.</div>}
              <div className="muted" style={{ marginTop: 8 }}>Address</div>
              <div>{c.contact.address || "–"}</div>
              {c.contact.telephone || c.contact.email ? <div className="muted" style={{ marginTop: 8 }}>Account: {[c.contact.telephone, c.contact.mobile, c.contact.email].filter(Boolean).join(" · ")}</div> : null}
            </div>
            <div className="card up">
              <div className="ttl">Customer summary</div>
              <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7 }}>
                <li>{c.company} ({c.account}) is a {c.label.toLowerCase()}{c.partner?.account ? ` under ${c.partner.name}` : ""}, with {c.crm || "no CRM"} as the CRM{c.since ? `, client since ${monthName(c.since)}` : ""}.</li>
                <li>{s.active_sofs} active SOFs{s.expiring_3 ? `, ${s.expiring_3} ending within 3 months` : ""}{s.expiring_6 > s.expiring_3 ? ` and ${s.expiring_6 - s.expiring_3} more within 6` : ""}{s.next_expiry ? `. The next one ends in ${monthName(s.next_expiry)}.` : "."}</li>
                <li>{s.services} services billed, {rand(s.monthly_billed)} per month{s.last_billed ? `, last billed ${shortDate(s.last_billed)}` : ""}.</li>
                {hasCustomers ? <li>{s.customers} customers {hasBase ? "recorded under this account in billing" : "held in Ninja under this account"}.</li> : null}
                {s.ninja_orders ? <li>{s.ninja_orders} orders placed through Ninja.</li> : null}
              </ul>
            </div>
          </div>
        </div>
      </DivisionShell>
    </div>
  );
}
