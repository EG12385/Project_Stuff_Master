import { CheckCircle2 } from "lucide-react";
import type { VettingCase } from "@/hooks/use-vetting";

const dt = (iso: string) => new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

// "2 d 3 h", "4 h 10 m", "12 m", "under a minute"
export const span = (ms: number) => {
  const m = Math.round(ms / 60000);
  if (m < 1) return "under a minute";
  const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mm = m % 60;
  if (d) return `${d} d${h ? ` ${h} h` : ""}`;
  if (h) return `${h} h${mm ? ` ${mm} m` : ""}`;
  return `${mm} m`;
};

// The process log of a request: when each step happened, who did it, and how long it took after the step before. Shown for
// every request so slow steps can be spotted. It never shows the credit check result or any internal note.
export function TimelinePanel({ c }: { c: VettingCase }) {
  const rows = [...(c.timeline ?? [])].sort((a, b) => +new Date(a.at) - +new Date(b.at));
  if (!rows.length) return <p className="t-small text-muted-foreground">Nothing has happened on this request yet.</p>;
  const start = +new Date(rows[0].at);
  const submitted = c.submittedAt ? +new Date(c.submittedAt) : 0;
  const last = +new Date(rows[rows.length - 1].at);
  const done = c.status === "approved" || c.status === "declined" || c.status === "cancelled";
  const end = done ? last : Date.now();
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-x-6 gap-y-1 t-small">
        <span><span className="text-muted-foreground">Started</span> {dt(rows[0].at)}</span>
        {submitted > 0 && <span><span className="text-muted-foreground">Submitted after</span> {span(submitted - start)}</span>}
        {submitted > 0 && <span><span className="text-muted-foreground">{done ? "Vetting took" : "In vetting for"}</span> {span(end - submitted)}</span>}
        <span><span className="text-muted-foreground">{done ? "Total" : "Open for"}</span> {span(end - start)}</span>
      </div>
      <ol className="divide-y rounded-md border">
        {rows.map((r, i) => {
          const gap = i > 0 ? +new Date(r.at) - +new Date(rows[i - 1].at) : 0;
          return (
            <li key={i} className="flex items-start gap-3 px-3 py-2 t-small">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <span className="font-medium">{r.action}</span>{r.note ? <span className="text-muted-foreground">: {r.note}</span> : null}
                <span className="block t-small text-muted-foreground">{r.byName ? `${r.byName} · ` : ""}{dt(r.at)}</span>
              </div>
              {i > 0 && <span className="shrink-0 t-small text-muted-foreground" title="Time since the step before">+{span(gap)}</span>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
