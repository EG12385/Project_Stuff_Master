import { useEffect, useRef } from "react";

// Hover text for the charts: the chart marks carry data-tip="Title|line|line", shown as plain text next to the pointer.
// It is driven by native listeners and writes straight into one small element, so moving the mouse never re-renders the page
// (re-rendering the whole page on every mouse move made hovering jerky and could interrupt a smooth scroll).
export function TipLayer({ rootRef }: { rootRef: React.RefObject<HTMLDivElement | null> }) {
  const tipRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = rootRef.current, tip = tipRef.current;
    if (!root || !tip) return;
    let last = "";
    const hide = () => { tip.style.display = "none"; last = ""; };
    const move = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest?.("[data-tip]");
      if (!el) return hide();
      const text = el.getAttribute("data-tip") ?? "";
      if (text !== last) {
        last = text;
        tip.replaceChildren(...text.split("|").map((line, i) => { const n = document.createElement(i ? "div" : "b"); n.textContent = line; return n; }));
      }
      tip.style.display = "block";
      tip.style.left = `${Math.min(window.innerWidth - 270, e.clientX + 14)}px`;
      tip.style.top = `${e.clientY + 16}px`;
    };
    root.addEventListener("mousemove", move);
    root.addEventListener("mouseleave", hide);
    root.addEventListener("wheel", hide, { passive: true });
    return () => { root.removeEventListener("mousemove", move); root.removeEventListener("mouseleave", hide); root.removeEventListener("wheel", hide); };
  }, [rootRef]);
  return <div ref={tipRef} className="ops-tip" style={{ display: "none" }} aria-hidden="true" />;
}
