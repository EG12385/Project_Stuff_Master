import { AlertTriangle, Download, Info, MessageSquare } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { HistoryRow, RequestsData } from "./types";

const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

/* The "training suggested" flag: bold red so it stands out. */
export const TrainingBadge = ({ children }: { children: React.ReactNode }) => (
  <Badge className="gap-1 border-rose-300 bg-rose-100 text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200" variant="outline">
    <AlertTriangle className="size-3" />{children}
  </Badge>
);

const monthLabel = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString(undefined, { month: "short", year: "numeric", timeZone: "UTC" });

/* Progress over time: built from the permanent monthly archive (counts only). */
function Progress({ history, threshold, retentionMonths }: { history: HistoryRow[]; threshold: number; retentionMonths: number }) {
  const totals = history.filter((h) => h.scenarioId === "__all__").slice(-24);
  if (totals.length === 0) return null;
  const max = Math.max(1, ...totals.map((t) => t.asks));
  const lastMonths = totals.slice(-6).map((t) => t.month);
  const perScenario = new Map<string, { title: string; byMonth: Record<string, number>; total: number }>();
  for (const h of history) {
    if (h.scenarioId === "__all__") continue;
    const e = perScenario.get(h.scenarioId) ?? { title: h.title, byMonth: {}, total: 0 };
    e.byMonth[h.month] = h.asks; e.total += h.asks; e.title = h.title;
    perScenario.set(h.scenarioId, e);
  }
  const rows = [...perScenario.values()].sort((a, b) => b.total - a.total);

  return (
    <section className="space-y-3">
      <div>
        <h3 className="font-semibold">Progress over time</h3>
        <p className="text-xs text-muted-foreground">
          Monthly counts only (no names, no questions), kept so improvement can be measured.
        </p>
      </div>

      <ul className="space-y-1.5 rounded-lg border bg-card p-3 text-sm">
        {totals.map((t) => (
          <li key={t.month} className="grid grid-cols-[5.5rem_1fr_auto] items-center gap-3">
            <span className="text-muted-foreground">{monthLabel(t.month)}</span>
            <span className="h-3 overflow-hidden rounded bg-muted"><span className="block h-full rounded bg-primary" style={{ width: `${Math.max(2, (t.asks / max) * 100)}%` }} /></span>
            <span className="tabular-nums">{t.asks} {t.asks === 1 ? "question" : "questions"} · {t.people} {t.people === 1 ? "person" : "people"}</span>
          </li>
        ))}
      </ul>

      {rows.length > 0 && (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th className="px-3 py-2 font-medium">Questions per scenario</th>
                {lastMonths.map((m) => <th key={m} className="px-3 py-2 text-right font-medium">{monthLabel(m)}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.title} className="border-b last:border-0">
                  <td className="px-3 py-2">{r.title}</td>
                  {lastMonths.map((m) => {
                    const n = r.byMonth[m] ?? 0;
                    return <td key={m} className={`px-3 py-2 text-right tabular-nums ${n >= threshold ? "bg-rose-100 font-semibold text-rose-900 dark:bg-rose-950/40 dark:text-rose-200" : n === 0 ? "text-muted-foreground" : ""}`}>{n === 0 ? "·" : n}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function RequestsLog({ data, loading, failed }: { data?: RequestsData; loading: boolean; failed: boolean }) {
  if (loading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (failed || !data) return <p className="text-sm text-red-600">The log could not be loaded. Please refresh and try again.</p>;

  const flagged = data.summary.filter((s) => s.flagged);
  const similar = data.similar ?? [];

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-2.5 rounded-lg border bg-muted/30 p-3 text-sm text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0" />
        <p>
          Questions are tracked to identify training needs and gaps in our knowledge base. Each entry is deleted {data.retentionMonths ?? 12} months after it is logged,
          and a monthly record of the counts (no names, no questions) is kept so improvement can be measured over time.
        </p>
      </div>

      {data.entries.some((e) => e.demo) && (
        <p className="rounded-lg border border-sky-200 bg-sky-50 p-3 text-sm text-sky-900 dark:border-sky-900 dark:bg-sky-950/30 dark:text-sky-200">
          <span className="font-semibold">Demo entries are included</span> so you can see how the flags work. They are marked Demo and are never counted in the monthly archive.
        </p>
      )}

      {flagged.length > 0 || similar.length > 0 ? (
        <div className="space-y-4 rounded-lg border-2 border-rose-300 bg-rose-50 p-4 text-rose-900 dark:border-rose-800 dark:bg-rose-950/30 dark:text-rose-200">
          <p className="flex items-center gap-2 font-semibold"><AlertTriangle className="size-4" />Training suggested</p>

          {flagged.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-sm">
                These scenarios were asked about {data.threshold} or more times in the last {data.windowDays} days. The team may need training on them, or the scenario may need to be clearer.
              </p>
              <ul className="space-y-1 text-sm">
                {flagged.map((s) => (
                  <li key={s.scenarioId}><span className="font-medium">{s.title}</span>: asked {s.asks} times by {s.people} {s.people === 1 ? "person" : "people"}, last on {when(s.lastAskedAt)}</li>
                ))}
              </ul>
            </div>
          )}

          {similar.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium">Questions that keep coming up</p>
              <p className="text-sm">
                The same words appear in questions from different people in the last {data.windowDays} days. A short training session, or a clearer answer in the scenarios, may help.
              </p>
              <ul className="space-y-2">
                {similar.map((t) => (
                  <li key={t.terms.join("|")} className="rounded-md border border-rose-200 bg-white/60 p-3 text-sm dark:border-rose-900 dark:bg-transparent">
                    <p><span className="font-medium">“{t.terms.join(", ")}”</span>: {t.count} questions from {t.people} people, last on {when(t.lastAt)}</p>
                    {t.scenarios.length > 0 && <p className="text-xs">In: {t.scenarios.join(", ")}</p>}
                    <ul className="mt-1 list-disc space-y-0.5 pl-5 text-xs">{t.examples.map((x, i) => <li key={i}>{x}</li>)}</ul>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ) : (
        <p className="rounded-lg border bg-muted/30 p-3 text-sm text-muted-foreground">
          Nothing to flag. No scenario, and no topic in the questions, has come up {data.threshold} or more times in the last {data.windowDays} days.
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

      <Progress history={data.history ?? []} threshold={data.threshold} retentionMonths={data.retentionMonths ?? 12} />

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
                  {e.demo && <Badge variant="outline" className="border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-800 dark:bg-sky-950/30 dark:text-sky-200">Demo</Badge>}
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
