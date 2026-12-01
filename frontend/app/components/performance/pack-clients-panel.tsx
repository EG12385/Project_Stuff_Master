import { useMemo, useState, type CSSProperties } from "react";
import { Link } from "react-router";
import { UserPlus } from "lucide-react";
import type { ClientRow, RepSummary } from "@/hooks/use-performance";
import { PackDrawer } from "./pack-drawer";
import { SERVICES, isActive, isNew, isStopped, isVetting, vettingLabel } from "./client-rows";

// One sales rep's clients, as v1's "View Clients" panel: Active and Inactive (stopped) clients from billing, with the
// six service ticks. v2 adds the customers on their way in: Vetting and New (onboarded, not yet live) tabs, and the
// Onboard a customer button.
const PAGE = 150;
const SHORT = ["Conn.", "Voice", "Cloud", "Soft.", "HW", "SLA"]; // column headings, as in v1
const TYPE_STYLE: Record<string, CSSProperties> = {
  Reseller: { background: "rgba(14,165,233,.22)", color: "#7dd3fc" },
  Direct: { background: "rgba(16,185,129,.18)", color: "#6ee7b7" },
  VSP: { background: "rgba(245,158,11,.18)", color: "#fbbf24" },
  Wholesale: { background: "rgba(99,102,241,.18)", color: "#a5b4fc" },
  Individual: { background: "rgba(16,185,129,.18)", color: "#6ee7b7" },
  Business: { background: "rgba(14,165,233,.22)", color: "#7dd3fc" },
};
const STAGE_TEXT: Record<string, string> = { not_submitted: "Not submitted", pending: "Pending", in_progress: "In progress", awaiting_info: "Awaiting info", complete: "Complete" };

const TABS = [
  { key: "active", label: "Active", test: isActive },
  { key: "inactive", label: "Inactive", test: isStopped },
  { key: "vetting", label: "Vetting", test: isVetting },
  { key: "new", label: "New", test: isNew },
];

function statusPill(c: ClientRow): { text: string; style: CSSProperties } {
  const green = { background: "rgba(16,185,129,.18)", color: "#34d399" };
  const red = { background: "rgba(239,68,68,.15)", color: "rgba(248,113,113,.95)" };
  const amber = { background: "rgba(245,158,11,.18)", color: "#fbbf24" };
  if (c.kind === "vetting") return c.outcome === "approved" ? { text: "Approved", style: green } : c.outcome === "declined" ? { text: "Declined", style: red } : { text: STAGE_TEXT[c.stage], style: amber };
  if (c.kind === "billing") return c.status === "Active" ? { text: "Active", style: green } : { text: c.stoppedDate ? `Stopped ${c.stoppedDate.slice(0, 7)}` : "Stopped", style: red };
  return c.status === "Active" ? { text: "Active", style: green } : c.status === "New" ? { text: "New", style: amber } : { text: c.status, style: red };
}

export function PackClientsPanel({ rep, accent, isOfficer, onboardUrl, onClose }: {
  rep: RepSummary; accent: CSSProperties; isOfficer: boolean; onboardUrl?: string; onClose: () => void;
}) {
  const [tab, setTab] = useState("active");
  const [limit, setLimit] = useState(PAGE);
  const [q, setQ] = useState("");
  const counts = useMemo(() => Object.fromEntries(TABS.map((t) => [t.key, rep.clients.filter(t.test).length])), [rep]);
  const def = TABS.find((t) => t.key === tab) ?? TABS[0];
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rep.clients.filter(def.test).filter((c) => !needle || c.name.toLowerCase().includes(needle) || (c.kind === "billing" && c.partner.toLowerCase().includes(needle)));
  }, [rep, def, q]);
  const rows = filtered.slice(0, limit);

  return (
    <PackDrawer
      variant="clients" title={rep.name} accent={accent} onClose={onClose}
      subtitle={`${counts.active} active · ${counts.inactive} inactive${counts.vetting ? ` · ${counts.vetting} in vetting` : ""}`}
      headerExtra={onboardUrl && (
        <Link to={onboardUrl} className="pk-btn import" style={{ background: "var(--div-dark)", textDecoration: "none" }}><UserPlus size={14} aria-hidden="true" />Onboard a customer</Link>
      )}
    >
      <div className="pk-tabs" role="tablist" aria-label="Filter clients">
        {TABS.map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} className={`pk-tab${tab === t.key ? " on" : ""}`} onClick={() => { setTab(t.key); setLimit(PAGE); }}>
            {t.label} ({counts[t.key]})
          </button>
        ))}
      </div>
      <div style={{ padding: "12px 20px 0" }}>
        <input className="pk-search" type="search" placeholder="Search by client or partner" aria-label="Search clients" value={q} onChange={(e) => { setQ(e.target.value); setLimit(PAGE); }} />
      </div>
      <div className="pk-list">
        {filtered.length === 0 ? <div className="pk-empty">No {def.label.toLowerCase()} clients{q ? " match your search" : ""}.</div> : (
          <>
            <div className="pk-grid-row pk-grid-head">
              <span>Status</span><span>Type</span><span className="pk-partner">Partner</span><span>Client name</span>
              {SERVICES.map((s, i) => <span key={s} className="pk-svc" title={s}>{SHORT[i]}</span>)}
            </div>
            {rows.map((c) => {
              const st = statusPill(c);
              return (
                <div key={`${c.kind}${c.id}`} className="pk-grid-row item">
                  <span className="pk-pill" style={st.style}>{st.text}</span>
                  <span className="pk-pill" style={TYPE_STYLE[c.type] ?? TYPE_STYLE.Direct}>{c.type}</span>
                  <span className="pk-partner pk-ellip" style={{ fontSize: ".74rem" }} title={c.kind === "billing" ? c.partner : ""}>{c.kind === "billing" && c.partner ? c.partner : "—"}</span>
                  <span style={{ fontSize: ".78rem", display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                    {c.name}
                    {c.kind === "vetting" && c.outcome !== "approved" && <Link to={`/vetting/${c.id}`} style={{ color: "var(--div)", fontSize: ".7rem", fontWeight: 700 }}>{vettingLabel(c, isOfficer)}</Link>}
                    {c.kind === "vetting" && c.outcome === "approved" && <span style={{ color: "rgba(255,255,255,.45)", fontSize: ".7rem" }}>Ready to onboard</span>}
                  </span>
                  {SERVICES.map((s) => {
                    const on = c.kind === "billing" ? c.services.includes(s) : null;
                    return (
                      <span key={s} className="pk-svc">
                        {on === null ? <span className="pk-chk uk" title={`${s}: no data`}>·</span> : on ? <span className="pk-chk ok" title={`${s}: active`}>✓</span> : <span className="pk-chk no" title={`${s}: not found`}>✗</span>}
                      </span>
                    );
                  })}
                </div>
              );
            })}
            {filtered.length > rows.length && <button type="button" className="pk-more" onClick={() => setLimit((n) => n + PAGE)}>Show more ({filtered.length - rows.length} left)</button>}
          </>
        )}
      </div>
    </PackDrawer>
  );
}
