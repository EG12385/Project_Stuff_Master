import { Fragment, useMemo, useState, type CSSProperties } from "react";
import { Link, useNavigate } from "react-router";
import { UserPlus } from "lucide-react";
import { toast } from "sonner";
import { accountOf } from "@/lib/client-account";
import { lookupClient } from "@/hooks/use-commercial";
import type { ClientRow, RepSummary } from "@/hooks/use-performance";
import { PackDrawer } from "./pack-drawer";
import { RowPanel, type RowMode } from "./vetting-row-actions";
import { SERVICES, isActive, isNew, isStopped, isVetting, vettingLabel } from "./client-rows";

// One sales rep's customer list. The top shows the rep's name and the active / inactive count; the tabs below are
// Active, New, Vetting and Inactive. Each customer shows the services they have (from billing), and View will open the
// customer's details (coming soon). New client sits in the header and starts a draft in Vetting, not in Onboarding.
const PAGE = 150;
// The rep sees one status once a client is submitted: vetting in progress, until the vetting team decides.
const STAGE_TEXT: Record<string, string> = { not_submitted: "Draft", pending: "Vetting in progress", in_progress: "Vetting in progress", director: "Awaiting director approval", awaiting_info: "Needs information", complete: "Complete" };

const TABS = [
  { key: "active", label: "Active", test: isActive },
  { key: "new", label: "New", test: isNew },
  { key: "vetting", label: "Vetting", test: isVetting },
  { key: "inactive", label: "Inactive", test: isStopped },
];

function statusPill(c: ClientRow): { text: string; cls: string } {
  if (c.kind === "vetting") return c.outcome === "approved" ? { text: "Approved", cls: "st-good" } : c.outcome === "declined" ? { text: "Declined", cls: "st-bad" } : { text: STAGE_TEXT[c.stage], cls: "st-warn" };
  if (c.kind === "billing") return c.status === "Active" ? { text: "Active", cls: "st-good" } : { text: c.stoppedDate ? `Stopped ${c.stoppedDate.slice(0, 7)}` : "Stopped", cls: "st-bad" };
  return c.status === "Active" ? { text: "Active", cls: "st-good" } : c.status === "New" ? { text: "New", cls: "st-warn" } : { text: c.status, cls: "st-bad" };
}

export function PackClientsPanel({ rep, divisionKey, accent, isOfficer, onboardUrl, onClose }: {
  rep: RepSummary; divisionKey: string; accent: CSSProperties; isOfficer: boolean; onboardUrl?: string; onClose: () => void;
}) {
  const nav = useNavigate();
  // A client from billing carries its account number in the name. Others (an onboarding record) are looked up by name in billing.
  const openClient = async (name: string, account: string) => {
    const go = (a: string) => nav(`/performance/${divisionKey}/client/${encodeURIComponent(a)}?rep=${encodeURIComponent(rep.name)}&from=clients`);
    if (account) return go(account);
    try {
      const found = (await lookupClient(divisionKey, name)).matches;
      if (found.length === 1) return go(found[0].account);
      if (found.length > 1) { const mine = found.filter((f) => (f.crm || "").toLowerCase().includes(rep.name.toLowerCase())); if (mine.length === 1) return go(mine[0].account); toast.info(`${found.length} billing accounts match "${name}": ${found.slice(0, 4).map((f) => f.account).join(", ")}. Open one from the list of clients with an account number.`); return; }
    } catch { /* falls through to the message below */ }
    toast.info("This client is not in billing yet (no account number), so there is no client page to show.");
  };
  const [tab, setTab] = useState("active");
  const [act, setAct] = useState<{ id: string; mode: RowMode } | null>(null); // the Cancel / Transfer panel open under a vetting row
  const [limit, setLimit] = useState(PAGE);
  const [q, setQ] = useState("");
  const counts = useMemo(() => Object.fromEntries(TABS.map((t) => [t.key, rep.clients.filter(t.test).length])), [rep]);
  const def = TABS.find((t) => t.key === tab) ?? TABS[0];
  const vetTab = tab === "vetting";
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rep.clients.filter(def.test).filter((c) => !needle || c.name.toLowerCase().includes(needle) || (c.kind === "billing" && c.partner.toLowerCase().includes(needle)));
  }, [rep, def, q]);
  const rows = filtered.slice(0, limit);

  return (
    <PackDrawer
      variant="clients" title={rep.name} accent={accent} onClose={onClose}
      subtitle={`${counts.active} active · ${counts.inactive} inactive`}
      headerExtra={onboardUrl && (
        <Link to={onboardUrl} className="pk-btn grn"><UserPlus size={14} aria-hidden="true" />New client</Link>
      )}
    >
      <div className="pk-tabs" role="tablist" aria-label="Filter customers">
        {TABS.map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} className={`pk-tab${tab === t.key ? " on" : ""}`} onClick={() => { setTab(t.key); setLimit(PAGE); }}>
            {t.label} ({counts[t.key]})
          </button>
        ))}
      </div>
      <div style={{ padding: "12px 20px 0" }}>
        <input className="pk-search" type="search" placeholder="Search by customer or partner" aria-label="Search customers" value={q} onChange={(e) => { setQ(e.target.value); setLimit(PAGE); }} />
      </div>
      <div className="pk-list">
        {filtered.length === 0 ? <div className="pk-empty">No {def.label.toLowerCase()} customers{q ? " match your search" : ""}.</div> : (
          <>
            {/* Active, New and Inactive are already tabs, so there is no Status column. The Vetting tab shows where each
                customer is in vetting instead, and has no service columns (they have no services yet). */}
            <div className={`pk-grid-row pk-grid-head${vetTab ? " vt" : ""}`}>
              {vetTab && <span>Status</span>}
              <span>Type</span>
              {!vetTab && <span className="pk-partner">Partner</span>}
              <span>Customer</span>
              {!vetTab && SERVICES.map((s) => <span key={s} className="pk-svc">{s}</span>)}
              <span />
            </div>
            {rows.map((c) => {
              const st = statusPill(c);
              return (
                <Fragment key={`${c.kind}${c.id}`}>
                <div className={`pk-grid-row item${vetTab ? " vt" : ""}`}>
                  {vetTab && <span className={`pk-pill ${st.cls}`} style={{ justifySelf: "start" }}>{st.text}</span>}
                  <span className={`pk-pill t-${c.type.toLowerCase()}`}>{c.type}</span>
                  {!vetTab && <span className="pk-partner pk-ellip" style={{ fontSize: ".8125rem" }} title={c.kind === "billing" ? c.partner : ""}>{c.kind === "billing" && c.partner ? c.partner : "—"}</span>}
                  <span style={{ fontSize: ".9375rem" }}>{c.name}</span>
                  {!vetTab && SERVICES.map((s) => {
                    const on = c.kind === "billing" ? c.services.includes(s) : null;
                    return (
                      <span key={s} className="pk-svc">
                        {on === null ? <span className="pk-chk uk" title={`${s}: no data`}>·</span> : on ? <span className="pk-chk ok" title={`${s}: active`}>✓</span> : <span className="pk-chk no" title={`${s}: not found`}>✗</span>}
                      </span>
                    );
                  })}
                  <span style={{ textAlign: "right" }}>
                    {c.kind === "vetting"
                      ? (
                        <span className="pk-vt-actions">
                          {c.outcome === "approved"
                            ? (isOfficer
                              ? <Link to="/onboarding" className="rp-btn grn" style={{ padding: "3px 10px" }}>Add to Onboarding</Link>
                              : <span style={{ color: "rgba(var(--w),.65)", fontSize: ".8125rem", alignSelf: "center" }}>Approved</span>)
                            : <Link to={`/vetting/${c.id}`} className="rp-btn" style={{ padding: "3px 10px" }}>{vettingLabel(c, false)}</Link>}
                          {c.canTransfer && <button type="button" className="rp-btn" style={{ padding: "3px 10px" }} aria-expanded={act?.id === c.id && act.mode === "transfer"} onClick={() => setAct(act?.id === c.id && act.mode === "transfer" ? null : { id: c.id, mode: "transfer" })}>Transfer</button>}
                          {c.canCancel && <button type="button" className="rp-btn" style={{ padding: "3px 10px" }} aria-expanded={act?.id === c.id && act.mode === "cancel"} onClick={() => setAct(act?.id === c.id && act.mode === "cancel" ? null : { id: c.id, mode: "cancel" })}>Cancel</button>}
                        </span>
                      )
                      : <button type="button" className="rp-btn" style={{ padding: "3px 10px" }} onClick={() => openClient(c.name, c.kind === "billing" ? accountOf(c.name) : "")}>View</button>}
                  </span>
                </div>
                {c.kind === "vetting" && act?.id === c.id && <RowPanel id={c.id} name={c.name} mode={act.mode} divisionKey={divisionKey} repName={rep.name} onClose={() => setAct(null)} />}
                </Fragment>
              );
            })}
            {filtered.length > rows.length && <button type="button" className="pk-more" onClick={() => setLimit((n) => n + PAGE)}>Show more ({filtered.length - rows.length} left)</button>}
          </>
        )}
      </div>
    </PackDrawer>
  );
}
