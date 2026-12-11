import { useState } from "react";
import { Lightbulb, Search, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { useSuggestAgent, type AgentSuggestReply } from "@/hooks/use-agents";
import { colorOf } from "@/lib/palette";
import type { Agent } from "./agents";

/* "Which agent should I ask?" A person describes what they need in their own words. The server ranks the agents against
   what each card says (no language model, nothing stored) and returns the best one to three with a reason. Picking one
   opens that agent's chat with the words already filled in, so the person can still read and edit them before sending. */

const MAX = 600;
const EXAMPLES = [
  "A client says their internet is down and I need the next step",
  "What does Delayed mean on the Operations page?",
  "I am preparing a review for a reseller and want growth ideas",
];

export function AgentFinder({ agents, onPick, onClose }: { agents: Agent[]; onPick: (agent: Agent, need: string) => void; onClose: () => void }) {
  const [need, setNeed] = useState("");
  const [reply, setReply] = useState<AgentSuggestReply | null>(null);
  const suggest = useSuggestAgent();
  const find = (text: string) => {
    const t = text.trim();
    if (t.length < 4 || suggest.isPending) return;
    suggest.mutate(t, {
      onSuccess: setReply,
      onError: (e: any) => { setReply(null); toast.error(e?.response?.data?.message || "Could not look for an agent. Please try again."); },
    });
  };
  return (
    <Card className="relative space-y-3 p-5">
      <Button type="button" variant="ghost" size="icon" className="absolute right-2 top-2 size-8" onClick={onClose} aria-label="Close the agent finder" title="Close (you can bring it back with Find an agent)"><X className="size-4" /></Button>
      <div className="flex items-start gap-3 pr-8">
        <span className="mt-0.5 rounded-full bg-primary/10 p-2 text-primary"><Lightbulb className="size-5" aria-hidden /></span>
        <div>
          <h2 className="t-h3 font-semibold">Not sure which agent to ask?</h2>
          <p className="t-small text-muted-foreground">Describe what you need help with. We suggest the agent best trained for it, and you choose.</p>
        </div>
      </div>
      <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); find(need); }}>
        <Textarea rows={3} maxLength={MAX} value={need} onChange={(e) => { setNeed(e.target.value); if (reply) setReply(null); }} aria-label="What do you need help with?"
          placeholder="For example: a client says their internet is down and I need to know the next step…" />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="t-small text-muted-foreground">{need.length}/{MAX}. Please leave out client names, e-mail addresses and phone numbers.</p>
          <Button type="submit" className="gap-1.5" disabled={need.trim().length < 4 || suggest.isPending}><Search className="size-4" />{suggest.isPending ? "Looking…" : "Find the right agent"}</Button>
        </div>
        {!reply && !need && <div className="flex flex-wrap gap-2">{EXAMPLES.map((x) => <Button key={x} type="button" variant="outline" size="sm" className="h-auto whitespace-normal py-1.5 text-left" onClick={() => { setNeed(x); find(x); }}>{x}</Button>)}</div>}
      </form>

      {reply && !reply.ok && <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 t-small text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">{reply.message}</p>}
      {reply?.ok && reply.none && <p className="rounded-lg border bg-muted/40 px-3 py-2 t-small">No agent fits that yet. Try describing it differently, or ask your manager.</p>}
      {reply?.ok && !!reply.picks?.length && (
        <div className="grid gap-3 md:grid-cols-3" aria-live="polite">
          {reply.picks.map((p) => {
            const agent = agents.find((a) => a.id === p.id);
            const c = colorOf(p.colorId);
            return (
              <div key={p.id} className="flex flex-col gap-2 rounded-xl border p-4" style={{ borderTop: `4px solid ${c.color}` }}>
                <div className="flex items-start justify-between gap-2">
                  <div><p className="t-h3 font-semibold">{p.name}</p><p className="t-small text-muted-foreground">{p.role}</p></div>
                  <span className="shrink-0 whitespace-nowrap rounded-full border bg-muted px-2 py-0.5 t-small font-medium">{p.fit}</span>
                </div>
                <p className="t-small">{p.reason}</p>
                {p.readsClientData && <p className="t-small text-muted-foreground">Works one client at a time: start with the client ID.</p>}
                {p.note && <p className="t-small text-muted-foreground">{p.note}</p>}
                <Button className="mt-auto" disabled={!p.available || !agent?.live} onClick={() => agent && onPick(agent, need.trim())}>
                  {p.available ? `Ask ${p.name}` : "Not available yet"}
                </Button>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
