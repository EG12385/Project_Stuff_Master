import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { ArrowLeft, Pencil } from "lucide-react";
import { useAgentCatalog } from "@/hooks/use-agents";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { Agent } from "./agents";
import { AgentEditor } from "./agent-editor";

/* The Agents Academy: where every agent is, from the day it joins to the day it retires.
     Joiners  agents still being built and trained (not published yet)
     Agents   agents that are published, whether working or temporarily away
     Retired  agents that were permanently removed, with the date and the reason
   Retired agents are never deleted: their ratings, change log and questions log keep their meaning. */
const date = (d?: string | null) => (d ? new Date(d).toLocaleDateString("en-ZA", { day: "numeric", month: "long", year: "numeric" }) : "");

function Row({ a, line, onEdit }: { a: Agent; line: ReactNode; onEdit?: (a: Agent) => void }) {
  return (
    <Card className="flex flex-row items-center gap-4 p-4">
      <span className="size-10 shrink-0 rounded-full" style={{ background: a.color }} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{a.name} <span className="font-normal text-muted-foreground">· {a.role}</span></p>
        <p className="text-sm text-muted-foreground">{line}</p>
      </div>
      {a.canEdit && onEdit && <Button variant="outline" size="sm" className="gap-1.5" onClick={() => onEdit(a)}><Pencil className="size-3.5" />Edit</Button>}
    </Card>
  );
}

function Section({ title, blurb, empty, children, count }: { title: string; blurb: string; empty: string; children: ReactNode; count: number }) {
  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-lg font-semibold">{title} <span className="text-sm font-normal text-muted-foreground">({count})</span></h2>
        <p className="text-sm text-muted-foreground">{blurb}</p>
      </div>
      {count === 0 ? <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">{empty}</p> : <div className="grid gap-3 lg:grid-cols-2">{children}</div>}
    </section>
  );
}

export function AgentsAcademyPage() {
  const { agents, isAdmin, isLoading } = useAgentCatalog();
  const [editing, setEditing] = useState<Agent | null>(null);
  const retired = agents.filter((a) => a.status === "retired");
  const joiners = agents.filter((a) => a.status !== "retired" && !a.published);
  const working = agents.filter((a) => a.status !== "retired" && a.published);

  return (
    <div className="space-y-8">
      <Button asChild variant="outline" className="gap-2"><Link to="/tools?tool=intelligent-agents"><ArrowLeft className="size-4" />Back to the agents</Link></Button>
      {isLoading && <p className="text-sm text-muted-foreground">Loading...</p>}

      <Section title="Joiners" count={joiners.length} blurb="New agents still being built and trained. They cannot answer questions until an admin publishes them." empty="No agents are in training right now.">
        {joiners.map((a) => <Row key={a.id} a={a} onEdit={setEditing} line={`In training since ${date(a.createdAt)}${a.createdByName ? `, built by ${a.createdByName}` : ""}`} />)}
      </Section>

      <Section title="Agents" count={working.length} blurb="Published agents. One that is on leave, off sick or on study leave is still an agent; it is just away for now." empty="No agent is published yet.">
        {working.map((a) => <Row key={a.id} a={a} onEdit={setEditing} line={a.status && a.status !== "active" ? `${a.statusLabel}${a.statusNote ? ` ${a.statusNote}` : ""}` : "Working"} />)}
      </Section>

      <Section title="Retired" count={retired.length} blurb="Agents that were permanently removed. Their ratings and history are kept." empty="No agent has retired yet.">
        {retired.map((a) => <Row key={a.id} a={a} onEdit={isAdmin ? setEditing : undefined} line={`Retired ${date(a.retiredAt)}${a.retiredReason ? `. ${a.retiredReason}` : ""}`} />)}
      </Section>

      <AgentEditor open={editing !== null} agent={editing} usedColors={agents.map((a) => a.colorId)} isAdmin={isAdmin} onClose={() => setEditing(null)} />
    </div>
  );
}
