import { AlertTriangle, Info, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { AgentFeedbackData } from "@/hooks/use-agents";
import { AGENTS } from "./agents";

const PATHS: Record<string, string> = {
  "phone-system": "Small office phone system",
  "backup-connection": "Backup connection",
  "data-protection": "Data protection",
};
const agentName = (id: string) => AGENTS.find((a) => a.id === id)?.name ?? id;
const pathName = (p: string) => PATHS[p] ?? (p || "General");
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

const Stars = ({ n }: { n: number }) => (
  <span className="inline-flex text-amber-500" aria-label={`${n} out of 5`}>
    {[1, 2, 3, 4, 5].map((i) => <Star key={i} className="size-3.5" fill={i <= Math.round(n) ? "currentColor" : "none"} />)}
  </span>
);

/* Ratings left at the end of agent conversations. Only people with the agents permission, admins and super
   admins can open this. Low averages are flagged in red so it is clear when an agent needs checking. */
export function FeedbackPanel({ data }: { data: AgentFeedbackData }) {
  const flagged = data.byPath.filter((p) => p.flagged);
  return (
    <div className="space-y-6 rounded-xl border bg-background p-4 md:p-6">
      <div className="flex items-start gap-2.5 rounded-lg border bg-muted/30 p-3 text-sm text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0" />
        <p>
          Ratings tell us when an agent needs checking or changing. A conversation rated {data.lowAverage} or lower on average by at least {data.minRatings} people
          in the last {data.windowDays} days is flagged. Each rating is deleted 12 months after it is left.
        </p>
      </div>

      {flagged.length > 0 ? (
        <div className="space-y-2 rounded-lg border-2 border-rose-300 bg-rose-50 p-4 text-rose-900 dark:border-rose-800 dark:bg-rose-950/30 dark:text-rose-200">
          <p className="flex items-center gap-2 font-semibold"><AlertTriangle className="size-4" />Check or change</p>
          <ul className="space-y-1 text-sm">
            {flagged.map((p) => (
              <li key={`${p.agentId}${p.path}`}><span className="font-medium">{agentName(p.agentId)}, {pathName(p.path)}</span>: average {p.avg} from {p.count} ratings</li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="rounded-lg border bg-muted/30 p-3 text-sm text-muted-foreground">Nothing to flag. No conversation is rated low by {data.minRatings} or more people.</p>
      )}

      {data.byAgent.length > 0 && (
        <section className="space-y-2">
          <h3 className="font-semibold">Average rating, last {data.windowDays} days</h3>
          <ul className="divide-y rounded-lg border bg-card text-sm">
            {data.byAgent.map((a) => (
              <li key={a.agentId} className="space-y-1 px-3 py-2.5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="flex-1 font-medium">{agentName(a.agentId)}</span>
                  <Stars n={a.avg} /><span className="tabular-nums">{a.avg}</span>
                  <span className="text-muted-foreground">{a.count} {a.count === 1 ? "rating" : "ratings"}</span>
                </div>
                <ul className="space-y-0.5 pl-3 text-xs text-muted-foreground">
                  {data.byPath.filter((p) => p.agentId === a.agentId).map((p) => (
                    <li key={p.path} className="flex flex-wrap items-center gap-2">
                      <span>{pathName(p.path)}: {p.avg} from {p.count}</span>
                      {p.flagged && <Badge variant="outline" className="gap-1 border-rose-300 bg-rose-100 text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200"><AlertTriangle className="size-3" />Check or change</Badge>}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="space-y-2">
        <h3 className="font-semibold">Latest ratings and comments</h3>
        {data.entries.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nobody has rated an agent yet.</p>
        ) : (
          <ul className="divide-y rounded-lg border bg-card text-sm">
            {data.entries.map((e) => (
              <li key={e.id} className="space-y-1 px-3 py-2.5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <Stars n={e.rating} />
                  <span className="font-medium">{agentName(e.agentId)}</span>
                  <span className="text-muted-foreground">{pathName(e.path)}</span>
                  <span className="text-muted-foreground">by {e.by || "unknown"}</span>
                  {e.source === "sample" && <Badge variant="outline" className="border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-800 dark:bg-sky-950/30 dark:text-sky-200">Sample conversation</Badge>}
                  <span className="ml-auto text-xs text-muted-foreground">{when(e.at)}</span>
                </div>
                {e.comment && <p className="whitespace-pre-line">{e.comment}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
