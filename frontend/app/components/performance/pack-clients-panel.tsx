import { useMemo, useState, type CSSProperties } from "react";
import { Link } from "react-router";
import { UserPlus } from "lucide-react";
import { toast } from "sonner";
import type { ClientRow, RepSummary } from "@/hooks/use-performance";
import { PackDrawer } from "./pack-drawer";
import { SERVICES, isActive, isNew, isStopped, isVetting, vettingLabel } from "./client-rows";

// One sales rep's customer list. The top shows the rep's name and the active / inactive count; the tabs below are
// Active, New, Vetting and Inactive. Each customer shows the services they have (from billing), and View will open the
// customer's details (coming soon). Onboard a customer sits in the header.
const PAGE = 150;
const SHORT = ["Conn.", "Voice", "Cloud", "Soft.", "HW", "SLA"]; // column headings, as in v1
const TYPE_STYLE: Record<string, CSSProperties> = {
  Reseller: { background: "rgba(108,195,240,.22)", color: "#9BD8F5" },
  Direct: { background: "rgba(71,205,155,.18)", color: "#6EDDB5" },
  VSP: { background: "rgba(245,196,81,.18)", color: "#F8D27A" },
  Wholesale: { background: "rgba(165,140,255,.18)", color: "#C4B5FF" },
  Individual: { background: "rgba(71,205,155,.18)", color: "#6EDDB5" },
  Business: { background: "rgba(108,195,240,.22)", color: "#9BD8F5" },
};
const STAGE_TEXT: Record<string, string> = { not_submitted: "Not submitted", pending: "Pending", in_progress: "In progress", awaiting_info: "Awaiting info", complete: "Complete" };

const TABS = [
  { key: "active", label: "Active", test: isActive },
  { key: "new", label: "New", test: isNew },
  { key: "vetting", label: "Vetting", test: isVetting },
  { key: "inactive", label: "Inactive", test: isStopped },
];

function statusPill(c: ClientRow): { text: string; style: CSSProperties } {
  const green = { background: "rgba(71,205,155,.18)", color: "#6EDDB5" };
  const red = { background: "rgba(255,92,92,.16)", color: "#FF8A8A" };
  const amber = { background: "rgba(245,196,81,.18)", color: "#F8D27A" };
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
      subtitle={`${counts.active} active · ${counts.inactive} inactive`}
      headerExtra={onboardUrl && (
        <Link to={onboardUrl} className="pk-btn import" style={{ background: "var(--div-dark)", textDecoration: "none" }}><UserPlus size={14} aria-hidden="true" />Onboard a customer</Link>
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
            <div className="pk-grid-row pk-grid-head">
              <span>Status</span><span>Type</span><span className="pk-partner">Partner</span><span>Customer</span>
              {SERVICES.map((s, i) => <span key={s} className="pk-svc" title={s}>{SHORT[i]}</span>)}
              <span />
            </div>
            {rows.map((c) => {
              const st = statusPill(c);
              return (
                <div key={`${c.kind}${c.id}`} className="pk-grid-row item">
                  <span className="pk-pill" style={st.style}>{st.text}</span>
                  <span className="pk-pill" style={TYPE_STYLE[c.type] ?? TYPE_STYLE.Direct}>{c.type}</span>
                  <span className="pk-partner pk-ellip" style={{ fontSize: ".74rem" }} title={c.kind === "billing" ? c.partner : ""}>{c.kind === "billing" && c.partner ? c.partner : "—"}</span>
                  <span style={{ fontSize: ".78rem" }}>{c.name}</span>
                  {SERVICES.map((s) => {
                    const on = c.kind === "billing" ? c.services.includes(s) : null;
                    return (
                      <span key={s} className="pk-svc">
                        {on === null ? <span className="pk-chk uk" title={`${s}: no data`}>·</span> : on ? <span className="pk-chk ok" title={`${s}: active`}>✓</span> : <span className="pk-chk no" title={`${s}: not found`}>✗</span>}
                      </span>
                    );
                  })}
                  <span style={{ textAlign: "right" }}>
                    {c.kind === "vetting"
                      ? (c.outcome === "approved"
                        ? <span style={{ color: "rgba(255,255,255,.45)", fontSize: ".66rem" }}>Ready to onboard</span>
                        : <Link to={`/vetting/${c.id}`} className="rp-btn" style={{ padding: "3px 10px" }}>{vettingLabel(c, isOfficer)}</Link>)
                      : <button type="button" className="rp-btn" style={{ padding: "3px 10px" }} onClick={() => toast.info("Customer details: coming soon")}>View</button>}
                  </span>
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
