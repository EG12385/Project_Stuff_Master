import { Link } from "react-router";
import { ArrowLeft } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useAgentCatalog, useAgentFeedbackQuery, useAgentRunsQuery, useAgentSwotQuery, type AgentOutcome } from "@/hooks/use-agents";
import { FeedbackPanel } from "./feedback-panel";
import { SwotBoard } from "./swot-board";

/* Agent feedback, on its own page. Pick an agent in the dropdown at the top of the Tools page:
   - All agents: the Agent SWOT for the agents together, and one summary line per agent
   - One agent: that agent's SWOT, then its ratings, progress, change log, comments and the questions it was asked */

const OUTCOME: Record<AgentOutcome, { label: string; cls: string }> = {
  answered: { label: "Answered", cls: "border-emerald-300 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200" },
  limited: { label: "Answered with a limit", cls: "border-sky-300 bg-sky-50 text-sky-900 dark:bg-sky-950/30 dark:text-sky-200" },
  refused: { label: "Refused by a rule", cls: "border-amber-300 bg-amber-50 text-amber-900 dark:bg-amber-950/30 dark:text-amber-200" },
  handoff: { label: "Handed to a person", cls: "border-amber-300 bg-amber-50 text-amber-900 dark:bg-amber-950/30 dark:text-amber-200" },
  blocked: { label: "Blocked (injection)", cls: "border-rose-300 bg-rose-50 text-rose-900 dark:bg-rose-950/30 dark:text-rose-200" },
  unsure: { label: "Failed a check", cls: "border-rose-300 bg-rose-50 text-rose-900 dark:bg-rose-950/30 dark:text-rose-200" },
  error: { label: "Error", cls: "border-rose-300 bg-rose-50 text-rose-900 dark:bg-rose-950/30 dark:text-rose-200" },
  unavailable: { label: "Agent away", cls: "border-slate-300 bg-slate-50 text-slate-900 dark:bg-slate-950/30 dark:text-slate-200" },
};
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const FEEDBACK_URL = "/tools?tool=intelligent-agents&view=feedback";

function QuestionsLog({ agentId }: { agentId?: string }) {
  const runs = useAgentRunsQuery(true);
  const { agents } = useAgentCatalog();
  const name = (id: string) => agents.find((a) => a.id === id)?.name ?? id;
  if (runs.isLoading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (!runs.data) return null;
  const rows = runs.data.runs.filter((r) => !agentId || r.agentId === agentId);
  const counts = runs.data.byOutcome.filter((o) => !agentId || o.agentId === agentId);
  const total = counts.reduce((n, o) => n + o.count, 0);
  const watch = counts.filter((o) => o.outcome === "blocked" || o.outcome === "unsure" || o.outcome === "error").reduce((n, o) => n + o.count, 0);
  return (
    <section className="space-y-3">
      <div>
        <h3 className="text-lg font-semibold">Questions log</h3>
        <p className="text-sm text-muted-foreground">
          Every question {agentId ? "this agent was" : "a live agent was"} asked, and what it did. Personal details in the question are masked. {total} so far{watch > 0 ? `, ${watch} blocked, failed a check or errored (worth a look)` : ""}. Showing the latest 100.
        </p>
      </div>
      {rows.length === 0 ? <p className="text-sm text-muted-foreground">No questions yet.</p> : (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th className="px-3 py-2 font-medium">When</th>{!agentId && <th className="px-3 py-2 font-medium">Agent</th>}<th className="px-3 py-2 font-medium">Asked by</th>
                <th className="px-3 py-2 font-medium">Question</th><th className="px-3 py-2 font-medium">What happened</th><th className="px-3 py-2 font-medium">Answer shown</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const o = OUTCOME[r.outcome] ?? OUTCOME.error;
                return (
                  <tr key={r.id} className="border-b align-top last:border-0">
                    <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">{when(r.at)}</td>
                    {!agentId && <td className="px-3 py-2">{name(r.agentId)}</td>}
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

/* One line per agent on the "All agents" view, each opening that agent's own feedback. */
function AgentSummary() {
  const swot = useAgentSwotQuery(true);
  if (!swot.data) return null;
  return (
    <section className="space-y-3">
      <div>
        <h3 className="text-lg font-semibold">Each agent</h3>
        <p className="text-xs text-muted-foreground">Last {swot.data.windowDays} days. Open an agent for its own SWOT, ratings and questions.</p>
      </div>
      <div className="overflow-x-auto rounded-lg border bg-card">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left text-xs text-muted-foreground">
              <th className="px-3 py-2 font-medium">Agent</th><th className="px-3 py-2 font-medium">Status</th><th className="px-3 py-2 text-right font-medium">Rating</th>
              <th className="px-3 py-2 text-right font-medium">Live questions</th><th className="px-3 py-2 text-right font-medium">Strengths</th><th className="px-3 py-2 text-right font-medium">Weaknesses</th><th />
            </tr>
          </thead>
          <tbody>
            {swot.data.agents.map((a) => (
              <tr key={a.id} className="border-b last:border-0">
                <td className="px-3 py-2"><span className="font-medium">{a.name}</span> <span className="text-muted-foreground">{a.role}</span></td>
                <td className="px-3 py-2">{a.live ? <Badge variant="outline" className="border-emerald-300 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200">Live</Badge> : <span className="text-muted-foreground">Not live</span>}</td>
                <td className="px-3 py-2 text-right tabular-nums">{a.stats.ratings.count ? `${a.stats.ratings.avg} (${a.stats.ratings.count})` : "-"}</td>
                <td className="px-3 py-2 text-right tabular-nums">{a.stats.runs.total || "-"}</td>
                <td className="px-3 py-2 text-right tabular-nums">{a.auto.S.length + a.notes.filter((n) => n.quadrant === "S").length}</td>
                <td className="px-3 py-2 text-right tabular-nums">{a.auto.W.length + a.notes.filter((n) => n.quadrant === "W").length}</td>
                <td className="px-3 py-2 text-right"><Link className="text-primary underline-offset-2 hover:underline" to={`${FEEDBACK_URL}&agent=${a.id}`}>Open</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function FeedbackPage({ agentId }: { agentId: string | null }) {
  const feedback = useAgentFeedbackQuery(true);
  const swot = useAgentSwotQuery(!!feedback.data);
  const { agents } = useAgentCatalog();
  const agent = agentId ? agents.find((a) => a.id === agentId) : undefined;
  const block = agentId ? swot.data?.agents.find((a) => a.id === agentId) : swot.data?.all;
  return (
    <div className="space-y-6">
      <div>
        <Link to="/tools?tool=intelligent-agents" className="mb-1 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Back to the agents
        </Link>
        <h2 className="text-xl font-semibold">{agent ? `${agent.name}: feedback` : "Agent feedback"}</h2>
        <p className="text-sm text-muted-foreground">{agent ? `${agent.name}, ${agent.role}. Pick another agent, or All agents, in the dropdown above.` : "All agents together. Pick one agent in the dropdown above to see only its feedback."}</p>
      </div>
      {feedback.isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
      {feedback.isError && <p className="text-sm text-red-600">You do not have permission to see the agent feedback.</p>}
      {block && <SwotBoard key={agentId ?? "all"} agentId={agentId ?? "all"} title={agent ? `${agent.name} SWOT` : "Agent SWOT, all agents together"} block={block} />}
      {feedback.data && !agentId && <AgentSummary />}
      {feedback.data && <FeedbackPanel data={feedback.data} agentId={agentId ?? undefined} />}
      {feedback.data && <QuestionsLog agentId={agentId ?? undefined} />}
    </div>
  );
}
