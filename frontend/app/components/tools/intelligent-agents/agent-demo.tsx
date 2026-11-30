import { useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ART_BG } from "../tool-art";
import { AgentAvatar, type Gesture, type Mood } from "./agent-avatar";
import type { Agent } from "./agents";
import { useProductWheelQuery } from "@/hooks/use-product-wheel";
import type { WheelData, WheelProduct } from "../product-wheel/types";

/* A SAMPLE conversation with Archie. Nothing here is live AI: the replies are scripted to show how an
   agent will feel to use. One path follows the Solutions Architect's "Small office replacing an old phone
   system" scenario; the others start from a customer need on the Product Wheel, and Archie lists the
   products the wheel already points to (read live from the Product Wheel). Nothing is sent or saved. */

interface Recommendation {
  core: { name: string; why: string }[]; optional: { name: string; why: string }[]; checks: string[];
  coreTitle?: string; checksTitle?: string;
}
interface Msg { from: "agent" | "user"; text?: string; rec?: Recommendation }

const SITUATION = "A small office with an old phone system and high call bills.";
const INTERNET = { shaky: "The internet drops a few times a week.", solid: "The internet is very reliable." };

// Customer needs from the Product Wheel offered as sample replies (shown only if the wheel has them).
const WHEEL_PREFIX = "Product Wheel: ";
const WHEEL_NEEDS = ["Needs a backup connection", "Worried about data loss or ransomware"];

function wheelRecommendation(wheel: WheelData, need: string): Recommendation | null {
  const n = wheel.needs.find((x) => x.label === need);
  if (!n) return null;
  const all = new Map(wheel.categories.flatMap((c) => c.products.map((p) => [p.id, p] as const)));
  const prods = n.ids.map((id) => all.get(id)).filter((p): p is WheelProduct => !!p);
  return {
    coreTitle: "Products on the Product Wheel",
    core: prods.map((p) => ({ name: p.name, why: p.what })),
    optional: [],
    checksTitle: "Next steps",
    checks: [...new Set(prods.map((p) => p.help).filter(Boolean))].slice(0, 3),
  };
}

const recommendation = (shaky: boolean): Recommendation => ({
  core: [
    { name: "VPBX Cloud PBX", why: "Cloud-hosted phone system with no PBX box to buy or maintain, plus menus, ring groups and voicemail-to-email." },
    { name: "Voice Lines & SIP Trunks", why: "Every phone system needs voice lines. Existing numbers can be kept through number porting." },
  ],
  optional: shaky
    ? [{ name: "Business Fibre (FTTB)", why: "If the office internet is not stable enough to carry business calls, a dedicated fibre link is the natural first step." }]
    : [],
  checks: [
    "Start number porting through the ICTNinja portal.",
    ...(shaky ? ["Request a fibre feasibility check for the office address."] : ["Check the office internet is still good enough for calls at busy times."]),
    "Confirm which handsets will work with the platform you choose.",
  ],
});

export function AgentDemo({ agent, onClose }: { agent: Agent | null; onClose: () => void }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [choices, setChoices] = useState<string[] | null>(null);
  const [mood, setMood] = useState<Mood>("idle");
  const [gesture, setGesture] = useState<Gesture>(null);
  const [finished, setFinished] = useState(false);
  const timers = useRef<number[]>([]);
  const endRef = useRef<HTMLDivElement | null>(null);
  const wheel = useProductWheelQuery(!!agent);
  const wheelRef = useRef<WheelData | undefined>(undefined);
  wheelRef.current = wheel.data;
  // First sample replies: the phone-system scenario, plus Product Wheel needs when the wheel has loaded.
  const firstChoices = () => [SITUATION, ...WHEEL_NEEDS.filter((n) => wheelRef.current?.needs.some((x) => x.label === n)).map((n) => WHEEL_PREFIX + n)];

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

  // The agent celebrates: a bounce, a grin, sparkles and a thumbs-up (start) or a high-five (end).
  const cheer = (g: Exclude<Gesture, null>, ms: number, then?: () => void) => {
    setMood("cheer"); setGesture(g);
    later(ms, () => { setMood("idle"); setGesture(null); then?.(); });
  };

  const start = () => {
    clearTimers();
    setMsgs([]); setChoices(null); setFinished(false); setMood("idle"); setGesture(null);
    // "Let's go!": Archie bounces and gives a thumbs-up, then says hello.
    later(150, () => cheer("thumbs", 2000, () =>
      later(200, () => agentSays({ from: "agent", text: "Good day, I'm Archie. Tell me about the customer you are working with." }, 800, () => setChoices(firstChoices())))));
  };

  const pick = (choice: string, step: number) => {
    setChoices(null);
    setMsgs((m) => [...m, { from: "user", text: choice }]);
    if (step === 0 && choice.startsWith(WHEEL_PREFIX)) {
      // A customer need from the Product Wheel: Archie lists the products the wheel already points to.
      const rec = wheelRecommendation(wheelRef.current!, choice.slice(WHEEL_PREFIX.length));
      agentSays({ from: "agent", text: "That is one of the customer needs on our Product Wheel. Here are the products it points to:", rec: rec ?? undefined }, 1800,
        () => { setFinished(true); cheer("highfive", 2400); });
    } else if (step === 0) {
      agentSays({ from: "agent", text: "Thank you. That sounds like our “Small office replacing an old phone system” scenario. One quick question: how reliable is the internet at the office?" }, 1300,
        () => setChoices([INTERNET.shaky, INTERNET.solid]));
    } else {
      const shaky = choice === INTERNET.shaky;
      agentSays({ from: "agent", text: "Here is a good starting point for your conversation with the customer:", rec: recommendation(shaky) }, 1800,
        () => { setFinished(true); cheer("highfive", 2400); });
    }
  };

  useEffect(() => {
    if (agent) start(); else { clearTimers(); setMsgs([]); setChoices(null); setFinished(false); setMood("idle"); setGesture(null); }
    return clearTimers;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agent?.id]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [msgs, choices, mood, finished]);

  const step = msgs.filter((m) => m.from === "user").length; // 0 = first answer, 1 = second

  return (
    <Dialog open={!!agent} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] gap-0 overflow-hidden bg-card p-0 sm:max-w-4xl">
        {agent && (
          <div className="grid md:grid-cols-[260px_1fr]">
            <div className="flex flex-col items-center justify-center gap-2 p-4" style={{ background: ART_BG }}>
              <div className="aspect-[16/10] w-full max-w-[260px]"><AgentAvatar agent={agent} mood={mood} gesture={gesture} index={1} /></div>
              <p className="text-sm font-semibold text-white">{agent.name}</p>
              <p className="text-xs text-white/70" aria-live="polite">
                {mood === "cheer" ? (gesture === "highfive" ? "High five!" : "Let’s go!") : mood === "thinking" ? "Thinking…" : mood === "talking" ? "Answering…" : agent.role}
              </p>
            </div>

            <div className="flex min-h-[420px] flex-col">
              <DialogHeader className="border-b p-4 text-left">
                <DialogTitle className="text-xl">Let&apos;s go, {agent.name}!</DialogTitle>
                <DialogDescription>
                  <span className="font-semibold tracking-wide text-amber-700 dark:text-amber-300">SAMPLE CONVERSATION.</span> Scripted to show how an agent will feel to use. It is not live AI, and nothing is sent or saved.
                </DialogDescription>
              </DialogHeader>

              <div className="max-h-[50vh] flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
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

              <div className="space-y-2 border-t p-4">
                {choices && (
                  <>
                    <p className="text-xs text-muted-foreground">Choose a sample reply</p>
                    <div className="flex flex-wrap gap-2">
                      {choices.map((c) => <Button key={c} variant="outline" size="sm" className="h-auto whitespace-normal py-1.5 text-left" onClick={() => pick(c, step)}>{c}</Button>)}
                    </div>
                  </>
                )}
                {finished && (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-muted-foreground">End of the sample. In the live version you could ask Archie to draft the email to a Solutions Architect.</p>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" className="gap-1.5" onClick={start}><RotateCcw className="size-4" />Start again</Button>
                      <Button size="sm" onClick={onClose}>Close</Button>
                    </div>
                  </div>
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
