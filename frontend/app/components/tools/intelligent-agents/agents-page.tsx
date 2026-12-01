import { useState, type ReactNode } from "react";
import { MessageSquareText, Pencil, Plus } from "lucide-react";
import { useAgentCatalog, useAgentFeedbackQuery } from "@/hooks/use-agents";
import { FeedbackPanel } from "./feedback-panel";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ART_BG } from "../tool-art";
import type { Agent } from "./agents";
import { AgentEditor } from "./agent-editor";
import { AgentAvatar } from "./agent-avatar";
import { AgentDemo } from "./agent-demo";

const Label = ({ children }: { children: ReactNode }) => (
  <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">{children}</p>
);

function AgentCard({ a, i, onStart, onEdit }: { a: Agent; i: number; onStart: (a: Agent) => void; onEdit: (a: Agent) => void }) {
  return (
    <Card className="flex flex-col gap-0 overflow-hidden p-0">
      <div className="aspect-[16/10]" style={{ background: ART_BG }} aria-hidden="true"><AgentAvatar agent={a} index={i} /></div>
      <div className="flex flex-1 flex-col gap-4 p-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold">{a.name}</h2>
            <p className="text-sm text-muted-foreground">{a.role}</p>
          </div>
          <div className="flex items-center gap-2">
            {a.hidden && <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs text-amber-900">Hidden</span>}
            {a.canEdit && <Button variant="outline" size="sm" className="gap-1.5" onClick={() => onEdit(a)}><Pencil className="size-3.5" />Edit</Button>}
          </div>
        </div>
        {a.trained && <div><Label>Trained for</Label><p className="text-sm">{a.trained}</p></div>}
        {a.knowledge.length > 0 && <div>
          <Label>Knowledge and tools</Label>
          <div className="flex flex-wrap gap-1.5">{a.knowledge.map((k) => <span key={k} className="rounded-full border bg-muted px-2.5 py-0.5 text-xs">{k}</span>)}</div>
        </div>}
        {a.limitation && <div>
          <Label>Limitations</Label>
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">{a.limitation}</p>
        </div>}
        {a.useWhen && <div><Label>Use when</Label><p className="text-sm">{a.useWhen}</p></div>}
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
  const { agents, canCreate, isLoading } = useAgentCatalog();
  // The editor: null = closed, "new" = adding, otherwise the agent being changed.
  const [editing, setEditing] = useState<Agent | "new" | null>(null);
  const shown = agents.filter((a) => !agentId || a.id === agentId);
  return (
    <div className="space-y-4">
      {(feedback.data || canCreate) && (
        <div className="flex flex-wrap justify-end gap-2">
          {canCreate && <Button className="gap-2" onClick={() => setEditing("new")}><Plus className="size-4" />Add agent</Button>}
          {feedback.data && <Button variant={showFeedback ? "default" : "outline"} className="gap-2" onClick={() => setShowFeedback((v) => !v)}>
            <MessageSquareText className="size-4" />Agent feedback
            {flagged > 0 && <span className="rounded-full bg-rose-600 px-1.5 text-[11px] font-medium text-white">{flagged}</span>}
          </Button>}
        </div>
      )}
      {showFeedback && feedback.data && <FeedbackPanel data={feedback.data} />}
      <div role="note" className="rounded-lg border-2 border-amber-400 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/30 dark:text-amber-200">
        <span className="font-semibold tracking-wide">SAMPLE PAGE.</span> This shows how the agents page will look. The agents below are proposals: names, scope and tools are still to be agreed, and none of them is live yet. Archie has a sample conversation you can try.
      </div>
      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {shown.map((a, i) => <AgentCard key={a.id} a={a} i={i} onStart={setDemo} onEdit={setEditing} />)}
      </div>
      {!isLoading && shown.length === 0 && <p className="text-sm text-muted-foreground">No agents to show yet.{canCreate ? " Use Add agent to create the first one." : ""}</p>}
      <AgentEditor open={editing !== null} agent={editing === "new" ? null : editing} usedColors={agents.map((a) => a.colorId)} onClose={() => setEditing(null)} />
      <AgentDemo agent={demo} onClose={() => setDemo(null)} />
    </div>
  );
}
