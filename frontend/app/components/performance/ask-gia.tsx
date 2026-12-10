import { useEffect, useRef, useState, type ReactNode } from "react";
import { Bot, ChevronDown } from "lucide-react";

// "Ask GIA": the agent button for every division's personal and overview pages. It opens a small menu of things GIA can do
// on request; nothing is produced until one is picked. Each page passes the options it supports.
export interface GiaOption { key: string; label: string; hint: string; icon?: ReactNode; onPick: () => void; busy?: boolean }

export function AskGia({ options, align = "right" }: { options: GiaOption[]; align?: "left" | "right" }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  const busy = options.some((o) => o.busy);
  return (
    <div className="gia" ref={ref}>
      <button type="button" className="gia-btn" onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} disabled={busy} title="Ask GIA, the SLiM agent, for help">
        <Bot size={17} aria-hidden /><span>{busy ? "GIA is working…" : "Ask GIA"}</span><ChevronDown size={14} aria-hidden />
      </button>
      {open ? (
        <div className={`gia-menu ${align}`} role="menu">
          {options.map((o) => (
            <button key={o.key} type="button" role="menuitem" className="gia-opt" onClick={() => { setOpen(false); o.onPick(); }}>
              <span className="gia-ic">{o.icon}</span><span><b>{o.label}</b><small>{o.hint}</small></span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
