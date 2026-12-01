import { useMemo, useState, type CSSProperties } from "react";
import type { PackSof } from "@/lib/performance-import";
import { PackDrawer } from "./pack-drawer";

// The active SOFs (service order forms) from the monthly pack. For one sales rep, the list is narrowed to that rep's
// clients by name, as in v1. Searchable, and shown in pages because there can be thousands.
const PAGE = 200;
const strip = (s: string) => s.toLowerCase().replace(/^[a-z0-9]+\s*-\s*/, "");
const TYPE: Record<string, CSSProperties> = {
  Reseller: { background: "rgba(14,165,233,.22)", color: "#7dd3fc" }, Direct: { background: "rgba(16,185,129,.18)", color: "#6ee7b7" },
  "Direct Customer": { background: "rgba(16,185,129,.18)", color: "#6ee7b7" }, VSP: { background: "rgba(245,158,11,.18)", color: "#fbbf24" }, Wholesale: { background: "rgba(99,102,241,.18)", color: "#a5b4fc" },
};

export function PackSofPanel({ sofs, rep, repClientNames, accent, onClose }: { sofs: PackSof[]; rep?: string; repClientNames?: string[]; accent: CSSProperties; onClose: () => void }) {
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const scoped = useMemo(() => {
    if (!rep) return sofs;
    const names = new Set<string>();
    (repClientNames ?? []).forEach((n) => { names.add(n.trim().toLowerCase()); names.add(strip(n.trim())); });
    return sofs.filter((s) => { const co = s.company.trim().toLowerCase(); return names.has(co) || names.has(strip(co)); });
  }, [sofs, rep, repClientNames]);
  const filtered = useMemo(() => {
    const n = q.trim().toLowerCase();
    return n ? scoped.filter((s) => s.ref.includes(n) || s.company.toLowerCase().includes(n)) : scoped;
  }, [scoped, q]);
  const rows = filtered.slice(0, limit);

  return (
    <PackDrawer
      variant="sofs" title={rep ? `${rep}: SOF list` : "Active SOF list"} accent={accent} onClose={onClose}
      subtitle={`${scoped.length.toLocaleString()} active SOFs${rep && sofs.length !== scoped.length ? ` (of ${sofs.length.toLocaleString()} in the division)` : ""}`}
    >
      <div style={{ padding: "12px 20px 0" }}>
        <input className="pk-search" type="search" placeholder="Search by SOF number or company" aria-label="Search SOFs" value={q} onChange={(e) => { setQ(e.target.value); setLimit(PAGE); }} />
      </div>
      <div className="pk-list">
        {rows.length === 0 ? <div className="pk-empty">{sofs.length === 0 ? "This pack has no SOF data." : "No SOFs match."}</div> : (
          <>
            {rows.map((s) => (
              <div key={s.ref} className="pk-sof-row">
                <span className="pk-sof-ref">{s.ref}</span>
                <span className="pk-sof-client" title={s.company}>{s.company}</span>
                {s.type && <span className="pk-pill" style={TYPE[s.type] ?? TYPE.Reseller}>{s.type}</span>}
                <span className="pk-sof-date">{s.date}{/^\d+$/.test(s.term) ? ` · ${s.term} mth left` : ""}</span>
              </div>
            ))}
            {filtered.length > rows.length && <button type="button" className="pk-more" onClick={() => setLimit((n) => n + PAGE)}>Show more ({(filtered.length - rows.length).toLocaleString()} left)</button>}
          </>
        )}
      </div>
    </PackDrawer>
  );
}
