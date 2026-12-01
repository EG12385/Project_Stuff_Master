import { useMemo, useState, type CSSProperties } from "react";
import type { PackSof } from "@/lib/performance-import";
import { PackDrawer } from "./pack-drawer";

// A sales rep's active SOFs (service order forms), laid out as in SLiM v1: Reference, Company, Type, Term left and the
// month the contract ends. Term left is red at 1 month or less, amber at 2 to 3 months and grey beyond that. The end month
// is worked out from the term and the date the data was refreshed. Searchable, and shown in pages (there can be thousands).
const PAGE = 200;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const TYPE: Record<string, CSSProperties> = {
  Reseller: { background: "rgba(245,196,81,.2)", color: "#F8D27A" },
  Direct: { background: "rgba(148,163,184,.22)", color: "#CBD5E1" },
  "Direct Customer": { background: "rgba(148,163,184,.22)", color: "#CBD5E1" },
  VSP: { background: "rgba(216,180,138,.3)", color: "#E8C99B" },
  Wholesale: { background: "rgba(165,140,255,.2)", color: "#C4B5FF" },
};

const termInfo = (term: string, asOf: Date) => {
  if (!/^\d+$/.test(term)) return { text: "—", color: "rgba(255,255,255,.35)", exp: "—" };
  const n = +term;
  const d = new Date(asOf.getFullYear(), asOf.getMonth() + n, 1);
  return {
    text: `${n} ${n === 1 ? "mth" : "mths"}`,
    color: n <= 1 ? "#FF8A8A" : n <= 3 ? "#F8D27A" : "rgba(255,255,255,.5)",
    exp: `${MONTHS[d.getMonth()]} ${d.getFullYear()}`,
  };
};

export function PackSofPanel({ sofs, title, total, asOf, source, accent, onClose }: {
  sofs: PackSof[]; title: string; total: number; asOf: string; source: string; accent: CSSProperties; onClose: () => void;
}) {
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const base = useMemo(() => { const d = new Date(asOf); return isNaN(d.getTime()) ? new Date() : d; }, [asOf]);
  const filtered = useMemo(() => {
    const n = q.trim().toLowerCase();
    return n ? sofs.filter((s) => s.ref.includes(n) || s.company.toLowerCase().includes(n)) : sofs;
  }, [sofs, q]);
  const rows = filtered.slice(0, limit);

  return (
    <PackDrawer
      variant="sofs" title={title} accent={accent} onClose={onClose}
      subtitle={`${sofs.length.toLocaleString()} active SOFs${total > sofs.length ? ` (of ${total.toLocaleString()} total)` : ""}`}
    >
      <div style={{ padding: "8px 20px 0", fontSize: ".66rem", color: "rgba(255,255,255,.38)" }}>{source}</div>
      <div style={{ padding: "10px 20px 0" }}>
        <input className="pk-search" type="search" placeholder="Search by SOF number or company" aria-label="Search SOFs" value={q} onChange={(e) => { setQ(e.target.value); setLimit(PAGE); }} />
      </div>
      <div className="pk-list">
        {rows.length === 0 ? <div className="pk-empty">{sofs.length === 0 ? "No active SOFs for this sales rep." : "No SOFs match."}</div> : (
          <>
            <div className="pk-sof-grid pk-sof-head"><span>Reference</span><span>Company</span><span>Type</span><span>Term left</span><span>Exp. month</span></div>
            {rows.map((s) => {
              const t = termInfo(s.term, base);
              return (
                <div key={s.ref} className="pk-sof-grid pk-sof-line">
                  <span className="pk-sof-ref">{s.ref}</span>
                  <span className="pk-sof-client" title={s.company}>{s.company}</span>
                  <span><span className="pk-pill" style={{ ...(TYPE[s.type] ?? TYPE.Reseller), minWidth: 78 }}>{s.type || "—"}</span></span>
                  <span style={{ color: t.color, fontWeight: 600, fontSize: ".75rem" }}>{t.text}</span>
                  <span style={{ color: "rgba(255,255,255,.42)", fontSize: ".72rem" }}>{t.exp}</span>
                </div>
              );
            })}
            {filtered.length > rows.length && <button type="button" className="pk-more" onClick={() => setLimit((n) => n + PAGE)}>Show more ({(filtered.length - rows.length).toLocaleString()} left)</button>}
          </>
        )}
      </div>
    </PackDrawer>
  );
}
