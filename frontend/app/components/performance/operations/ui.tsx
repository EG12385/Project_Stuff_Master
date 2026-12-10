import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ALL_UNITS, UNITS, colorFor, initials, type UnitFilter, type UnitKey } from "@/lib/operations";
import { exportTable } from "@/lib/export-workbook";

// Small building blocks shared by the Operations sections (and reusable by other divisions' pages).

export const Kpi = ({ value, label, sub, tone }: { value: ReactNode; label: string; sub?: ReactNode; tone?: "good" | "bad" }) => (
  <div className={`kpi ${tone ?? ""}`}><b>{value}</b><span>{label}</span>{sub ? <em>{sub}</em> : null}</div>
);

// `tiles`: separate bordered boxes, five in a row, instead of one joined strip.
export const Kpis = ({ children, tiles = false }: { children: ReactNode; tiles?: boolean }) => <div className={`kpis up${tiles ? " tiles" : ""}`}>{children}</div>;

export const Note = ({ children }: { children: ReactNode }) => <div className="note">{children}</div>;

export const UnitChip = ({ unit }: { unit: string }) => {
  const u = UNITS[unit as UnitKey];
  return u ? <span className="bdg n" style={{ borderLeft: `4px solid ${u.color}` }}>{u.name}</span> : <span className="bdg n">–</span>;
};

export const Person = ({ name, color }: { name: string; color?: string }) => (
  <div className="who2"><span className="ini" style={{ background: color ?? colorFor(name) }}>{initials(name)}</span>{name}</div>
);

// An order or ticket reference that opens the Aluxium record in a NEW tab (SLiM stays open). Plain text when there is no link.
export function RefLink({ url, children }: { url?: string; children: React.ReactNode }) {
  if (!url) return <b>{children}</b>;
  return <a href={url} target="_blank" rel="noopener noreferrer" title="Open in Aluxium (new tab)" style={{ fontWeight: 700, color: "var(--pk-ink)", textDecoration: "underline dotted" }}>{children} ↗</a>;
}

export const Badge = ({ tone, children }: { tone: "g" | "a" | "r" | "n"; children: ReactNode }) => <span className={`bdg ${tone}`}>{children}</span>;

// `onRow` (with `active`, the chosen row) makes the rows clickable, for a table that switches something else on the page.
// A table with this many rows or more (outside an expandable list, which has its own button on its title bar) gets an "Export workbook" button above it.
export const EXPORT_MIN_ROWS = 1;
export const InDlCtx = createContext(false);
export function Tbl({ head, rows, foot, empty = "Nothing here. 🎉", onRow, active, name }: { head: ReactNode[]; rows: ReactNode[][]; foot?: ReactNode[]; empty?: string; onRow?: (index: number) => void; active?: number; name?: string }) {
  const inDl = useContext(InDlCtx);
  const table = (
    <div className="card scroll">
      <table>
        <thead><tr>{head.map((h, i) => <th key={i}>{h}</th>)}</tr></thead>
        <tbody>
          {rows.length ? rows.map((r, i) => <tr key={i} className={onRow ? `pick${active === i ? " sel" : ""}` : undefined} onClick={onRow ? () => onRow(i) : undefined} aria-selected={onRow ? active === i : undefined}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>) : <tr><td colSpan={head.length} style={{ textAlign: "center", padding: 22 }}>{empty}</td></tr>}
        </tbody>
        {foot ? <tfoot><tr>{foot.map((c, i) => <td key={i}>{c}</td>)}</tr></tfoot> : null}
      </table>
    </div>
  );
  if (inDl || rows.length < EXPORT_MIN_ROWS) return table;
  return <div data-xl><div className="xrow"><ExportBtn name={name ?? String(head[0] ?? "List")} /></div>{table}</div>;
}

// Whether this person may export sections to a workbook (managers and admins), and the billing period for the file name.
export const ExportCtx = createContext<{ can: boolean; period: string; label?: string }>({ can: false, period: "", label: "Operations" });

// "Export workbook": exports the table inside the nearest box marked data-xl. Only shown to people who may export.
export function ExportBtn({ name }: { name: string }) {
  const { can, period, label = "Operations" } = useContext(ExportCtx);
  const [busy, setBusy] = useState(false);
  if (!can) return null;
  const run = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault(); e.stopPropagation(); // on a list's title bar: do not open or close the list
    const table = e.currentTarget.closest("[data-xl]")?.querySelector("table");
    if (!table) return;
    setBusy(true);
    try { await exportTable(table as HTMLTableElement, { file: `SLiM ${label} - ${name}${period ? ` - ${period}` : ""}.xlsx`, sheet: name }); } finally { setBusy(false); }
  };
  return <button type="button" className="pill xl" onClick={run} disabled={busy} title="Download this list as an Excel workbook, with empty columns to give the work out">{busy ? "Preparing…" : "⬇ Export workbook"}</button>;
}

// An expandable list. `count` is shown on the right ("12 of 40 shown"). Managers get an Export workbook button inside it.
// `id` lets a chart link to it; changing `openSignal` (any new number) opens it.
export function Dl({ id, title, count, open, openSignal, children }: { id?: string; title: string; count?: ReactNode; open?: boolean; openSignal?: number; children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => { if (openSignal && ref.current) ref.current.open = true; }, [openSignal]);
  return (
    <details ref={ref} id={id} className="dl" open={open} data-xl><summary>{title}<small>{count}</small><ExportBtn name={title} /></summary><div className="body"><InDlCtx.Provider value>{children}</InDlCtx.Provider></div></details>
  );
}

// The business-unit pills used above the register, Billing and Churn. `counts` (optional) shows how many rows each choice has.
export function UnitPills({ unit, setUnit, counts }: { unit: UnitFilter; setUnit: (u: UnitFilter) => void; counts?: Partial<Record<UnitFilter, number>> }) {
  return (
    <div className="tools">
      <span className="muted">Business unit</span>
      {(["all", ...ALL_UNITS] as UnitFilter[]).map((k) => (
        <button key={k} type="button" className={`pill ${unit === k ? "on" : ""}`} onClick={() => setUnit(k)} title={k === "all" ? "Every business unit" : UNITS[k].name}>
          {k !== "all" ? <i style={{ background: UNITS[k].color }} /> : null}{k === "all" ? "All units" : UNITS[k].short}{counts && counts[k] != null ? <span className="cnt">{counts[k]}</span> : null}
        </button>
      ))}
    </div>
  );
}

export const shown = (rows: number, total: number) => (rows < total ? `${rows} of ${total} shown` : `${total}`);

// Pages always open at the top: SLiM scrolls inside <main>, which would otherwise keep the previous page's position.
export function useTopOnOpen(ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const go = () => { ref.current?.closest("main")?.scrollTo({ top: 0 }); window.scrollTo({ top: 0 }); };
    go();
    const t = setTimeout(go, 120); // once more after the charts have drawn
    return () => clearTimeout(t);
  }, [ref]);
}
