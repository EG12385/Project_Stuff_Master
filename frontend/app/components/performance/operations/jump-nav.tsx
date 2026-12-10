import { useEffect, useRef, useState } from "react";
import { useTopOnOpen } from "./ui";

// The sticky jump menu (with the light/dark switch), shared by the division page and the personal CEL pages.
// It keeps its own "which section is on screen" state, so scrolling only re-draws this bar, not the whole page.
// Each entry is [section id, "icon Label"]. On narrower screens only the icon (and the label of the section on screen) shows.
export type NavItem = [string, string];
export const jump = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

export function JumpNav({ nav, rootRef, extra }: { nav: NavItem[]; rootRef: React.RefObject<HTMLDivElement | null>; extra?: React.ReactNode }) {
  const [cur, setCur] = useState(nav[0][0]);
  const jumpsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // SLiM scrolls its content inside <main>, not the window.
    const scroller: HTMLElement | Window = rootRef.current?.closest("main") ?? window;
    const edge = () => (scroller instanceof Window ? 0 : scroller.getBoundingClientRect().top);
    const onScroll = () => {
      let now = nav[0][0];
      for (const [id] of nav) { const el = document.getElementById(id); if (el && el.getBoundingClientRect().top - edge() <= 90) now = id; }
      if (!(scroller instanceof Window) && scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 6) now = nav[nav.length - 1][0]; // at the very bottom, the last section
      setCur(now);
    };
    onScroll();
    scroller.addEventListener("scroll", onScroll, { passive: true });
    return () => scroller.removeEventListener("scroll", onScroll);
  }, [rootRef, nav]);
  useTopOnOpen(rootRef);
  useEffect(() => {
    const b = jumpsRef.current?.querySelector<HTMLElement>(`[data-id="${cur}"]`);
    if (b && jumpsRef.current) jumpsRef.current.scrollTo({ left: b.offsetLeft - jumpsRef.current.clientWidth / 2 + b.clientWidth / 2, behavior: "smooth" });
  }, [cur]);
  return (
    <div className="nav">
      <div className="jumps" ref={jumpsRef}>
        {nav.map(([id, l]) => {
          const [icon, ...rest] = l.split(" ");
          return <a key={id} className={`jump ${cur === id ? "on" : ""}`} data-id={id} href={`#${id}`} title={rest.join(" ")} onClick={(e) => { e.preventDefault(); jump(id); }}><span className="ji">{icon}</span><span className="jt"> {rest.join(" ")}</span></a>;
        })}
      </div>
      {extra}
    </div>
  );
}
