import { useState, type ReactNode } from "react";
import { MessageSquareText } from "lucide-react";
import { useAgentFeedbackQuery } from "@/hooks/use-agents";
import { FeedbackPanel } from "./feedback-panel";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ART_BG } from "../tool-art";
import { AGENTS, type Agent } from "./agents";
import { AgentAvatar } from "./agent-avatar";
import { AgentDemo } from "./agent-demo";

const Label = ({ children }: { children: ReactNode }) => (
  <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">{children}</p>
);

function AgentCard({ a, i, onStart }: { a: Agent; i: number; onStart: (a: Agent) => void }) {
  return (
    <Card className="flex flex-col gap-0 overflow-hidden p-0">
      <div className="aspect-[16/10]" style={{ background: ART_BG }} aria-hidden="true"><AgentAvatar agent={a} index={i} /></div>
      <div className="flex flex-1 flex-col gap-4 p-5">
        <div>
          <h2 className="text-lg font-semibold">{a.name}</h2>
          <p className="text-sm text-muted-foreground">{a.role}</p>
        </div>
        <div><Label>Trained for</Label><p className="text-sm">{a.trained}</p></div>
        <div>
          <Label>Knowledge and tools</Label>
          <div className="flex flex-wrap gap-1.5">{a.knowledge.map((k) => <span key={k} className="rounded-full border bg-muted px-2.5 py-0.5 text-xs">{k}</span>)}</div>
        </div>
        <div>
          <Label>Limitations</Label>
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">{a.limitation}</p>
        </div>
        <div><Label>Use when</Label><p className="text-sm">{a.useWhen}</p></div>
        {/* Only the demo agent can be tried; the others stay "Planning in Progress!" and later become "Let's go, <name>!". */}
        {a.demo
          ? <Button onClick={() => onStart(a)} className="mx-auto mt-auto w-full max-w-sm">Let&apos;s go, {a.name}!</Button>
          : <Button variant="outline" disabled className="mx-auto mt-auto w-full max-w-sm">Planning in Progress!</Button>}
      </div>
    </Card>
  );
}

export function AgentsPage({ agentId }: { agentId: string | null }) {
  const [demo, setDemo] = useState<Agent | null>(null);
  const [showFeedback, setShowFeedback] = useState(false);
  // Ratings are only visible to people with the agents permission, admins and super admins (others get a 403 and see no button).
  const feedback = useAgentFeedbackQuery(true);
  const flagged = feedback.data?.byPath.filter((p) => p.flagged).length ?? 0;
  const shown = AGENTS.filter((a) => !agentId || a.id === agentId);
  return (
    <div className="space-y-4">
      {feedback.data && (
        <div className="flex justify-end">
          <Button variant={showFeedback ? "default" : "outline"} className="gap-2" onClick={() => setShowFeedback((v) => !v)}>
            <MessageSquareText className="size-4" />Agent feedback
            {flagged > 0 && <span className="rounded-full bg-rose-600 px-1.5 text-[11px] font-medium text-white">{flagged}</span>}
          </Button>
        </div>
      )}
      {showFeedback && feedback.data && <FeedbackPanel data={feedback.data} />}
      <div role="note" className="rounded-lg border-2 border-amber-400 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/30 dark:text-amber-200">
        <span className="font-semibold tracking-wide">SAMPLE PAGE.</span> This shows how the agents page will look. The agents below are proposals: names, scope and tools are still to be agreed, and none of them is live yet. Archie has a sample conversation you can try.
      </div>
      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {shown.map((a, i) => <AgentCard key={a.id} a={a} i={i} onStart={setDemo} />)}
      </div>
      <AgentDemo agent={demo} onClose={() => setDemo(null)} />
    </div>
  );
}
