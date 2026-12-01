import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { usePkTheme } from "./theme";
import "./pack.css";

// A right-hand slide-over, like v1's client and SOF panels. Escape or a click on the dark backdrop closes it, and focus
// goes to the close button so the keyboard works. Rendered into the page body so it sits above everything.
export function PackDrawer({ title, subtitle, onClose, variant, accent, headerExtra, children }: {
  title: string; subtitle?: string; onClose: () => void; variant: "clients" | "sofs"; accent: CSSProperties; headerExtra?: ReactNode; children: ReactNode;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const { theme } = usePkTheme();
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [onClose]);

  if (typeof document === "undefined") return null;
  return createPortal(
    <div style={accent} data-pk-theme={theme}>
      <div className="pk-bd" onClick={onClose} aria-hidden="true" />
      <aside className={`pk-drawer ${variant}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="pk-dr-hdr">
          <div style={{ minWidth: 0 }}>
            <div className="pk-dr-title">{title}</div>
            {subtitle && <div className="pk-dr-sub">{subtitle}</div>}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {headerExtra}
            <button ref={closeRef} type="button" className="pk-dr-x" onClick={onClose} aria-label="Close">&times;</button>
          </div>
        </div>
        {children}
      </aside>
    </div>,
    document.body
  );
}
