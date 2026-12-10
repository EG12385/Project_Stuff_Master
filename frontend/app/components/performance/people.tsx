import { colorFor, initials } from "@/lib/operations";

// The podium and the race, shared by every division page (CELs in Operations, sales reps in Commercial, agents in Finance and
// Support). A page maps its own people into RaceItems; the look is the same everywhere.
export interface RaceItem {
  name: string;
  value: number;      // what the race is run on (orders completed, new MRC ...), highest first
  valueText: string;  // under the podium name, e.g. "12 orders"
  endText?: string;   // at the end of the lane, defaults to the value
  marker?: number;    // where the person is on pace to finish (same unit as value)
  markerTip?: string;
  sub: string;        // small line under the name in the race, e.g. "🔥 5 day streak"
  tip: string[];      // hover lines on the runner (the first is the title)
}
const first = (name: string) => String(name).split(" ")[0];

export function Podium({ items, title = "Top performers" }: { items: RaceItem[]; title?: string }) {
  const slots: [RaceItem | undefined, string, string, string, string][] = [[items[1], "silver", "🥈", "2ND", "s"], [items[0], "gold", "🏆", "1ST", "g"], [items[2], "bronze", "🥉", "3RD", "b"]];
  return (
    <div className="podium cpod">
      <div className="pod-hd"><span>★</span>{title}<span>★</span></div>
      <div className="pk-stage">
        {slots.map(([c, cls, ico, lbl, vc]) => c ? (
          <div key={cls} className={`pk-slot ${cls}`}>
            <div className="pk-medal">{ico}</div>
            <div className="pk-av" style={{ borderColor: colorFor(c.name), color: colorFor(c.name) }}>{initials(c.name)}</div>
            <div className="pk-pod-name" style={{ color: colorFor(c.name) }}>{first(c.name)}</div>
            <div className={`pk-pod-val ${vc}`}>{c.valueText}</div>
            <div className="pk-block">{lbl}</div>
          </div>
        ) : null)}
      </div>
    </div>
  );
}

export function Race({ items, title = "The race" }: { items: RaceItem[]; title?: string }) {
  const mx = Math.max(...items.map((c) => Math.max(c.value, c.marker ?? 0)), 1);
  return (
    <div className="podium">
      <div className="pod-hd"><span>🏁</span>{title}<span>🏁</span></div>
      <div className="lanes">
        {items.map((c, i) => {
          const col = colorFor(c.name);
          return (
            <div className="lane up" key={c.name} style={{ animationDelay: `${i * 0.05}s` }}>
              <div className="who">{["🥇", "🥈", "🥉"][i] ?? <span style={{ opacity: 0.5 }}>{i + 1}.</span>} {c.name}<small>{c.sub}</small></div>
              <div className="road">
                {c.marker != null ? <div className="pace" style={{ left: `${Math.min(96, (100 * c.marker) / (mx * 1.9))}%` }} data-tip={c.markerTip ?? `${c.name} is on pace for ${c.marker}`} /> : null}
                <div className="runner" style={{ width: `${Math.max(9, (88 * c.value) / mx)}%`, background: `linear-gradient(90deg,transparent,${col})` }} data-tip={c.tip.join("|")}>
                  <div className={`av2 ${i === 0 ? "crown" : ""}`}>{initials(c.name)}</div>
                </div>
                {i === 0 ? <span className="flag">🏁</span> : null}
              </div>
              <div className="sc">{c.endText ?? c.value}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
