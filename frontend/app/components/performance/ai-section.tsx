import type { ReactNode } from "react";
import { AskGia, type GiaOption } from "./ask-gia";
import type { GiaSection } from "@/lib/cel-gia";

// The "AI Notes and Recommendations" section at the bottom of a division page and of each person's page.
// The top menu only carries a small robot "AI" link that jumps here; the Ask GIA button lives in this section.
export const giaTime = (d: Date | string) => new Date(d).toLocaleString("en-ZA", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export function GiaStamp({ when }: { when: Date | string }) {
  return <p className="gia-stamp"><b>Globe Intelligent Agent - Summary Generated on {giaTime(when)}</b></p>;
}

export function AiSection({ id, options, children }: { id: string; options: GiaOption[]; children?: ReactNode }) {
  return (
    <div className="sec ai-sec" id={id}>
      <div className="hd">AI Notes and Recommendations</div>
      <AskGia options={options} align="left" />
      <div style={{ marginTop: 16 }}>{children}</div>
    </div>
  );
}

// The summary as four fields, with the time it was generated and a Hide button. Shared by every page that uses the rule-built summary.
export function GiaSummary({ when, sections, note, onHide }: { when: Date | string; sections: GiaSection[]; note: string; onHide: () => void }) {
  return (
    <>
      <GiaStamp when={when} />
      <div className="card up">
        <div className="rp-ai-grid">
          {sections.map((i) => <div key={i.h} className="rp-ai-item"><h4 style={{ color: i.color }}>{i.h}</h4>{i.lines.map((l, k) => <p key={k}>{l}</p>)}</div>)}
        </div>
        <div className="tools" style={{ marginTop: 14 }}><button type="button" className="pill" onClick={onHide}>Hide summary</button><span className="muted">{note}</span></div>
      </div>
    </>
  );
}
