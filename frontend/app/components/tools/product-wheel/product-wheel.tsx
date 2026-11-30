import {
  useCallback, useEffect, useMemo, useRef, useState,
  type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type ReactNode,
} from "react";
import "./product-wheel.css";
import { WHEEL_ICONS } from "./icons";
import type { WheelContact, WheelData, WheelProduct } from "./types";

/* ---------------- geometry (same as the original wheel) ---------------- */
const GAP = 1.4;
const R_IN = 104, R_OUT = 224, R_EDGE = 216, R_LBL = 165, R_NODE = 256;
const rad = (d: number) => (d * Math.PI) / 180;
const pt = (r: number, a: number): [number, number] => [r * Math.cos(rad(a)), r * Math.sin(rad(a))];
function sector(r0: number, r1: number, a0: number, a1: number) {
  const [x0, y0] = pt(r1, a0), [x1, y1] = pt(r1, a1), [x2, y2] = pt(r0, a1), [x3, y3] = pt(r0, a0);
  const lg = a1 - a0 > 180 ? 1 : 0;
  return `M${x0},${y0}A${r1},${r1} 0 ${lg} 1 ${x1},${y1}L${x2},${y2}A${r0},${r0} 0 ${lg} 0 ${x3},${y3}Z`;
}
function arc(r: number, a0: number, a1: number) {
  const [x0, y0] = pt(r, a0), [x1, y1] = pt(r, a1);
  return `M${x0},${y0}A${r},${r} 0 0 1 ${x1},${y1}`;
}

/* ---------------- small icons ---------------- */
const Svg = ({ children, sw = 2 }: { children: ReactNode; sw?: number }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">{children}</svg>
);
const IcChev = () => <Svg><path d="m9 6 6 6-6 6" /></Svg>;
const IcBack = () => <Svg><path d="m15 6-6 6 6 6" /></Svg>;
const IcCheck = () => <Svg><circle cx="12" cy="12" r="9.5" opacity=".25" /><path d="m8 12.3 2.7 2.7L16 9.5" /></Svg>;
const IcDown = () => <Svg><path d="m6 9 6 6 6-6" /></Svg>;
const IcCopy = () => <Svg><rect x="8" y="8" width="13" height="13" rx="2" /><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" /></Svg>;
const IcPrev = () => <Svg><path d="m15 6-6 6 6 6" /></Svg>;
const IcNext = () => <Svg><path d="m9 6 6 6-6 6" /></Svg>;
const IcMail = () => <Svg sw={1.8}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3.5 6.5 8.5 6.5 8.5-6.5" /></Svg>;
const IcTicket = () => <Svg sw={1.8}><path d="M3 8a2 2 0 0 0 0 4v0a2 2 0 0 1 0 4v2h18v-2a2 2 0 0 1 0-4 2 2 0 0 0 0-4V6H3z" transform="translate(0 -1)" /><path d="M9 9h6M9 13h4" /></Svg>;
const IcPhone = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"
    dangerouslySetInnerHTML={{ __html: WHEEL_ICONS.voice ?? "" }} />
);
const IcSun = () => <Svg><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></Svg>;
const IcMoon = () => <Svg><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></Svg>;

const cv = (color: string) => `var(${color})`;
const withVar = (name: string, value: string, extra: CSSProperties = {}) => ({ [name]: value, ...extra }) as CSSProperties;

/* ---------------- state ---------------- */
type ListState = { type: "cat" | "need" | "search"; ids: string[]; title?: string } | null;
interface ViewState { cat: number | null; list: ListState; prod: string | null; view: "home" | "list" | "detail" }
type Prod = WheelProduct & { ci: number };

const THEME_KEY = "slim-product-wheel-theme";

/**
 * `category` / `onCategoryChange` are optional: when given, the wheel and a category
 * dropdown on the page follow each other (null = no category selected).
 */
export function ProductWheel({
  data, category, onCategoryChange,
}: {
  data: WheelData; category?: string | null; onCategoryChange?: (id: string | null) => void;
}) {
  const cats = data.categories;
  const needs = data.needs;
  const contact = data.contact;
  const N = Math.max(cats.length, 1);
  const SPAN = 360 / N;
  const midOf = useCallback((i: number) => -90 + (i + 0.5) * SPAN, [SPAN]);

  const PROD = useMemo(() => {
    const m: Record<string, Prod> = {};
    cats.forEach((c, ci) => c.products.forEach((p) => { m[p.id] = { ...p, ci }; }));
    return m;
  }, [cats]);
  const catIdx = useCallback((id: string) => cats.findIndex((c) => c.id === id), [cats]);
  const catIds = useCallback((i: number) => cats[i].products.map((p) => p.id), [cats]);

  /* theme (light by default to match SLiM; remembered) */
  const [theme, setTheme] = useState<"light" | "dark">("light");
  useEffect(() => {
    try { if (localStorage.getItem(THEME_KEY) === "dark") setTheme("dark"); } catch { /* ignore */ }
  }, []);
  const toggleTheme = () => {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    try { localStorage.setItem(THEME_KEY, next); } catch { /* ignore */ }
  };

  /* view state: a ref mirrors it so event handlers never read stale values */
  const init: ViewState = { cat: null, list: null, prod: null, view: "home" };
  const stateRef = useRef<ViewState>(init);
  const [state, setStateRaw] = useState<ViewState>(init);
  const setState = (s: ViewState) => { stateRef.current = s; setStateRaw(s); };

  const [stacked, setStacked] = useState(false);
  const stackedRef = useRef(false);
  const pointerDir = () => (stackedRef.current ? 90 : 0);

  /* ---------- rotation (animated outside React for smoothness) ---------- */
  const spinRef = useRef<SVGGElement | null>(null);
  const lblRefs = useRef<(SVGGElement | null)[]>([]);
  const rotRef = useRef(0);
  const rafRef = useRef(0);
  const reduceRef = useRef(false);
  const applyRot = () => {
    spinRef.current?.setAttribute("transform", `rotate(${rotRef.current})`);
    lblRefs.current.forEach((l) => l?.setAttribute("transform", `rotate(${-rotRef.current})`));
  };
  const rotateTo = (target: number) => {
    const d = ((((target - rotRef.current) % 360) + 540) % 360) - 180;
    const rotTarget = rotRef.current + d;
    if (reduceRef.current) { rotRef.current = rotTarget; applyRot(); return; }
    cancelAnimationFrame(rafRef.current);
    const from = rotRef.current, start = performance.now(), dur = 700;
    const ease = (t: number) => 1 - Math.pow(1 - t, 4);
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / dur);
      rotRef.current = from + (rotTarget - from) * ease(t);
      applyRot();
      if (t < 1) rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  /* ---------- tooltip ---------- */
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [tip, setTip] = useState({ text: "", left: 0, top: 0, show: false });
  const showTip = (node: Element, text: string) => {
    if (!stageRef.current) return;
    const s = stageRef.current.getBoundingClientRect(), b = node.getBoundingClientRect();
    setTip({ text, left: b.left + b.width / 2 - s.left, top: b.top - s.top, show: true });
  };
  const hideTip = () => setTip((t) => ({ ...t, show: false }));

  /* ---------- toast + copy ---------- */
  const [toastMsg, setToastMsg] = useState("");
  const toastTimer = useRef<number | undefined>(undefined);
  const toast = (msg: string) => {
    setToastMsg(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMsg(""), 2200);
  };
  const copyText = async (txt: string, okMsg: string) => {
    try { await navigator.clipboard.writeText(txt); toast(okMsg); return; } catch { /* fall through */ }
    try {
      const ta = document.createElement("textarea");
      ta.value = txt; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand("copy"); ta.remove();
      toast(ok ? okMsg : "Copy isn't available here. Select the text instead.");
    } catch { toast("Copy isn't available here. Select the text instead."); }
  };

  /* ---------- search ---------- */
  const [q, setQ] = useState("");
  const qRef = useRef("");
  const prevRef = useRef<ViewState | null>(null);
  const searchTimer = useRef<number | undefined>(undefined);
  const INDEX = useMemo(
    () => Object.values(PROD).map((p) => ({
      id: p.id,
      name: p.name.toLowerCase(),
      text: [p.name, p.what, p.offer, cats[p.ci].name, ...p.ideal, ...p.benefits, ...(p.tech || [])].join(" ").toLowerCase(),
    })),
    [PROD, cats]
  );

  /* ---------- navigation ---------- */
  const selectCat = (i: number) => {
    const cur = stateRef.current;
    if (cur.cat === i && cur.list?.type === "cat" && cur.view === "list") return;
    clearSearch(false);
    setState({ cat: i, prod: null, list: { type: "cat", ids: catIds(i) }, view: "list" });
    rotateTo(pointerDir() - midOf(i));
  };
  const goHome = () => {
    clearSearch(false);
    setState({ cat: null, prod: null, list: null, view: "home" });
  };
  const showNeed = (n: number) => {
    const need = needs[n];
    setState({ cat: null, prod: null, list: { type: "need", ids: need.ids.filter((id) => PROD[id]), title: need.label }, view: "list" });
  };
  const openProduct = (id: string, forceCatList = false) => {
    const p = PROD[id];
    if (!p) return;
    const cur = stateRef.current;
    let cat = cur.cat;
    let list = cur.list;
    if (forceCatList) list = { type: "cat", ids: catIds(p.ci) };
    if (cur.cat !== p.ci) {
      cat = p.ci;
      rotateTo(pointerDir() - midOf(p.ci));
      if (!list || list.type === "cat") list = { type: "cat", ids: catIds(p.ci) };
    }
    setState({ cat, list, prod: id, view: "detail" });
  };
  const closeProduct = () => {
    const cur = stateRef.current;
    setState({ ...cur, prod: null, view: cur.list ? "list" : "home" });
  };
  const restore = () => {
    const ps = prevRef.current;
    prevRef.current = null;
    if (ps && ps.cat !== null) {
      setState({ cat: null, prod: null, list: null, view: "home" });
      selectCat(ps.cat);
    } else {
      setState({ cat: null, prod: null, list: null, view: "home" });
    }
  };
  const clearSearch = (doRestore: boolean) => {
    if (!qRef.current) return;
    qRef.current = ""; setQ("");
    if (doRestore) restore(); else prevRef.current = null;
  };
  const runSearch = () => {
    const term = qRef.current.trim().toLowerCase();
    if (term.length < 2) {
      if (stateRef.current.list?.type === "search") restore();
      return;
    }
    if (stateRef.current.list?.type !== "search") prevRef.current = { ...stateRef.current };
    const words = term.split(/\s+/);
    const hits = INDEX.filter((x) => words.every((w) => x.text.includes(w)))
      .sort((a, b) => (b.name.includes(term) ? 1 : 0) - (a.name.includes(term) ? 1 : 0))
      .map((x) => x.id);
    setState({ cat: null, prod: null, list: { type: "search", ids: hits }, view: "list" });
  };
  const onSearchInput = (v: string) => {
    qRef.current = v; setQ(v);
    window.clearTimeout(searchTimer.current);
    searchTimer.current = window.setTimeout(runSearch, 120);
  };

  /* ---------- global effects ---------- */
  useEffect(() => {
    reduceRef.current = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const mq = matchMedia("(max-width:980px)");
    stackedRef.current = mq.matches; setStacked(mq.matches);
    const onChange = () => {
      stackedRef.current = mq.matches; setStacked(mq.matches);
      const c = stateRef.current.cat;
      if (c !== null) rotateTo(pointerDir() - midOf(c));
    };
    mq.addEventListener("change", onChange);
    // entrance spin, as in the original
    if (!reduceRef.current) { rotRef.current = -50; applyRot(); rotateTo(0); } else { applyRot(); }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const s = stateRef.current;
      if (s.view === "detail") closeProduct();
      else if (qRef.current) clearSearch(true);
      else if (s.list) goHome();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      mq.removeEventListener("change", onChange);
      document.removeEventListener("keydown", onKey);
      cancelAnimationFrame(rafRef.current);
      window.clearTimeout(searchTimer.current);
      window.clearTimeout(toastTimer.current);
      document.body.style.overflow = "";
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Two-way link with the page's category dropdown (only when the page passes `category`).
  const lastCat = useRef<number | null>(null);
  useEffect(() => {
    if (category === undefined) return;
    const cur = stateRef.current.cat === null ? null : cats[stateRef.current.cat]?.id ?? null;
    if ((category ?? null) === cur) return;
    if (category === null) goHome();
    else { const i = catIdx(category); if (i >= 0) selectCat(i); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category]);
  useEffect(() => {
    if (state.cat === lastCat.current) return;
    lastCat.current = state.cat;
    if (!onCategoryChange) return;
    const id = state.cat === null ? null : cats[state.cat]?.id ?? null;
    if (id !== (category ?? null)) onCategoryChange(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.cat]);

  // On phones the product detail is a full-screen sheet: stop the page behind it scrolling.
  useEffect(() => {
    document.body.style.overflow = state.view === "detail" && stacked ? "hidden" : "";
  }, [state.view, stacked]);

  // Keep what the fading-out views last showed, so closing a panel does not flash empty.
  const lastProd = useRef<string | null>(null);
  const lastList = useRef<ListState>(null);
  if (state.prod) lastProd.current = state.prod;
  if (state.list) lastList.current = state.list;
  const detailId = state.prod ?? lastProd.current;
  const listForView = state.list ?? lastList.current;

  const homeRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const detailRef = useRef<HTMLDivElement | null>(null);
  const backBtnRef = useRef<HTMLButtonElement | null>(null);
  const listKey = state.list ? `${state.list.type}:${state.cat}:${state.list.ids.join(",")}` : "none";
  useEffect(() => {
    const el = state.view === "home" ? homeRef.current : state.view === "list" ? listRef.current : detailRef.current;
    if (el) el.scrollTop = 0;
  }, [state.view, state.prod, listKey]);
  useEffect(() => {
    if (state.view !== "detail") return;
    const t = window.setTimeout(() => backBtnRef.current?.focus({ preventScroll: true }), 60);
    return () => window.clearTimeout(t);
  }, [state.view, state.prod]);

  /* ---------- derived wheel state ---------- */
  const matches = state.list && state.list.type !== "cat" ? new Set(state.list.ids) : null;
  const showPointer = state.cat !== null;
  const pointerD = (() => {
    const a = stacked ? 90 : 0, r = 272;
    const [x, y] = pt(r + 14, a), [lx, ly] = pt(r, a - 2.8), [rx, ry] = pt(r, a + 2.8);
    return `M${x},${y}L${lx},${ly}L${rx},${ry}Z`;
  })();

  /* ---------- helpers for text ---------- */
  const askList = (p: WheelProduct) => (p.ask ? (Array.isArray(p.ask) ? p.ask : [p.ask]) : []);
  const summaryText = (p: Prod) => {
    const c = cats[p.ci];
    return [
      `${p.name} (ICTGlobe, ${c.name})`, "",
      p.what, "",
      `What ICTGlobe offers: ${p.offer}`, "",
      `Ideal for: ${p.ideal.join(", ")}`, "",
      "Key benefits:", ...p.benefits.map((b) => `- ${b}`),
      ...(contact ? ["", `Contact: ${[contact.crm.name, contact.crm.role].filter(Boolean).join(", ")} | ${contact.crm.mobile} | ${contact.crm.email}`] : []),
    ].join("\n");
  };

  /* ---------- pieces ---------- */
  const Card = ({ p, showCat }: { p: Prod; showCat: boolean }) => {
    const c = cats[p.ci];
    return (
      <button className="pcard" style={withVar("--cc", cv(c.color))} onClick={() => openProduct(p.id)}>
        <span className="pn">{p.name}</span>
        <span className="pdesc">{p.what}</span>
        <span className="foot">
          {showCat && <span className="catdot"><i></i>{c.name}</span>}
          {p.promo ? <span className="tag promo">{p.promo}</span> : p.reseller ? <span className="tag res">Reseller tool</span> : null}
          <IcChev />
        </span>
      </button>
    );
  };

  const CrmCard = ({ c, product }: { c: WheelContact; product?: string }) => {
    const crm = c.crm;
    const tel = (n: string) => n.replace(/\s/g, "");
    const subject = product ? `Reseller enquiry: ${product}` : "Reseller enquiry from the Product Wheel";
    const body = product
      ? `Hi there,\n\nI'd like to find out more about ${product} for one of my customers.\n\nCustomer name:\nSite / address:\nWhat they need:\n\nThanks,\n`
      : `Hi there,\n\nI'd like some help with an ICTGlobe product for one of my customers.\n\nCustomer name:\nProduct / service:\nWhat they need:\n\nThanks,\n`;
    const mailto = `mailto:${crm.sendTo || crm.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    return (
      <div className="crm">
        <a className="crm-cta" href={mailto} target="_blank" rel="noopener noreferrer" aria-label={`Email ICTGlobe${product ? " about " + product : ""}`}>
          <span className="crm-av" aria-hidden="true">{crm.initials}</span>
          <span><b>Talk to an ICTGlobe professional</b><small>{product ? `Send an email about ${product}` : "Send an email"}</small></span>
          <span className="go"><IcMail /><span>Email ICTGlobe</span></span>
        </a>
        <div className="crm-body">
          <p className="crm-name"><b>{crm.name}</b>{crm.role && <span> · {crm.role}</span>}</p>
          <p className="crm-links">
            {crm.office && <><a href={`tel:${tel(crm.office)}`}>{crm.office}</a><span className="sep">·</span></>}
            <a href={`tel:${tel(crm.mobile)}`}>{crm.mobile}</a><span className="sep">·</span>
            <a href={mailto} target="_blank" rel="noopener noreferrer">{crm.email}</a>
            {crm.web && /^https?:\/\//i.test(crm.web) && <><span className="sep">·</span><a href={crm.web} target="_blank" rel="noopener noreferrer">{crm.webLabel}</a></>}
            <button className="crm-copy" type="button" onClick={() => copyText(crm.email, "Email address copied.")}>Copy email</button>
          </p>
        </div>
      </div>
    );
  };

  /* ---------- views ---------- */
  const renderHome = () => (
    <>
      <h1>What can ICTGlobe offer your customer?</h1>
      <p className="lead">Pick a category on the wheel to see its products, or start from the problem your customer wants to solve.</p>
      <h3 className="sec-h">Start from a customer need</h3>
      <div className="needs">
        {needs.map((n, i) => <button key={i} className="need" onClick={() => showNeed(i)}>{n.label}</button>)}
      </div>
      <h3 className="sec-h">Browse by category</h3>
      <ul className="catlist">
        {cats.map((c, i) => (
          <li key={c.id}>
            <button className="catrow" style={withVar("--cc", cv(c.color))} onClick={() => selectCat(i)}>
              <span className="sw"></span>
              <span className="cn">{c.name}<span className="cd">{c.tagline}</span></span>
              <span className="cc">{c.products.length}</span>
              <IcChev />
            </button>
          </li>
        ))}
      </ul>
    </>
  );

  const renderList = () => {
    const l = listForView;
    if (!l) return null;
    if (l.type === "cat") {
      const i = state.cat ?? (detailId ? PROD[detailId]?.ci : null) ?? 0;
      const c = cats[i];
      if (!c) return null;
      return (
        <>
          <button className="back" onClick={goHome}><IcBack />All categories</button>
          <div className="cat-h">
            <div className="cat-badge"><svg viewBox="0 0 24 24" dangerouslySetInnerHTML={{ __html: WHEEL_ICONS[c.icon] ?? "" }} /></div>
            <div><h2>{c.name}</h2><p>{c.tagline}</p></div>
          </div>
          <div className="grid">{c.products.map((p) => <Card key={p.id} p={PROD[p.id]} showCat={false} />)}</div>
        </>
      );
    }
    const list = l.ids.map((id) => PROD[id]).filter(Boolean);
    const isNeed = l.type === "need";
    const title = isNeed ? `Customer need: ${(l.title || "").toLowerCase()}` : `Results for “${q.trim()}”`;
    const sub = isNeed
      ? "These ICTGlobe products are a good place to start. Matching products are highlighted on the wheel."
      : list.length ? `${list.length} product${list.length > 1 ? "s" : ""} found. Matches are highlighted on the wheel.` : "";
    return (
      <>
        <button className="back" onClick={goHome}><IcBack />Overview</button>
        <h2 style={{ fontSize: "clamp(22px,2vw,28px)", lineHeight: 1.2 }}>{title}</h2>
        <p className="lead">{sub}</p>
        {list.length
          ? <div className="grid">{list.map((p) => <Card key={p.id} p={p} showCat />)}</div>
          : <div className="empty">No products match that search. Try a broader word like “fibre”, “phone”, “backup” or “security”, or browse the categories on the wheel.</div>}
      </>
    );
  };

  const renderDetail = () => {
    const p = detailId ? PROD[detailId] : null;
    if (!p) return null;
    const c = cats[p.ci];
    const seq = state.list ? state.list.ids : catIds(p.ci);
    const idx = seq.indexOf(p.id);
    const prevId = idx > 0 ? seq[idx - 1] : null;
    const nextId = idx >= 0 && idx < seq.length - 1 ? seq[idx + 1] : null;
    const backLabel = !state.list ? "Overview" : state.list.type === "cat" ? c.name : "Back to results";
    const isRes = !!p.reseller;
    const related = (p.related || []).filter((r) => (typeof r === "object" ? catIdx(r.segment) >= 0 : !!PROD[r]));
    return (
      <>
        <div className="d-top">
          <button ref={backBtnRef} className="back" onClick={closeProduct}><IcBack />{backLabel}</button>
          <div className="crumb">{c.name}
            {p.promo && <span className="tag promo">{p.promo}</span>}
            {isRes && <span className="tag res">Reseller tool</span>}
          </div>
          <h2>{p.name}</h2>
          <p className="lead">{p.what}</p>
        </div>
        <div className="d-body">
          <div className="d-sec">
            <h3>What does ICTGlobe offer?</h3>
            <p>{p.offer}</p>
            {p.verify && contact && (
              <div className="note">The website gives limited detail on this product. Confirm scope and pricing with an ICTGlobe professional before quoting.</div>
            )}
          </div>
          <div className="d-sec"><h3>{isRes ? "Made for" : "Ideal for"}</h3><div className="chips">{p.ideal.map((x, k) => <span key={k} className="chip">{x}</span>)}</div></div>
          <div className="d-sec">
            <h3>Key benefits</h3>
            <ul className="bens">{p.benefits.map((b, k) => <li key={k}><IcCheck /><span>{b}</span></li>)}</ul>
            <div className="opp">
              <h3>{isRes ? "How it helps you" : "Sales opportunity"}</h3>
              <p>{p.opp}</p>
              {askList(p).map((a, k) => <p key={k} className="ask">{k ? "Or" : "Try asking"}: {a}</p>)}
              {p.say && <p className="ask">Try saying: “{p.say}”</p>}
            </div>
          </div>
          {p.tech && p.tech.length > 0 && (
            <div className="d-sec">
              <details className="tech"><summary>Technical details (optional)<IcDown /></summary><ul>{p.tech.map((t, k) => <li key={k}>{t}</li>)}</ul></details>
            </div>
          )}
          {contact && (
            <div className="d-sec">
              <h3>Need help?</h3>
              <div className="helpcard">
                <p className="step">{p.help}</p>
                <p className="support-h">Existing service issue? Use ICTGlobe support.</p>
                <div className="contacts">
                  {/^https?:\/\//i.test(contact.ticket) && (
                    <a className="contact" href={contact.ticket} target="_blank" rel="noopener noreferrer"><IcTicket /><span>Log a support ticket<small>24/7 support</small></span></a>
                  )}
                  <a className="contact" href={`tel:${contact.crm.mobile.replace(/\s/g, "")}`}><IcPhone /><span>{contact.crm.mobile}<small>{contact.crm.name}</small></span></a>
                </div>
              </div>
            </div>
          )}
          {related.length > 0 && (
            <div className="d-sec">
              <h3>{isRes ? "Related" : "Sell it with"}</h3>
              <div className="rel">
                {related.map((r, k) => {
                  if (typeof r === "object") {
                    const ci = catIdx(r.segment);
                    return <button key={k} className="relbtn" style={withVar("--cc", cv(cats[ci].color))} title={`Opens ${cats[ci].name}`}
                      onClick={() => { setState({ ...stateRef.current, prod: null }); selectCat(ci); }}><i></i>{r.label}</button>;
                  }
                  const rp = PROD[r];
                  return <button key={k} className="relbtn" style={withVar("--cc", cv(cats[rp.ci].color))}
                    onClick={() => { clearSearch(false); openProduct(r, true); }}><i></i>{rp.name}</button>;
                })}
              </div>
            </div>
          )}
        </div>
        <div className="d-foot">
          <button className="btn" disabled={!prevId} aria-label="Previous product" onClick={() => prevId && openProduct(prevId)}><IcPrev /><span className="lab">Previous</span></button>
          <button className="btn" disabled={!nextId} aria-label="Next product" onClick={() => nextId && openProduct(nextId)}><span className="lab">Next</span><IcNext /></button>
          <button className="btn primary" onClick={() => copyText(summaryText(p), "Summary copied. Paste it into an email or proposal.")}><IcCopy />Copy summary</button>
        </div>
      </>
    );
  };

  if (!cats.length) {
    return <div className="pw" data-theme={theme}><p className="foot-note" style={{ padding: 28 }}>The Product Wheel has no content yet.</p></div>;
  }

  const onKeyActivate = (fn: () => void) => (e: ReactKeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fn(); }
  };

  return (
    <div className="pw" data-theme={theme}>
      <header className="top">
        <div className="brand">
          <img className="logo-l" alt="ICTGlobe" src="/product-wheel/logo-light.png" />
          <img className="logo-d" alt="ICTGlobe" src="/product-wheel/logo-dark.png" />
          <div className="brand-sub"><b>Product Wheel</b><span>A reseller guide to what ICTGlobe offers</span></div>
        </div>
        <div className={"search" + (q ? " has-q" : "")}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input type="search" placeholder="Search, e.g. fibre or backup" autoComplete="off" aria-label="Search products"
            value={q} onChange={(e) => onSearchInput(e.target.value)} />
          <button className="clear" aria-label="Clear search" onClick={() => clearSearch(true)}>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
        </div>
        <button className="themebtn" type="button" onClick={toggleTheme} aria-label={theme === "light" ? "Switch to dark theme" : "Switch to light theme"} title={theme === "light" ? "Dark theme" : "Light theme"}>
          {theme === "light" ? <IcMoon /> : <IcSun />}
        </button>
      </header>

      <main className="shell">
        <div className="stage" ref={stageRef}>
          <svg id="wheel" className={state.cat !== null ? "has-sel" : ""} viewBox="-300 -300 600 600" role="group" aria-label="ICTGlobe product categories">
            <circle className="orbit dash" r={284} />
            <g ref={spinRef}>
              {cats.map((c, i) => {
                const a0 = -90 + i * SPAN + GAP / 2, a1 = -90 + (i + 1) * SPAN - GAP / 2, m = midOf(i);
                const sel = i === state.cat;
                const [lx, ly] = pt(R_LBL, m);
                const lines = c.wheel.length;
                const icoY = lines === 1 ? -30 : -38;
                const [dx, dy] = sel ? pt(12, m) : [0, 0];
                const n = c.products.length, pad = 7;
                const step = (SPAN - 2 * pad) / (n - 1 || 1);
                return (
                  <g key={c.id}>
                    <g className={"seg" + (sel ? " sel" : "")} tabIndex={0} role="button" aria-label={`${c.name}, ${n} products`} aria-pressed={sel}
                      style={withVar("--cc", cv(c.color), { animationDelay: `${80 + i * 70}ms` })}
                      onClick={() => selectCat(i)} onKeyDown={onKeyActivate(() => selectCat(i))}>
                      <g className="pop" transform={`translate(${dx},${dy})`}>
                        <path className="fill" d={sector(R_IN, R_OUT, a0, a1)} />
                        <path className="edge" d={sector(R_EDGE, R_OUT, a0, a1)} />
                        <g transform={`translate(${lx},${ly})`}>
                          <g ref={(el) => { lblRefs.current[i] = el; }}>
                            <g className="ico" transform={`translate(-12,${icoY})`} dangerouslySetInnerHTML={{ __html: WHEEL_ICONS[c.icon] ?? "" }} />
                            <text className="lbl" textAnchor="middle">
                              {c.wheel.map((w, k) => <tspan key={k} x={0} y={(lines === 1 ? 10 : 4) + k * 16}>{w}</tspan>)}
                            </text>
                            <text className="cnt" textAnchor="middle" y={lines === 1 ? 28 : 40}>{`${n} products`}</text>
                          </g>
                        </g>
                      </g>
                    </g>
                    <g className={"grp" + (i === state.cat ? " on" : "") + (matches && !c.products.some((p) => matches.has(p.id)) ? " dim" : "")}
                      style={withVar("--cc", cv(c.color), { animationDelay: `${380 + i * 70}ms` })}>
                      <path className="rail" d={arc(R_NODE, a0 + pad - GAP / 2, a1 - pad + GAP / 2)} />
                      {c.products.map((p, k) => {
                        const a = n === 1 ? m : a0 - GAP / 2 + pad + k * step;
                        const [x, y] = pt(R_NODE, a);
                        return (
                          <g key={p.id} className={"node" + (matches && matches.has(p.id) ? " match" : "") + (p.id === state.prod ? " active" : "")}
                            transform={`translate(${x},${y})`} aria-hidden="true"
                            onMouseEnter={(e) => showTip(e.currentTarget, p.name)} onMouseLeave={hideTip}
                            onClick={(e) => { e.stopPropagation(); openProduct(p.id); }}>
                            <circle className="hit" r={13} />
                            <circle className="n" r={6} />
                          </g>
                        );
                      })}
                    </g>
                  </g>
                );
              })}
            </g>
            <path className="pointer" d={pointerD} style={{ opacity: showPointer ? 1 : 0 }} />
            <g className="hub" tabIndex={0} role="button" aria-label="Back to overview" onClick={goHome} onKeyDown={onKeyActivate(goHome)}>
              <circle className="disc" r={94} />
              <circle className="ring" r={86} />
              <image className="logo-l" href="/product-wheel/logo-light.png" x={-62} y={-30} width={124} height={37} />
              <image className="logo-d" href="/product-wheel/logo-dark.png" x={-62} y={-30} width={124} height={37} />
              <text className="t" textAnchor="middle" y={28}>PRODUCT</text>
              <text className="t" textAnchor="middle" y={44}>WHEEL</text>
            </g>
          </svg>
          <div className={"tip" + (tip.show ? " show" : "")} style={{ left: tip.left, top: tip.top }}>{tip.text}</div>
        </div>

        <section className="panel" aria-live="polite">
          <div ref={homeRef} className={"view home" + (state.view === "home" ? " on" : "")}>{renderHome()}</div>
          <div ref={listRef} className={"view list" + (state.view === "list" ? " on" : "")}
            style={state.list?.type === "cat" || (!state.list && lastList.current?.type === "cat") ? withVar("--cc", cv(cats[state.cat ?? (detailId ? PROD[detailId]?.ci : 0) ?? 0]?.color ?? "--c0")) : undefined}>
            {renderList()}
          </div>
          <div ref={detailRef} className={"view detail" + (state.view === "detail" ? " on" : "")} role="dialog" aria-modal="false" aria-label={detailId ? PROD[detailId]?.name : undefined}
            style={detailId ? withVar("--cc", cv(cats[PROD[detailId].ci].color)) : undefined}>
            {renderDetail()}
          </div>
        </section>

        {contact && <div className="crmbar"><CrmCard c={contact} /></div>}
      </main>

      <p className="foot-note">
        Product information is summarised from ictglobe.com for reseller discovery. Coverage, pricing and availability are confirmed per quote by your ICTGlobe Professional.
        {data.lastUpdated && (
          <span className="upd">Last updated {new Date(data.lastUpdated.at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}{data.lastUpdated.by ? ` by ${data.lastUpdated.by}` : ""}.</span>
        )}
      </p>
      <div className={"toast" + (toastMsg ? " show" : "")} role="status">{toastMsg}</div>
    </div>
  );
}
