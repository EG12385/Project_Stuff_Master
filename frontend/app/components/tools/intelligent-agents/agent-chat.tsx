import { useEffect, useRef, useState } from "react";
import { Check, RotateCcw, Send, Star } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/provider/auth-context";
import { useAskAgent, useSendAgentFeedback, type AgentOutcome } from "@/hooks/use-agents";
import { ART_BG } from "../tool-art";
import { AgentAvatar, type Mood } from "./agent-avatar";
import type { Agent } from "./agents";

/* A REAL conversation with a live agent (today: Wheeler, the product guide). Every question goes to the server, where
   the safety steps run before and after the model: injection scan, numbered rules, a check of the answer, and an audit
   row. Nothing is sent anywhere by this window except the question; the rating at the end is the only other thing saved. */

interface Msg {
  from: "agent" | "user";
  text: string;
  outcome?: AgentOutcome;
  sources?: { id: string; name: string }[];
}

const MAX_CHARS = 600; // the same limit the server applies
const STARTERS = [
  "What is a VPBX and who is it for?",
  "Compare fibre with LTE backup",
  "What is the difference between Cloud PBX and SIP trunks?",
];

// How each kind of answer is shown. Anything that is not a normal answer is made clearly visible.
const NOTE: Partial<Record<AgentOutcome, string>> = {
  limited: "Part of this question is outside what I can do.",
  refused: "I can't help with that one.",
  handoff: "Please check this with a person.",
  blocked: "That message was not processed.",
  unsure: "I wasn't sure, so I did not guess.",
  error: "I couldn't answer just now.",
};

function RatingBox({ agent }: { agent: Agent }) {
  const send = useSendAgentFeedback();
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState("");
  const [sent, setSent] = useState(false);
  if (sent) {
    return <p className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 t-small text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200"><Check className="size-4" />Thank you. Your rating helps us know when to check or change {agent.name}.</p>;
  }
  return (
    <div className="space-y-2 rounded-lg border bg-muted/30 p-3">
      <p className="t-small font-medium">How helpful was {agent.name}?</p>
      <div className="flex gap-1" role="radiogroup" aria-label="Rating out of 5">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={stars === n} aria-label={`${n} out of 5`} onClick={() => setStars(n)}
            className="rounded p-0.5 text-amber-500 transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <Star className="size-6" fill={n <= stars ? "currentColor" : "none"} />
          </button>
        ))}
      </div>
      {stars > 0 && (
        <>
          <Textarea rows={2} value={comment} maxLength={500} onChange={(e) => setComment(e.target.value)} placeholder="What should we check or change? (optional)" />
          <Button size="sm" disabled={send.isPending}
            onClick={() => send.mutate({ agentId: agent.id, path: "chat", rating: stars, comment: comment.trim() || undefined, source: "live" }, {
              onSuccess: () => setSent(true),
              onError: () => toast.error("Could not save your rating. Please try again."),
            })}>
            {send.isPending ? "Sending…" : "Send rating"}
          </Button>
        </>
      )}
    </div>
  );
}

export function AgentChat({ agent, onClose, initial = "" }: { agent: Agent | null; onClose: () => void; initial?: string }) {
  const ask = useAskAgent();
  const { user } = useAuth();
  const firstName = (user?.name || "").trim().split(/\s+/)[0] || "there";
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [draft, setDraft] = useState("");
  const [mood, setMood] = useState<Mood>("idle");
  const [rating, setRating] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const [waited, setWaited] = useState(0);
  useEffect(() => {
    if (!ask.isPending) { setWaited(0); return; }
    const t = setInterval(() => setWaited((w) => w + 1), 1000);
    return () => clearInterval(t);
  }, [ask.isPending]);
  const answers = msgs.filter((m) => m.from === "agent").length;

  const reset = () => { setMsgs([]); setDraft(""); setMood("idle"); setRating(false); };
  useEffect(() => { if (!agent) reset(); else if (initial) setDraft(initial); }, [agent?.id]);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [msgs, ask.isPending, rating]);

  const send = (text: string) => {
    const q = text.trim();
    if (!agent || !q || ask.isPending) return;
    setMsgs((m) => [...m, { from: "user", text: q }]);
    setDraft("");
    setMood("thinking");
    ask.mutate({ agentId: agent.id, question: q }, {
      onSuccess: (r) => {
        setMsgs((m) => [...m, { from: "agent", text: r.message, outcome: r.outcome, sources: r.sources }]);
        setMood("talking");
        setTimeout(() => setMood("idle"), 1800);
      },
      onError: (e: any) => {
        const why = e?.response?.data?.message || "I couldn't answer just now. Please try again.";
        setMsgs((m) => [...m, { from: "agent", text: why, outcome: "error" }]);
        setMood("idle");
      },
    });
  };

  return (
    <Dialog open={!!agent} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[94vh] gap-0 overflow-y-auto bg-card p-0 sm:max-w-6xl">
        {agent && (
          <div className="grid md:grid-cols-[340px_1fr]">
            <div className="flex flex-col items-center justify-center gap-2 p-4" style={{ background: ART_BG }}>
              <div className="aspect-[16/10] w-full max-w-[340px]"><AgentAvatar agent={agent} mood={mood} gesture={null} index={1} /></div>
              <p className="t-small font-semibold text-white">{agent.name}</p>
              <p className="min-h-7 t-small text-white/70" aria-live="polite">{mood === "thinking" ? `${agent.name} is thinking hard…` : mood === "talking" ? `${agent.name} gave an answer` : agent.role}</p>
            </div>

            <div className="flex min-h-[600px] flex-col">
              <DialogHeader className="border-b p-4 text-left">
                <DialogTitle className="t-h1">{agent.buttonLabel || `Let’s roll, ${agent.name}!`}</DialogTitle>
                <DialogDescription>
                  {agent.readsClientData
                    ? `${agent.name} reviews one client at a time from the approved client data, on a local model that keeps client details on our server. You only see your own clients. It does not give prices or amounts, and it can make mistakes. ${agent.checkNote || "Check with a Solutions Architect before you talk to the client."} Your questions are recorded.`
                    : `${agent.name} answers from ${agent.id === "wheeler" ? "the Product Wheel" : "its approved knowledge"} only. It does not give prices, check coverage at an address or see client data, and it can make mistakes. ${agent.checkNote || "Check with a Solutions Architect before you tell a customer."} Your questions are recorded.`}
                </DialogDescription>
              </DialogHeader>

              <div className="max-h-[52vh] flex-1 space-y-4 overflow-y-auto p-5" aria-live="polite">
                {msgs.length === 0 && (
                  <div className="space-y-3">
                    <p className="t-body font-medium">{(agent.greeting?.trim() || "Hi {name}, I’m {agent}, how can I be of assistance?").replace(/\{name\}/gi, firstName).replace(/\{agent\}/gi, agent.name)}</p>
                    <p className="t-small text-muted-foreground">{agent.readsClientData ? (agent.readsWebsites ? "Start with the client ID (the billing account code), then your question. To compare with a reseller or client's website, add a link, for example: ICHA027 what does https://www.example.co.za offer that we do not bill yet? For a new prospect, give just the link and your question." : "Start with the client ID (the billing account code), then your question, for example: ICHA027 what add-ons would suit this client?") : "Ask me about a product, who it is for, or how two products differ. For example:"}</p>
                    <div className="flex flex-wrap gap-2">
                      {(agent.readsClientData || agent.id !== "wheeler" ? [] : STARTERS).map((s) => <Button key={s} variant="outline" size="sm" className="h-auto whitespace-normal py-1.5 text-left" onClick={() => send(s)}>{s}</Button>)}
                    </div>
                  </div>
                )}
                {msgs.map((m, i) => (
                  <div key={i} className={m.from === "user" ? "flex justify-end" : "flex justify-start"}>
                    <div className={`max-w-[94%] space-y-2 rounded-2xl px-5 py-3 t-body leading-relaxed ${m.from === "user" ? "rounded-br-sm bg-primary text-primary-foreground" : "rounded-bl-sm bg-muted"}`}>
                      {m.from === "agent" && m.outcome && NOTE[m.outcome] && (
                        <p className="t-small font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300">{NOTE[m.outcome]}</p>
                      )}
                      {m.from === "agent" && m.outcome === "answered" && (
                        <p className="flex items-center gap-1.5 t-small font-medium text-emerald-700 dark:text-emerald-300"><Check className="size-3.5" />{agent.name} gave an answer</p>
                      )}
                      <p className="whitespace-pre-line">{m.text}</p>
                      {!!m.sources?.length && (
                        <p className="t-small text-muted-foreground">{agent.id === "wheeler" ? "From the Product Wheel" : "From the knowledge"}: {m.sources.map((s) => s.name).join(", ")}</p>
                      )}
                    </div>
                  </div>
                ))}
                {ask.isPending && (
                  <div className="flex justify-start" aria-label={`${agent.name} is thinking`}>
                    <div className="flex items-center gap-3 rounded-2xl rounded-bl-sm bg-muted px-4 py-3 t-small text-muted-foreground">
                      <span className="flex items-center gap-1.5"><span className="ag-dot" /><span className="ag-dot" /><span className="ag-dot" /></span>
                      <span>{waited < 10 ? `${agent.name} is thinking hard…` : waited < 30 ? `${agent.name} is still working on it…` : `${agent.name} is taking a little longer than usual. Hang tight, an answer is on its way…`}</span>
                    </div>
                  </div>
                )}
                <div ref={endRef} />
              </div>

              <div className="space-y-3 border-t p-4">
                {rating && answers > 0 && <RatingBox agent={agent} />}
                <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); send(draft); }}>
                  <Textarea rows={2} value={draft} maxLength={MAX_CHARS} disabled={ask.isPending} className="resize-none"
                    placeholder={agent.readsClientData ? "Client ID first, then your question…" : agent.id === "wheeler" ? `Ask ${agent.name} about a product…` : `Ask ${agent.name} a question…`} aria-label={`Your question for ${agent.name}`}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(draft); } }} />
                  <Button type="submit" className="gap-1.5" disabled={ask.isPending || !draft.trim()}><Send className="size-4" />Send</Button>
                </form>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="t-small text-muted-foreground">{draft.length}/{MAX_CHARS}. Please leave out client names, e-mail addresses and phone numbers.</p>
                  <div className="flex gap-2">
                    {answers > 0 && !rating && <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setRating(true)}><Star className="size-4" />Rate this chat</Button>}
                    {msgs.length > 0 && <Button variant="outline" size="sm" className="gap-1.5" onClick={reset}><RotateCcw className="size-4" />Start again</Button>}
                    <Button size="sm" onClick={onClose}>Close</Button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
