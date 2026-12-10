import { useRef, type CSSProperties, type ReactNode } from "react";
import { JumpNav, type NavItem } from "./operations/jump-nav";
import { TipLayer } from "./operations/tip-layer";
import { ExportCtx } from "./operations/ui";
import { lighter } from "./charts3d";
import { usePkTheme } from "./theme";
import { TrackSearch, type SearchItem } from "./track-search";
import "./pack.css"; // supplies the light/dark colour variables
import "./operations.css";

// The one frame every division page and every personal page sits in (see "SLiM Division page standard"):
// the top bar (badge, period, live or demo, notes), the sticky shortcut bar with the light/dark switch, the hover tips and the
// export permission. A page only supplies its sections as children, and its shortcut list. Pages carry their own accent colour
// (the EXCO division colour); Operations keeps the default violet.
export interface ShellProps {
  badge: string;
  period?: string;
  periodLabel?: string; // "Billing period" (default), "Month" ...
  demo?: boolean;
  live?: boolean;
  updated?: string; // "just now", "5 min ago"
  notes?: ReactNode; // extra items in the top bar (stale, missing questions ...)
  nav: NavItem[];
  accent?: string; // hex
  canExport?: boolean;
  exportPeriod?: string;
  slogan?: ReactNode;
  // A period drop-down on the right of the top bar (Finance, Support ...). Pages that have not got period-aware data yet pass
  // `pending` so the choice is shown but the figures do not change; a note tells the user so.
  periodPicker?: { options: string[]; value: string; onChange: (v: string) => void; pending?: boolean; hint?: string };
  // "Find a ticket" box at the far right of the top bar: what it can find (the tickets, orders or quotes the page has loaded).
  search?: { items: SearchItem[]; placeholder?: string; remote?: (q: string) => Promise<SearchItem[]> };
  children: ReactNode;
}

export const ago = (iso: string | null | undefined) => {
  if (!iso) return "";
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  return m < 1 ? "just now" : m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`;
};

export function DivisionShell({ badge, period, periodLabel = "Billing period", demo, live, updated, notes, nav, accent, canExport = false, exportPeriod, slogan, periodPicker, search, children }: ShellProps) {
  const { theme } = usePkTheme();
  const rootRef = useRef<HTMLDivElement>(null);
  const style = accent ? ({ "--div": lighter(accent, 0.35), "--div-dark": accent } as CSSProperties) : undefined;
  return (
    <ExportCtx.Provider value={{ can: canExport, period: exportPeriod ?? period ?? "", label: badge }}>
      <div className="pk ops" ref={rootRef} data-pk-theme={theme} style={style}>
        <div className="pk-bar">
          <span className="badge">{badge}</span>
          {period ? <span className="muted">{periodLabel} <b>{period}</b></span> : null}
          {demo ? <span className="badge" style={{ background: "#F5C451" }}>Demo data · invented figures</span> : null}
          {live ? <span className="live"><i />Live{updated ? ` · updated ${updated}` : ""}</span> : demo ? null : <span className="muted">Live data is not connected on this server</span>}
          {notes}
          {periodPicker ? (
            <label className="muted" style={{ marginLeft: "auto", display: "inline-flex", alignItems: "center", gap: 8 }} title={periodPicker.pending ? "The figures do not change with this choice yet. It will work once the page is connected to period-aware data." : periodPicker.hint}>
              Period
              <select value={periodPicker.value} onChange={(e) => periodPicker.onChange(e.target.value)} aria-label="Period" style={{ font: "inherit", color: "var(--pk-ink)", background: "transparent", border: "1px solid rgba(var(--w),.25)", borderRadius: 8, padding: "4px 8px" }}>
                {periodPicker.options.map((o) => <option key={o} value={o} style={{ color: "#111" }}>{o}</option>)}
              </select>
              {periodPicker.pending ? <span className="muted" style={{ fontSize: ".75rem" }}>(not connected yet)</span> : null}
            </label>
          ) : null}
          {search ? <div style={{ marginLeft: periodPicker ? 0 : "auto" }}><TrackSearch items={search.items} placeholder={search.placeholder} remote={search.remote} /></div> : null}
        </div>
        <JumpNav nav={nav} rootRef={rootRef} />
        {children}
        {slogan ? <div className="slogan"><p>{slogan}</p></div> : null}
        <TipLayer rootRef={rootRef} />
      </div>
    </ExportCtx.Provider>
  );
}
