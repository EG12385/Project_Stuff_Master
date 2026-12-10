import { useEffect, useMemo, useRef, useState } from "react";
import { placeName } from "@/lib/operations";

// "Find a ticket": a small search box at the far right of the top bar of a division page and of a personal page, to track one ticket,
// order or quote quickly. It searches what is on the page (number, subject, customer, who has it), lists the first few matches, and
// a click JUMPS to that line on the page (opens the section it sits in and highlights it): the line already carries its Aluxium link, and
// SLiM has more about it. A search that needs more than the page holds (a client or account number) can pass a `remote` lookup and a `pick`
// action for each result. Only when nothing on the page matches does a result with a link open Aluxium.
export interface SearchItem {
  ref: string; // "#1118186", "OR#145251", "028527"
  title: string; // subject or customer
  detail?: string; // who has it, which stage ...
  tag?: string; // "Open ticket", "Closed", "Order", "Quote" ...
  url?: string;
  pick?: () => void; // what a click does instead of jumping to the line (e.g. highlight the CRM an account is linked to)
}

const MAX = 8;
const FLASH = 6000;

// Open the section holding the line, scroll to it and highlight it for a few seconds. `ref` is a ticket (#1118186), an order (OR#145251), a
// quote or any text on the line. Returns false when no line on the page carries it.
export function revealOnPage(ref: string): boolean {
  const key = ref.replace(/^quote\s*/i, "").replace(/#/g, "").replace(/^or(?=\d)/i, "").trim().toLowerCase();
  if (key.length < 2) return false;
  const root = document.querySelector("main") ?? document.body;
  const hit = Array.from(root.querySelectorAll("tbody tr, [data-find]")).find((e) => (e.textContent ?? "").toLowerCase().replace(/#/g, "").includes(key));
  if (!hit) return false;
  for (let p = hit.parentElement; p; p = p.parentElement) if (p instanceof HTMLDetailsElement) p.open = true;
  requestAnimationFrame(() => { hit.scrollIntoView({ block: "center", behavior: "smooth" }); hit.classList.add("find-hit"); window.setTimeout(() => hit.classList.remove("find-hit"), FLASH); });
  return true;
}

// Scroll to an element (a CRM's card, for instance) and highlight it.
export function flashElement(el: Element | null | undefined) {
  if (!el) return false;
  el.scrollIntoView({ block: "center", behavior: "smooth" }); el.classList.add("find-hit"); window.setTimeout(() => el.classList.remove("find-hit"), FLASH);
  return true;
}
// "or#145251", "#1118186" and "1118186" all find the same thing.
const clean = (v: string) => v.toLowerCase().replace(/[#]/g, " ").replace(/\s+/g, " ").trim();

export function TrackSearch({ items, placeholder = "Find a ticket…", remote }: { items: SearchItem[]; placeholder?: string; remote?: (q: string) => Promise<SearchItem[]> }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  // The lowercase text of each item is worked out once, not on every key press.
  // The same ticket or order can sit in several lists (an AB removal is also in reconciliation): it is shown once, with all its tags.
  const index = useMemo(() => {
    const byRef = new Map<string, SearchItem>();
    for (const it of items) {
      const have = byRef.get(it.ref);
      if (!have) byRef.set(it.ref, { ...it });
      else if (it.tag && !(have.tag ?? "").split(" · ").includes(it.tag)) have.tag = have.tag ? `${have.tag} · ${it.tag}` : it.tag;
    }
    return [...byRef.values()].map((it) => ({ it, hay: clean(`${it.ref} ${it.title} ${it.detail ?? ""} ${it.tag ?? ""}`) }));
  }, [items]);
  const needle = clean(q);
  const found = useMemo(() => {
    if (needle.length < 2) return [];
    const words = needle.split(" ");
    return index.filter((x) => words.every((w) => x.hay.includes(w))).map((x) => x.it);
  }, [index, needle]);
  // The lookup for what the page does not hold (accounts and clients): after a short pause, only for 3+ characters, and only the latest answer counts.
  const [far, setFar] = useState<SearchItem[]>([]);
  useEffect(() => {
    setFar([]);
    if (!remote || needle.length < 3) return;
    let live = true;
    const t = window.setTimeout(() => { remote(q.trim()).then((r) => { if (live) setFar(r); }).catch(() => { /* the page results still work */ }); }, 300);
    return () => { live = false; window.clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needle, remote]);
  const all = useMemo(() => [...found, ...far], [found, far]);
  const go = (it: SearchItem) => {
    setOpen(false);
    if (it.pick) { it.pick(); return; }
    if (revealOnPage(it.ref)) return;
    if (it.url) window.open(it.url, "_blank", "noopener,noreferrer");
  };
  return (
    <div ref={box} className="find-box" style={{ position: "relative", marginLeft: 10 }} onBlur={(e) => { if (!box.current?.contains(e.relatedTarget as Node)) setOpen(false); }}>
      <input
        type="search" value={q} placeholder={placeholder} aria-label="Find a ticket" autoComplete="off"
        onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)}
        onKeyDown={(e) => { if (e.key === "Enter" && all[0]) go(all[0]); if (e.key === "Escape") setOpen(false); }}
        style={{ font: "inherit", color: "var(--pk-ink)", background: "transparent", border: "1px solid rgba(var(--w),.25)", borderRadius: 8, padding: "4px 10px", width: 220 }}
      />
      {open && needle.length >= 2 ? (
        <div role="listbox" style={{ position: "absolute", right: 0, top: "calc(100% + 6px)", zIndex: 60, width: 440, maxWidth: "80vw", background: "var(--pk-nav)", color: "var(--pk-ink)", border: "1px solid rgba(var(--w),.25)", borderRadius: 10, boxShadow: "0 10px 30px rgba(0,0,0,.35)", overflow: "hidden" }}>
          {all.length ? all.slice(0, MAX).map((it, i) => (
            <button key={`${it.ref}-${i}`} type="button" role="option" aria-selected="false" onClick={() => go(it)}
              style={{ display: "block", width: "100%", textAlign: "left", background: "transparent", color: "inherit", border: 0, borderBottom: "1px solid rgba(var(--w),.1)", padding: "8px 12px", cursor: "pointer" }}>
              <b>{it.ref}</b>{it.tag ? <span style={{ marginLeft: 8, fontSize: ".72rem", opacity: 0.75, border: "1px solid rgba(var(--w),.3)", borderRadius: 6, padding: "0 6px" }}>{it.tag}</span> : null}<span style={{ float: "right", opacity: 0.7 }}>↳</span>
              <div style={{ fontSize: ".82rem", opacity: 0.9, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{it.title}</div>
              {it.detail ? <div style={{ fontSize: ".74rem", opacity: 0.65, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{it.detail}</div> : null}
            </button>
          )) : <div style={{ padding: "10px 12px", fontSize: ".85rem", opacity: 0.8 }}>Nothing matches &ldquo;{q.trim()}&rdquo;{remote && needle.length >= 3 ? " (still looking for accounts…)" : ""}.</div>}
          {all.length > MAX ? <div style={{ padding: "6px 12px", fontSize: ".75rem", opacity: 0.7 }}>{all.length} matches. Showing the first {MAX}; keep typing to narrow it.</div> : null}
        </div>
      ) : null}
    </div>
  );
}

// Builders that turn the rows a page already holds into search items (so each page only says which lists to include).
const bits = (...v: unknown[]) => v.filter((x) => x !== undefined && x !== null && String(x).trim() !== "" && x !== "–").map(String).join(" · ");

export const ticketItems = (rows: any[] | undefined, tag: string): SearchItem[] =>
  (rows ?? []).filter((r) => r && r.ticket != null).map((r) => ({
    ref: `#${r.ticket}`, title: String(r.subject ?? r.reseller ?? ""), tag, url: r.url,
    detail: bits(r.rep ?? r.agent ?? (r.unassigned ? "Unassigned" : ""), r.status, r.queue_group ?? r.pipeline, r.reseller),
  }));

export const orderItems = (rows: any[] | undefined, tag: string): SearchItem[] =>
  (rows ?? []).filter((r) => r && (r.order_ref != null || r.order_id != null)).map((r) => ({
    ref: String(r.order_ref ?? r.order_id), title: String(r.subject ?? r.customer ?? ""), tag, url: r.url,
    detail: bits(r.sof, r.customer, placeName(r.unit), r.stage, r.cel ?? r.assignee ?? r.responsible ?? r.fa),
  }));

export const quoteItems = (rows: any[] | undefined): SearchItem[] =>
  (rows ?? []).filter((r) => r && r.reference).map((r) => ({
    ref: r.order_ref || `Quote #${r.reference}`, title: String(r.company ?? ""), tag: "Quote", url: r.url, detail: bits(r.order_ref ? `Quote #${r.reference}` : "", r.rep, r.account, r.age_band),
  }));
