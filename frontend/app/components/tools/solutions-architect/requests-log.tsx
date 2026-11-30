import { AlertTriangle, Download, MessageSquare } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { RequestsData } from "./types";

const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

/* The "training suggested" flag: bold red so it stands out. */
export const TrainingBadge = ({ children }: { children: React.ReactNode }) => (
  <Badge className="gap-1 border-rose-300 bg-rose-100 text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200" variant="outline">
    <AlertTriangle className="size-3" />{children}
  </Badge>
);

export function RequestsLog({ data, loading, failed }: { data?: RequestsData; loading: boolean; failed: boolean }) {
  if (loading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (failed || !data) return <p className="text-sm text-red-600">The log could not be loaded. Please refresh and try again.</p>;

  const flagged = data.summary.filter((s) => s.flagged);

  return (
    <div className="space-y-6">
      {flagged.length > 0 ? (
        <div className="space-y-2 rounded-lg border-2 border-rose-300 bg-rose-50 p-4 dark:border-rose-800 dark:bg-rose-950/30">
          <p className="flex items-center gap-2 font-semibold text-rose-900 dark:text-rose-200"><AlertTriangle className="size-4" />Training suggested</p>
          <p className="text-sm text-rose-900 dark:text-rose-200">
            These scenarios were asked about {data.threshold} or more times in the last {data.windowDays} days. The team may need training on them, or the scenario may need to be clearer.
          </p>
          <ul className="space-y-1 text-sm text-rose-900 dark:text-rose-200">
            {flagged.map((s) => (
              <li key={s.scenarioId}><span className="font-medium">{s.title}</span>: asked {s.asks} times by {s.people} {s.people === 1 ? "person" : "people"}, last on {when(s.lastAskedAt)}</li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="rounded-lg border bg-muted/30 p-3 text-sm text-muted-foreground">
          No scenario has been asked about {data.threshold} or more times in the last {data.windowDays} days.
        </p>
      )}

      {data.summary.length > 0 && (
        <section className="space-y-2">
          <h3 className="font-semibold">Asked in the last {data.windowDays} days</h3>
          <ul className="divide-y rounded-lg border bg-card text-sm">
            {data.summary.map((s) => (
              <li key={s.scenarioId} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
                <span className="flex-1 font-medium">{s.title}</span>
                <span className="text-muted-foreground">{s.asks} {s.asks === 1 ? "question" : "questions"} · {s.people} {s.people === 1 ? "person" : "people"}</span>
                {s.flagged && <TrainingBadge>Training suggested</TrainingBadge>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="space-y-2">
        <h3 className="font-semibold">Latest activity</h3>
        {data.entries.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nothing has been asked or downloaded yet.</p>
        ) : (
          <ul className="divide-y rounded-lg border bg-card text-sm">
            {data.entries.map((e) => (
              <li key={e.id} className="space-y-1 px-3 py-2.5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  {e.type === "ask"
                    ? <span className="inline-flex items-center gap-1 text-xs font-medium"><MessageSquare className="size-3.5" />Question</span>
                    : <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground"><Download className="size-3.5" />PDF downloaded</span>}
                  <span className="font-medium">{e.scenarioTitle}</span>
                  <span className="text-muted-foreground">by {e.askedBy || "unknown"}</span>
                  <span className="ml-auto text-xs text-muted-foreground">{when(e.at)}</span>
                </div>
                {e.question && <p className="whitespace-pre-line">{e.question}</p>}
              </li>
            ))}
          </ul>
        )}
        {data.entries.length >= 300 && <p className="text-xs text-muted-foreground">Showing the latest 300 entries.</p>}
      </section>
    </div>
  );
}
