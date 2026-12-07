import { Link } from "react-router";
import { ArrowLeft } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useAgentCatalog, useAgentFeedbackQuery, useAgentRunsQuery, type AgentOutcome } from "@/hooks/use-agents";
import { FeedbackPanel } from "./feedback-panel";

/* The agent feedback on its own page (it used to sit above the agents and push them down). Two parts:
   1. ratings, progress over time and the change log (FeedbackPanel)
   2. the audit log of what live agents were asked and what they did, for the people who look after the agents. */

const OUTCOME: Record<AgentOutcome, { label: string; cls: string }> = {
  answered: { label: "Answered", cls: "border-emerald-300 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200" },
  limited: { label: "Answered with a limit", cls: "border-sky-300 bg-sky-50 text-sky-900 dark:bg-sky-950/30 dark:text-sky-200" },
  refused: { label: "Refused by a rule", cls: "border-amber-300 bg-amber-50 text-amber-900 dark:bg-amber-950/30 dark:text-amber-200" },
  handoff: { label: "Handed to a person", cls: "border-amber-300 bg-amber-50 text-amber-900 dark:bg-amber-950/30 dark:text-amber-200" },
  blocked: { label: "Blocked (injection)", cls: "border-rose-300 bg-rose-50 text-rose-900 dark:bg-rose-950/30 dark:text-rose-200" },
  unsure: { label: "Failed a check", cls: "border-rose-300 bg-rose-50 text-rose-900 dark:bg-rose-950/30 dark:text-rose-200" },
  error: { label: "Error", cls: "border-rose-300 bg-rose-50 text-rose-900 dark:bg-rose-950/30 dark:text-rose-200" },
};
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

function QuestionsLog() {
  const runs = useAgentRunsQuery(true);
  const { agents } = useAgentCatalog();
  const name = (id: string) => agents.find((a) => a.id === id)?.name ?? id;
  if (runs.isLoading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (!runs.data) return null;
  const { byOutcome, runs: rows } = runs.data;
  const total = byOutcome.reduce((n, o) => n + o.count, 0);
  const watch = byOutcome.filter((o) => o.outcome === "blocked" || o.outcome === "unsure" || o.outcome === "error").reduce((n, o) => n + o.count, 0);
  return (
    <section className="space-y-3">
      <div>
        <h3 className="text-lg font-semibold">Questions log</h3>
        <p className="text-sm text-muted-foreground">
          Every question a live agent was asked, and what it did. Personal details in the question are masked. {total} so far{watch > 0 ? `, ${watch} blocked, failed a check or errored (worth a look)` : ""}. Showing the latest 100.
        </p>
      </div>
      {rows.length === 0 ? <p className="text-sm text-muted-foreground">No questions yet.</p> : (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th className="px-3 py-2 font-medium">When</th><th className="px-3 py-2 font-medium">Agent</th><th className="px-3 py-2 font-medium">Asked by</th>
                <th className="px-3 py-2 font-medium">Question</th><th className="px-3 py-2 font-medium">What happened</th><th className="px-3 py-2 font-medium">Answer shown</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const o = OUTCOME[r.outcome] ?? OUTCOME.error;
                return (
                  <tr key={r.id} className="border-b align-top last:border-0">
                    <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">{when(r.at)}</td>
                    <td className="px-3 py-2">{name(r.agentId)}</td>
                    <td className="px-3 py-2">{r.by || "-"}</td>
                    <td className="max-w-[260px] px-3 py-2">{r.question}</td>
                    <td className="px-3 py-2">
                      <Badge variant="outline" className={o.cls}>{o.label}</Badge>
                      {(r.ruleIds.length > 0 || r.flags.length > 0) && (
                        <p className="mt-1 text-xs text-muted-foreground">{[r.ruleIds.length ? `rules ${r.ruleIds.join(", ")}` : "", ...r.flags].filter(Boolean).join("; ")}</p>
                      )}
                      <p className="mt-1 text-xs text-muted-foreground">{r.model ? `${r.model}, ${(r.ms / 1000).toFixed(1)} s` : "no model used"}</p>
                    </td>
                    <td className="max-w-[320px] px-3 py-2 text-muted-foreground">{r.answer.length > 220 ? `${r.answer.slice(0, 220)}…` : r.answer}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function FeedbackPage() {
  const feedback = useAgentFeedbackQuery(true);
  return (
    <div className="space-y-6">
      <div>
        <Link to="/tools?tool=intelligent-agents" className="mb-1 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Back to the agents
        </Link>
        <h2 className="text-xl font-semibold">Agent feedback</h2>
      </div>
      {feedback.isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
      {feedback.isError && <p className="text-sm text-red-600">You do not have permission to see the agent feedback.</p>}
      {feedback.data && <FeedbackPanel data={feedback.data} />}
      {feedback.data && <QuestionsLog />}
    </div>
  );
}
