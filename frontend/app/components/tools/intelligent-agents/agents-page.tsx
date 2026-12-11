import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { BookOpen, GraduationCap, Lightbulb, MessageSquareText, Pencil, Plus } from "lucide-react";
import { useAgentCatalog, useAgentFeedbackQuery } from "@/hooks/use-agents";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ART_BG } from "../tool-art";
import type { Agent } from "./agents";
import { AgentEditor } from "./agent-editor";
import { AgentAvatar } from "./agent-avatar";
import { AgentDemo } from "./agent-demo";
import { AgentChat } from "./agent-chat";
import { AgentFinder } from "./agent-finder";

const Label = ({ children }: { children: ReactNode }) => (
  <p className="mb-1 t-small font-medium uppercase tracking-wide text-muted-foreground">{children}</p>
);

function AgentCard({ a, i, onStart, onChat, onEdit }: { a: Agent; i: number; onStart: (a: Agent) => void; onChat: (a: Agent) => void; onEdit: (a: Agent) => void }) {
  // On leave, off sick or on study leave: the card says so instead of "Let's roll".
  const away = !!a.status && a.status !== "active" && a.status !== "retired";
  return (
    <Card className="flex flex-col gap-0 overflow-hidden p-0">
      <div className="aspect-[16/10]" style={{ background: ART_BG }} aria-hidden="true"><AgentAvatar agent={a} index={i} /></div>
      <div className="flex flex-1 flex-col gap-4 p-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="t-h3 font-semibold">{a.name}</h2>
            <p className="t-small text-muted-foreground">{a.role}</p>
          </div>
          <div className="flex items-center gap-2">
            {a.hidden && <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 t-small text-amber-900">Hidden</span>}
            {away && <span className="rounded-full border border-sky-300 bg-sky-50 px-2 py-0.5 t-small text-sky-900">Away</span>}
            {a.canEdit && <Button asChild variant="outline" size="sm" className="gap-1.5"><Link to={`/tools?tool=intelligent-agents&view=knowledge&agent=${a.id}`}><BookOpen className="size-3.5" />Knowledge</Link></Button>}
            {a.canEdit && <Button variant="outline" size="sm" className="gap-1.5" onClick={() => onEdit(a)}><Pencil className="size-3.5" />Edit</Button>}
          </div>
        </div>
        {a.trained && <div><Label>Trained for</Label><p className="t-small">{a.trained}</p></div>}
        {a.knowledge.length > 0 && <div>
          <Label>Knowledge and tools</Label>
          <div className="flex flex-wrap gap-1.5">{a.knowledge.map((k) => <span key={k} className="rounded-full border bg-muted px-2.5 py-0.5 t-small">{k}</span>)}</div>
        </div>}
        {a.limitation && <div>
          <Label>Limitations</Label>
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 t-small text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">{a.limitation}</p>
        </div>}
        {a.useWhen && <div><Label>Use when</Label><p className="t-small">{a.useWhen}</p></div>}
        {/* A live agent answers real questions ("Let's roll"); a sample agent plays a scripted conversation ("Let's go");
            the others stay "Building in Progress!" until they are built. */}
        {away
          ? <div className="mx-auto mt-auto w-full max-w-sm space-y-1 text-center">
              <Button variant="outline" disabled className="w-full">{a.statusLabel}</Button>
              {a.statusNote && <p className="t-small text-muted-foreground">{a.statusNote}</p>}
            </div>
          : a.live
          ? <Button onClick={() => onChat(a)} className="mx-auto mt-auto w-full max-w-sm">{a.buttonLabel || `Let’s roll, ${a.name}!`}</Button>
          : a.demo
            ? <Button onClick={() => onStart(a)} className="mx-auto mt-auto w-full max-w-sm">Let&apos;s go, {a.name}!</Button>
            : <Button variant="outline" disabled className="mx-auto mt-auto w-full max-w-sm">Building in Progress!</Button>}
      </div>
    </Card>
  );
}

export function AgentsPage({ agentId }: { agentId: string | null }) {
  const [demo, setDemo] = useState<Agent | null>(null);
  const [chat, setChat] = useState<Agent | null>(null);
  const [prefill, setPrefill] = useState("");
  // The "Which agent should I ask?" box can be closed; the choice is remembered on this device and a button brings it back.
  const [finder, setFinder] = useState(() => (typeof window === "undefined" ? true : window.localStorage.getItem("slim-agent-finder") !== "closed"));
  const showFinder = (open: boolean) => { setFinder(open); try { window.localStorage.setItem("slim-agent-finder", open ? "open" : "closed"); } catch { /* private mode: it just resets next visit */ } };
  // Ratings are only visible to people with the agents permission, admins and super admins (others get a 403 and see no button).
  const feedback = useAgentFeedbackQuery(true);
  const flagged = feedback.data?.byPath.filter((p) => p.flagged).length ?? 0;
  const { agents, canCreate, isLoading } = useAgentCatalog();
  // The editor: null = closed, "new" = adding, otherwise the agent being changed.
  const [editing, setEditing] = useState<Agent | "new" | null>(null);
  // Retired agents live in the Agents Academy, not on the main page.
  const shown = agents.filter((a) => a.status !== "retired" && (!agentId || a.id === agentId));
  return (
    <div className="space-y-4">
        <div className="flex flex-wrap justify-end gap-2">
          {!agentId && !finder && <Button variant="outline" className="gap-2" onClick={() => showFinder(true)}><Lightbulb className="size-4" />Find an agent</Button>}
          <Button asChild variant="outline" className="gap-2"><Link to="/tools?tool=intelligent-agents&view=academy"><GraduationCap className="size-4" />Agents Academy</Link></Button>
          {canCreate && <Button className="gap-2" onClick={() => setEditing("new")}><Plus className="size-4" />Add agent</Button>}
          {feedback.data && <Button asChild variant="outline" className="gap-2">
            <Link to="/tools?tool=intelligent-agents&view=feedback">
              <MessageSquareText className="size-4" />Agent feedback
              {flagged > 0 && <span className="rounded-full bg-rose-600 px-1.5 t-small font-medium text-white">{flagged}</span>}
            </Link>
          </Button>}
        </div>
      {!agentId && finder && agents.length > 0 && <AgentFinder agents={agents} onPick={(a, need) => { setPrefill(need); setChat(a); }} onClose={() => showFinder(false)} />}
      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {shown.map((a, i) => <AgentCard key={a.id} a={a} i={i} onStart={setDemo} onChat={(a) => { setPrefill(""); setChat(a); }} onEdit={setEditing} />)}
      </div>
      {!isLoading && shown.length === 0 && <p className="t-small text-muted-foreground">No agents to show yet.{canCreate ? " Use Add agent to create the first one." : ""}</p>}
      <AgentEditor open={editing !== null} agent={editing === "new" ? null : editing} usedColors={agents.map((a) => a.colorId)} onClose={() => setEditing(null)} />
      <AgentDemo agent={demo} onClose={() => setDemo(null)} />
      <AgentChat agent={chat} initial={prefill} onClose={() => setChat(null)} />
    </div>
  );
}
