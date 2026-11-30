import { useEffect, useRef, useState } from "react";
import { Check, Copy, Mail, RotateCcw, Star } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/provider/auth-context";
import { useProductWheelQuery } from "@/hooks/use-product-wheel";
import { useSendAgentFeedback } from "@/hooks/use-agents";
import { ART_BG } from "../tool-art";
import { AgentAvatar, type Gesture, type Mood } from "./agent-avatar";
import type { Agent } from "./agents";
import type { WheelData, WheelProduct } from "../product-wheel/types";

/* A SAMPLE conversation with Archie. Nothing here is live AI: the replies are scripted to show how an agent
   will feel to use. Three starting points: the Solutions Architect's "Small office replacing an old phone
   system" scenario, and two customer needs from the Product Wheel (products are read live from the wheel).
   Every path asks a follow-up question, gives a suggestion, offers to help draft an email to a Solutions
   Architect (the human in the loop), ends with a high-five and asks for a rating. Nothing is sent
   automatically: the email only opens as a draft, and the rating is the only thing saved. */

type Path = "phone-system" | "backup-connection" | "data-protection";
type Stage = "first" | "second" | "mail" | "done";

interface Recommendation {
  core: { name: string; why: string }[]; optional: { name: string; why: string }[]; checks: string[];
  coreTitle?: string; checksTitle?: string;
}
interface Draft { subject: string; body: string; href: string }
interface Msg { from: "agent" | "user"; text?: string; rec?: Recommendation; draft?: Draft }
interface Ctx { path: Path; topic: string; answer: string; products: string[] }

// ---- sample replies -----------------------------------------------------------------------------
const PHONE = {
  first: "A small office with an old phone system and high call bills.",
  shaky: "The internet drops a few times a week.", solid: "The internet is very reliable.",
};
const WHEEL_PREFIX = "Product Wheel: ";
const BACKUP = { need: "Needs a backup connection", q: ["Yes, fibre is available at the site.", "No, there is no fibre at the site."] };
const DATA = { need: "Worried about data loss or ransomware", q: ["A few hours at most.", "A day or two would be manageable."] };
const MAIL = ["Yes, please draft the email.", "No thanks, I will take it from here."];

// ---- recommendations ----------------------------------------------------------------------------
const phoneRec = (shaky: boolean): Recommendation => ({
  core: [
    { name: "VPBX Cloud PBX", why: "Cloud-hosted phone system with no PBX box to buy or maintain, plus menus, ring groups and voicemail-to-email." },
    { name: "Voice Lines & SIP Trunks", why: "Every phone system needs voice lines. Existing numbers can be kept through number porting." },
  ],
  optional: shaky ? [{ name: "Business Fibre (FTTB)", why: "If the office internet is not stable enough to carry business calls, a dedicated fibre link is the natural first step." }] : [],
  checks: [
    "Start number porting through the ICTNinja portal.",
    ...(shaky ? ["Request a fibre feasibility check for the office address."] : ["Check the office internet is still good enough for calls at busy times."]),
    "Confirm which handsets will work with the platform you choose.",
  ],
});

// Products come from the Product Wheel itself, found by name, so the descriptions always match the wheel.
function wheelRec(wheel: WheelData, core: [string, string][], optional: [string, string][]): Recommendation {
  const all = new Map(wheel.categories.flatMap((c) => c.products.map((p) => [p.name, p] as const)));
  const pick = (list: [string, string][]) => list.flatMap(([name, role]) => {
    const p: WheelProduct | undefined = all.get(name);
    return p ? [{ name: p.name, why: `${role} ${p.what}`.trim(), help: p.help }] : [];
  });
  const c = pick(core), o = pick(optional);
  return {
    coreTitle: "Products on the Product Wheel",
    core: c.map(({ name, why }) => ({ name, why })),
    optional: o.map(({ name, why }) => ({ name, why })),
    checksTitle: "Next steps",
    checks: [...new Set([...c, ...o].map((p) => p.help).filter(Boolean))].slice(0, 3),
  };
}

const backupRec = (wheel: WheelData, fibre: boolean) => fibre
  ? wheelRec(wheel, [["Business Fibre (FTTB)", "Main link."], ["LTE & 5G", "Backup link."]], [["Microwave Links", "A second wireless option."]])
  : wheelRec(wheel, [["Microwave Links", "Main link."], ["LTE & 5G", "Backup link."]], []);
const dataRec = (wheel: WheelData, hours: boolean) => hours
  ? wheelRec(wheel, [["Business Continuity & Disaster Recovery", "Gets the business running again fast."], ["StorVault Backup", "Keeps the data safe."]], [["Firewall as a Service", "Helps stop an attack in the first place."]])
  : wheelRec(wheel, [["StorVault Backup", "Keeps the data safe."], ["Firewall as a Service", "Helps stop an attack in the first place."]], [["Business Continuity & Disaster Recovery", "Worth adding if downtime becomes more costly."]]);

// ---- the draft email (same wording as "Ask a Solutions Architect") ------------------------------
function draftEmail(ctx: Ctx, me: string, to: string): Draft {
  const subject = `SLiM Solutions Architect question: ${ctx.topic}`;
  const body = [
    "Good day,", "",
    "I have a question about the following customer scenario viewed on SLiM:", "",
    `Scenario: ${ctx.topic} (sample conversation with Archie)`,
    ...(me ? [`Asked by: ${me}`] : []),
    "", "Please assist me with my query:",
    `Archie suggested ${ctx.products.join(", ")} for a customer (${ctx.answer}) Could you please confirm this is the right solution before I quote?`, "",
    "Thank you for your assistance, your valued feedback is appreciated.", "",
    "Kind regards",
    ...(me ? [me] : []),
  ].join("\n");
  return { subject, body, href: `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}` };
}

/* ---- rating: five stars and an optional note, saved so the team knows when to check or change an agent ---- */
function RatingBox({ agent, path }: { agent: Agent; path: Path }) {
  const send = useSendAgentFeedback();
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState("");
  const [sent, setSent] = useState(false);
  if (sent) {
    return <p className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200"><Check className="size-4" />Thank you. Your rating helps us know when to check or change {agent.name}.</p>;
  }
  return (
    <div className="space-y-2 rounded-lg border bg-muted/30 p-3">
      <p className="text-sm font-medium">How helpful was {agent.name}?</p>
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
          <Textarea rows={2} value={comment} maxLength={500} onChange={(e) => setComment(e.target.value)}
            placeholder="What should we check or change? (optional)" />
          <Button size="sm" disabled={send.isPending}
            onClick={() => send.mutate({ agentId: agent.id, path, rating: stars, comment: comment.trim() || undefined }, {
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

export function AgentDemo({ agent, onClose }: { agent: Agent | null; onClose: () => void }) {
  const { user } = useAuth();
  const me = user?.name ?? "";
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [choices, setChoices] = useState<string[] | null>(null);
  const [mood, setMood] = useState<Mood>("idle");
  const [gesture, setGesture] = useState<Gesture>(null);
  const [finished, setFinished] = useState(false);
  const [path, setPath] = useState<Path>("phone-system");
  const timers = useRef<number[]>([]);
  const endRef = useRef<HTMLDivElement | null>(null);
  const stage = useRef<Stage>("first");
  const ctx = useRef<Ctx>({ path: "phone-system", topic: "", answer: "", products: [] });
  const wheel = useProductWheelQuery(!!agent);
  const wheelRef = useRef<WheelData | undefined>(undefined);
  wheelRef.current = wheel.data;

  const later = (ms: number, fn: () => void) => {
    const reduced = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    timers.current.push(window.setTimeout(fn, reduced ? 0 : ms));
  };
  const clearTimers = () => { timers.current.forEach(window.clearTimeout); timers.current = []; };

  // The agent "thinks" (tiles hop, eyes scan), then "talks" (headset glows) while its message appears.
  const agentSays = (msg: Msg, thinkMs: number, then?: () => void) => {
    setMood("thinking");
    later(thinkMs, () => {
      setMood("talking");
      setMsgs((m) => [...m, msg]);
      later(1000, () => { setMood("idle"); then?.(); });
    });
  };

  // The agent celebrates: a bounce, a smile, sparkles and a thumbs-up (start) or a bigger high-five (end).
  const cheer = (g: Exclude<Gesture, null>, ms: number, then?: () => void) => {
    setMood("cheer"); setGesture(g);
    later(ms, () => { setMood("idle"); setGesture(null); then?.(); });
  };

  const firstChoices = () => {
    const needs = wheelRef.current?.needs ?? [];
    return [PHONE.first, ...[BACKUP.need, DATA.need].filter((n) => needs.some((x) => x.label === n)).map((n) => WHEEL_PREFIX + n)];
  };

  const start = () => {
    clearTimers();
    stage.current = "first";
    setMsgs([]); setChoices(null); setFinished(false); setMood("idle"); setGesture(null);
    // "Let's go!": Archie bounces and gives a thumbs-up, then says hello.
    later(150, () => cheer("thumbs", 2000, () =>
      later(200, () => agentSays({ from: "agent", text: "Good day, I'm Archie. Tell me about the customer you are working with." }, 800, () => setChoices(firstChoices())))));
  };

  // The end: Archie offers to help with the human step (an email to a Solutions Architect).
  const offerMail = () => {
    stage.current = "mail";
    agentSays({ from: "agent", text: "Before you quote, a Solutions Architect needs to confirm this. Would you like me to help you draft an email to them?" }, 900, () => setChoices(MAIL));
  };
  const finish = () => {
    stage.current = "done";
    setFinished(true);
    cheer("highfive", 3600);
  };

  const pick = (choice: string) => {
    setChoices(null);
    setMsgs((m) => [...m, { from: "user", text: choice }]);
    const w = wheelRef.current;

    if (stage.current === "first") {
      stage.current = "second";
      if (choice === PHONE.first) {
        ctx.current = { path: "phone-system", topic: "Small office replacing an old phone system", answer: "", products: [] };
        setPath("phone-system");
        agentSays({ from: "agent", text: "Thank you. That sounds like our “Small office replacing an old phone system” scenario. One quick question: how reliable is the internet at the office?" }, 1300, () => setChoices([PHONE.shaky, PHONE.solid]));
      } else if (choice === WHEEL_PREFIX + BACKUP.need) {
        ctx.current = { path: "backup-connection", topic: "Backup connection for a customer", answer: "", products: [] };
        setPath("backup-connection");
        agentSays({ from: "agent", text: "That is one of the customer needs on our Product Wheel. To suggest the right backup, one quick question: is fibre already available at the customer's site?" }, 1300, () => setChoices(BACKUP.q));
      } else {
        ctx.current = { path: "data-protection", topic: "Data protection for a customer", answer: "", products: [] };
        setPath("data-protection");
        agentSays({ from: "agent", text: "That is one of the customer needs on our Product Wheel. One quick question: how long could the business afford to be offline after an attack?" }, 1300, () => setChoices(DATA.q));
      }
      return;
    }

    if (stage.current === "second") {
      const c = ctx.current;
      let rec: Recommendation | null = null;
      if (c.path === "phone-system") { rec = phoneRec(choice === PHONE.shaky); c.answer = choice === PHONE.shaky ? "the internet drops a few times a week." : "the internet is very reliable."; }
      else if (w && c.path === "backup-connection") { const fibre = choice === BACKUP.q[0]; rec = backupRec(w, fibre); c.answer = fibre ? "fibre is available at the site." : "there is no fibre at the site."; }
      else if (w) { const hours = choice === DATA.q[0]; rec = dataRec(w, hours); c.answer = hours ? "it can be offline for a few hours at most." : "it can manage a day or two offline."; }
      c.products = rec ? [...rec.core, ...rec.optional].map((p) => p.name) : [];
      agentSays({ from: "agent", text: "Here is a good starting point for your conversation with the customer:", rec: rec ?? undefined }, 1800, offerMail);
      return;
    }

    if (stage.current === "mail") {
      if (choice === MAIL[0]) {
        const to = wheelRef.current?.contact?.crm.sendTo || wheelRef.current?.contact?.crm.email || "";
        agentSays({ from: "agent", text: "Here is a draft. Check it, and when you are happy, open it in your email app and press Send. Nothing is sent until you do.", draft: draftEmail(ctx.current, me, to) }, 1500, finish);
      } else {
        agentSays({ from: "agent", text: "No problem. Remember to confirm with a solutions architect or product specialist before you quote the customer." }, 900, finish);
      }
    }
  };

  useEffect(() => {
    if (agent) start(); else { clearTimers(); setMsgs([]); setChoices(null); setFinished(false); setMood("idle"); setGesture(null); }
    return clearTimers;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agent?.id]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [msgs, choices, mood, finished]);

  const highFive = mood === "cheer" && gesture === "highfive";

  return (
    <Dialog open={!!agent} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[94vh] gap-0 overflow-y-auto bg-card p-0 sm:max-w-4xl">
        {agent && (
          <div className="grid md:grid-cols-[260px_1fr]">
            <div className="flex flex-col items-center justify-center gap-2 p-4" style={{ background: ART_BG }}>
              <div className="aspect-[16/10] w-full max-w-[260px]"><AgentAvatar agent={agent} mood={mood} gesture={gesture} index={1} /></div>
              <p className="text-sm font-semibold text-white">{agent.name}</p>
              <p className="min-h-7 text-xs text-white/70" aria-live="polite">
                {highFive ? <span className="ag-pop rounded-full bg-amber-300 px-3 py-1 text-sm font-bold text-amber-950">High five!</span>
                  : mood === "cheer" ? "Let’s go!" : mood === "thinking" ? "Thinking…" : mood === "talking" ? "Answering…" : agent.role}
              </p>
            </div>

            <div className="flex min-h-[420px] flex-col">
              <DialogHeader className="border-b p-4 text-left">
                <DialogTitle className="text-xl">Let&apos;s go, {agent.name}!</DialogTitle>
                <DialogDescription>
                  <span className="font-semibold tracking-wide text-amber-700 dark:text-amber-300">SAMPLE CONVERSATION.</span> Scripted to show how an agent will feel to use. It is not live AI, and nothing is sent unless you open the draft email and send it yourself.
                </DialogDescription>
              </DialogHeader>

              <div className="max-h-[44vh] flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
                {msgs.map((m, i) => (
                  <div key={i} className={m.from === "user" ? "flex justify-end" : "flex justify-start"}>
                    <div className={`max-w-[92%] space-y-3 rounded-2xl px-4 py-2.5 text-sm ${m.from === "user" ? "rounded-br-sm bg-primary text-primary-foreground" : "rounded-bl-sm bg-muted"}`}>
                      {m.text && <p>{m.text}</p>}
                      {m.rec && (
                        <div className="space-y-3 text-left">
                          <div className="space-y-1.5">
                            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{m.rec.coreTitle ?? "Core"}</p>
                            {m.rec.core.map((p) => <p key={p.name}><span className="font-medium">{p.name}.</span> <span className="text-muted-foreground">{p.why}</span></p>)}
                          </div>
                          {m.rec.optional.length > 0 && (
                            <div className="space-y-1.5">
                              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Optional add-on</p>
                              {m.rec.optional.map((p) => <p key={p.name}><span className="font-medium">{p.name}.</span> <span className="text-muted-foreground">{p.why}</span></p>)}
                            </div>
                          )}
                          <div className="space-y-1.5">
                            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{m.rec.checksTitle ?? "Check before quoting"}</p>
                            <ul className="list-disc space-y-1 pl-5">{m.rec.checks.map((c) => <li key={c}>{c}</li>)}</ul>
                          </div>
                          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                            I only suggest. A solutions architect or product specialist confirms this before you quote the customer.
                          </p>
                        </div>
                      )}
                      {m.draft && (
                        <div className="space-y-2 text-left">
                          <div className="space-y-1 rounded-lg border bg-background p-3 text-sm">
                            <p><span className="font-medium">Subject:</span> {m.draft.subject}</p>
                            <p className="whitespace-pre-line text-muted-foreground">{m.draft.body}</p>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <Button size="sm" className="gap-1.5" onClick={() => { window.location.href = m.draft!.href; }}><Mail className="size-4" />Open in my email app</Button>
                            <Button size="sm" variant="outline" className="gap-1.5" onClick={() => { navigator.clipboard?.writeText(`Subject: ${m.draft!.subject}\n\n${m.draft!.body}`); toast.success("Draft copied"); }}><Copy className="size-4" />Copy</Button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                {mood === "thinking" && (
                  <div className="flex justify-start" aria-label={`${agent.name} is thinking`}>
                    <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-sm bg-muted px-4 py-3 text-muted-foreground"><span className="ag-dot" /><span className="ag-dot" /><span className="ag-dot" /></div>
                  </div>
                )}
                <div ref={endRef} />
              </div>

              <div className="space-y-3 border-t p-4">
                {choices && (
                  <>
                    <p className="text-xs text-muted-foreground">Choose a sample reply</p>
                    <div className="flex flex-wrap gap-2">
                      {choices.map((c) => <Button key={c} variant="outline" size="sm" className="h-auto whitespace-normal py-1.5 text-left" onClick={() => pick(c)}>{c}</Button>)}
                    </div>
                  </>
                )}
                {finished && (
                  <>
                    <RatingBox key={`${agent.id}-${path}-${msgs.length}`} agent={agent} path={path} />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-muted-foreground">End of the sample.</p>
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" className="gap-1.5" onClick={start}><RotateCcw className="size-4" />Start again</Button>
                        <Button size="sm" onClick={onClose}>Close</Button>
                      </div>
                    </div>
                  </>
                )}
                {!choices && !finished && <p className="text-xs text-muted-foreground">{agent.name} is replying…</p>}
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
