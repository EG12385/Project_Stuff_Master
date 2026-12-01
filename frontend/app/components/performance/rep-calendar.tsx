import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, ChevronLeft, ChevronRight, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { C } from "@/lib/palette";
import { ThemeToggle, usePkTheme } from "./theme";
import "./pack.css";

// The sales rep's calendar, as a pop-up about 70% of the page wide. EXAMPLE ONLY for now: the entries below are made up
// and nothing is saved. The plan is to sync with the rep's Outlook (Microsoft 365) calendar, and to keep meeting minutes
// here: who was there, what was decided, what must happen next (actions with an owner and a date, which will reach people
// through the bell), and the outcome.
type Kind = "office" | "client" | "call" | "team" | "leave";
const KINDS: Record<Kind, { label: string; color: string }> = {
  office: { label: "Office", color: C.sky },
  client: { label: "Client visit", color: C.green },
  call: { label: "Call or video", color: C.yellow },
  team: { label: "Team meeting", color: C.violet },
  leave: { label: "Leave", color: C.slate },
};
interface Ev { id: string; title: string; day: Date; start: number; dur: number; kind: Kind; customer?: string; where?: string }

const startOfDay = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const mondayOf = (d: Date) => { const x = startOfDay(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
const fmt = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleDateString(undefined, o);
const hh = (h: number) => `${String(Math.floor(h)).padStart(2, "0")}:${h % 1 ? "30" : "00"}`;
const HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17];
const ROW = 52;

// A made-up working week, repeated for the weeks around today.
const makeEvents = (): Ev[] => {
  const base = mondayOf(new Date());
  const tpl: [number, number, number, Kind, string, string?, string?][] = [
    [0, 8, 9, "office", "Office day", undefined, "Centurion office"],
    [1, 10, 2, "client", "Client visit: Bluegum Networks", "Bluegum Networks", "On site, Centurion"],
    [1, 14, 1, "call", "Call: Cape Fibre Co", "Cape Fibre Co", "Teams"],
    [2, 9, 3, "client", "Client visit: Pretoria Dental Group", "Pretoria Dental Group", "On site, Pretoria"],
    [3, 9, 1, "team", "Team meeting", undefined, "Centurion office"],
    [3, 13, 2, "client", "Quote review: Rand Logistics", "Rand Logistics", "Teams"],
    [4, 8, 9, "leave", "Leave"],
  ];
  const out: Ev[] = [];
  for (const w of [-2, -1, 0, 1, 2]) {
    tpl.forEach(([d, s, dur, kind, title, customer, where], i) => {
      if (w !== 0 && (i + w) % 3 === 0) return; // other weeks look a little different
      out.push({ id: `e${w}-${i}`, title, day: addDays(base, d + w * 7), start: s, dur, kind, customer, where });
    });
  }
  return out;
};

type View = "day" | "week" | "month";

export function RepCalendar({ name, accent, onClose }: { name: string; accent: CSSProperties; onClose: () => void }) {
  const { theme } = usePkTheme();
  const events = useMemo(makeEvents, []);
  const [view, setView] = useState<View>("week");
  const [anchor, setAnchor] = useState(() => startOfDay(new Date()));
  const [sel, setSel] = useState<string | null>(() => events.find((e) => sameDay(e.day, new Date()) && e.kind === "client")?.id ?? events.find((e) => e.kind === "client" && e.day >= startOfDay(new Date()))?.id ?? null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const today = startOfDay(new Date());

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [onClose]);

  const step = (dir: number) => setAnchor((a) => view === "day" ? addDays(a, dir) : view === "week" ? addDays(a, dir * 7) : new Date(a.getFullYear(), a.getMonth() + dir, 1));
  const monday = mondayOf(anchor);
  const weekDays = [0, 1, 2, 3, 4].map((i) => addDays(monday, i));
  const label = view === "day" ? fmt(anchor, { weekday: "long", day: "numeric", month: "long", year: "numeric" })
    : view === "week" ? `${fmt(weekDays[0], { day: "numeric", month: "short" })} to ${fmt(weekDays[4], { day: "numeric", month: "short", year: "numeric" })}`
    : fmt(anchor, { month: "long", year: "numeric" });
  const selected = events.find((e) => e.id === sel) ?? null;

  const Grid = ({ days }: { days: Date[] }) => (
    <div className="cal-week" style={{ gridTemplateColumns: `52px repeat(${days.length}, minmax(0, 1fr))` }}>
      <div className="cal-h" />
      {days.map((d) => <div key={d.toISOString()} className="cal-h" style={sameDay(d, today) ? { color: "var(--div)" } : undefined}>{fmt(d, { weekday: "short", day: "numeric" })}</div>)}
      <div>{HOURS.map((h) => <div key={h} className="cal-t">{hh(h)}</div>)}</div>
      {days.map((d) => (
        <div key={d.toISOString()} className="cal-c" style={{ height: HOURS.length * ROW, borderTop: "none" }}>
          {HOURS.map((h, i) => <div key={h} style={{ position: "absolute", left: 0, right: 0, top: i * ROW, borderTop: "1px solid rgba(var(--w),.06)" }} />)}
          {events.filter((e) => sameDay(e.day, d)).map((e) => (
            <button
              key={e.id} type="button" className={`cal-ev${sel === e.id ? " sel" : ""}`}
              style={{ top: (e.start - 8) * ROW + 2, height: Math.max(e.dur, 1) * ROW - 4, background: KINDS[e.kind].color }} onClick={() => setSel(e.id)}
              aria-label={`${e.title}, ${hh(e.start)} to ${hh(e.start + e.dur)}`}
            >
              <b>{e.title}</b><br />{hh(e.start)} to {hh(e.start + e.dur)}
            </button>
          ))}
        </div>
      ))}
    </div>
  );

  const Month = () => {
    const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
    const start = mondayOf(first);
    const cells = Array.from({ length: 42 }, (_, i) => addDays(start, i));
    return (
      <>
        <div className="cal-month" style={{ marginBottom: 4 }}>{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <div key={d} className="cal-h" style={{ borderRadius: 6 }}>{d}</div>)}</div>
        <div className="cal-month">
          {cells.map((d) => {
            const list = events.filter((e) => sameDay(e.day, d));
            return (
              <div key={d.toISOString()} className={`cal-mc${sameDay(d, today) ? " today" : ""}${d.getMonth() !== anchor.getMonth() ? " off" : ""}`}>
                <b>{d.getDate()}</b>
                {list.slice(0, 3).map((e) => <button key={e.id} type="button" className="cal-chip" style={{ background: KINDS[e.kind].color }} onClick={() => setSel(e.id)}>{e.title}</button>)}
                {list.length > 3 && <span style={{ fontSize: ".75rem", color: "rgba(var(--w),.6)" }}>+{list.length - 3} more</span>}
              </div>
            );
          })}
        </div>
      </>
    );
  };

  if (typeof document === "undefined") return null;
  return createPortal(
    <div style={accent} data-pk-theme={theme}>
      <div className="rp-pop-bd" onClick={onClose}>
        <div className="rp-pop" role="dialog" aria-modal="true" aria-label={`${name}'s calendar`} onClick={(e) => e.stopPropagation()}>
          <div className="rp-pop-hdr">
            <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <span style={{ fontSize: "1.2rem", fontWeight: 700, color: "var(--pk-ink)" }}><CalendarDays size={20} aria-hidden="true" style={{ display: "inline", marginRight: 8, verticalAlign: "-3px" }} />{name.split(/\s+/)[0]}'s calendar</span>
              <span className="rp-tag ex">Example</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <span className="rp-seg"><span className="grp" role="group" aria-label="Calendar view">
                {(["day", "week", "month"] as View[]).map((v) => <button key={v} type="button" className={view === v ? "on" : ""} aria-pressed={view === v} onClick={() => setView(v)}>{v[0].toUpperCase() + v.slice(1)}</button>)}
              </span></span>
              <button type="button" className="rp-btn" onClick={() => step(-1)} aria-label="Previous"><ChevronLeft size={16} /></button>
              <button type="button" className="rp-btn" onClick={() => setAnchor(startOfDay(new Date()))}>Today</button>
              <button type="button" className="rp-btn" onClick={() => step(1)} aria-label="Next"><ChevronRight size={16} /></button>
              <span style={{ fontWeight: 600, minWidth: 160 }}>{label}</span>
              <ThemeToggle />
              <button ref={closeRef} type="button" className="pk-dr-x" onClick={onClose} aria-label="Close the calendar"><X size={16} /></button>
            </div>
          </div>
          <div className="rp-pop-body">
            <div className="rp-cal">
              {view === "week" && <Grid days={weekDays} />}
              {view === "day" && <Grid days={[anchor]} />}
              {view === "month" && <Month />}
              <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginTop: 12, fontSize: "var(--fs-sm)" }}>
                {(Object.keys(KINDS) as Kind[]).map((k) => <span key={k} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><span style={{ width: 12, height: 12, borderRadius: 3, background: KINDS[k].color }} />{KINDS[k].label}</span>)}
              </div>
              <p className="rp-note">Example entries. {name.split(/\s+/)[0]}'s Outlook (Microsoft 365) calendar will be synced here later, so availability, meetings and client visits stay up to date.</p>
            </div>
            <Minutes ev={selected} />
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

/* ---- the meeting minutes and notes for the selected entry ---- */
function Minutes({ ev }: { ev: Ev | null }) {
  const [actions, setActions] = useState([{ text: "Send the updated quote", owner: "Rep", due: "" }]);
  const [handover, setHandover] = useState("");
  return (
    <aside className="rp-side" aria-label="Meeting minutes">
      <div style={{ fontSize: "1.05rem", fontWeight: 700, color: "var(--pk-ink)", marginBottom: 4 }}>Meeting minutes</div>
      {!ev ? <p className="rp-note" style={{ marginTop: 0 }}>Choose an entry in the calendar to capture its minutes.</p> : (
        <>
          <div style={{ fontWeight: 600 }}>{ev.title}</div>
          <div className="rp-note" style={{ margin: "2px 0 8px" }}>{fmt(ev.day, { weekday: "long", day: "numeric", month: "long" })}, {hh(ev.start)} to {hh(ev.start + ev.dur)}{ev.where ? `, ${ev.where}` : ""}</div>
          <label className="cal-lbl" htmlFor="m-cust">Customer</label><input id="m-cust" className="rp-input" defaultValue={ev.customer ?? ""} key={ev.id + "c"} placeholder="Link to a customer" />
          <label className="cal-lbl" htmlFor="m-att">Attendees</label><input id="m-att" className="rp-input" placeholder="Names and roles" />
          <label className="cal-lbl" htmlFor="m-ag">Agenda</label><textarea id="m-ag" className="rp-input" rows={2} />
          <label className="cal-lbl" htmlFor="m-min">Minutes and notes</label><textarea id="m-min" className="rp-input" rows={4} placeholder="What was discussed" />
          <label className="cal-lbl" htmlFor="m-dec">Decisions</label><textarea id="m-dec" className="rp-input" rows={2} />
          <span className="cal-lbl">Actions</span>
          {actions.map((a, i) => (
            <div key={i} style={{ display: "grid", gridTemplateColumns: "1fr 80px 118px", gap: 6, marginBottom: 6 }}>
              <input className="rp-input" aria-label="Action" value={a.text} onChange={(e) => setActions((l) => l.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))} />
              <input className="rp-input" aria-label="Owner" value={a.owner} onChange={(e) => setActions((l) => l.map((x, j) => (j === i ? { ...x, owner: e.target.value } : x)))} />
              <input className="rp-input" aria-label="Due date" type="date" value={a.due} onChange={(e) => setActions((l) => l.map((x, j) => (j === i ? { ...x, due: e.target.value } : x)))} />
            </div>
          ))}
          <button type="button" className="rp-btn" onClick={() => setActions((l) => [...l, { text: "", owner: "", due: "" }])}><Plus size={14} aria-hidden="true" />Add an action</button>
          <p className="rp-note" style={{ marginTop: 6 }}>Each action will reach its owner through the bell, with the due date.</p>
          <label className="cal-lbl" htmlFor="m-out">Outcome</label>
          <select id="m-out" className="rp-input" defaultValue=""><option value="">Not set</option><option>Quote requested</option><option>Order won</option><option>Follow-up needed</option><option>No interest</option></select>
          <label className="cal-lbl" htmlFor="m-next">Next visit or call</label><input id="m-next" className="rp-input" type="date" />
          <label className="cal-lbl" htmlFor="m-vis">Who can see these minutes</label>
          <select id="m-vis" className="rp-input" defaultValue="mine"><option value="mine">Only me and my manager</option><option value="team">My team</option></select>
          <button type="button" className="rp-btn pri" style={{ marginTop: 12 }} onClick={() => toast.info("Example only: minutes are not saved yet")}>Save minutes</button>
        </>
      )}
      <div style={{ borderTop: "1px solid rgba(var(--w),.12)", marginTop: 16, paddingTop: 10 }}>
        <div style={{ fontWeight: 700, color: "var(--pk-ink)" }}>For others to note</div>
        <label className="cal-lbl" htmlFor="m-hand">Availability and who covers while away</label>
        <textarea id="m-hand" className="rp-input" rows={3} value={handover} onChange={(e) => setHandover(e.target.value)} placeholder="e.g. On leave Friday. Nadine covers urgent customer calls." />
      </div>
    </aside>
  );
}
