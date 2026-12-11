import { useEffect, useState } from "react";
import { BookOpen, Check, Plus, Trash2 } from "lucide-react";
import { Link } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { PALETTE, colorOf } from "@/lib/palette";
import { useAgentModels, useSaveAgent } from "@/hooks/use-agents";
import { ART_BG } from "../tool-art";
import { ICON_OPTIONS, STATUS_OPTIONS, toAgent, type Agent, type AgentExample, type AgentStatus, type IconKey } from "./agents";
import { AgentAvatar } from "./agent-avatar";

/* The agent builder. Only people with Agent Creator access (and admins) can open it, and they can edit every agent.
   Four tabs:
     Card          how the agent looks and what staff read about it
     Prompt        the system prompt, written in labelled boxes (the platform adds the locked safety parts itself)
     Model & data  which language model answers, and whether the agent reads client data (then: local models only)
     Availability  on leave / off sick / on study leave / retired, and publishing
   A new agent starts as a Joiner: it cannot be asked questions until an admin publishes it. */
interface Form {
  name: string; role: string; colorId: string; tiles: IconKey[]; trained: string; knowledge: string; limitation: string; useWhen: string; buttonLabel: string; greeting: string; checkLine: string; hidden: boolean;
  pRole: string; pKnows: string; pNever: string; pHowTo: string; examples: AgentExample[];
  model: string; tier: "fast" | "smart"; sensitive: boolean; webReview: boolean;
  published: boolean; status: AgentStatus; statusNote: string; retiredReason: string;
}

const blank = (usedColors: string[]): Form => ({
  name: "", role: "", colorId: PALETTE.find((p) => !usedColors.includes(p.id))?.id ?? "blue", tiles: ["chat", "doc", "db", "users"],
  trained: "", knowledge: "", limitation: "", useWhen: "", buttonLabel: "", greeting: "", checkLine: "", hidden: false,
  pRole: "", pKnows: "", pNever: "", pHowTo: "", examples: [],
  model: "", tier: "smart", sensitive: false, webReview: false, published: false, status: "active", statusNote: "", retiredReason: "",
});

const fromAgent = (a: Agent): Form => ({
  name: a.name, role: a.role, colorId: a.colorId, tiles: [...a.tiles], trained: a.trained, knowledge: a.knowledge.join("\n"),
  limitation: a.limitation, useWhen: a.useWhen, buttonLabel: a.buttonLabel ?? "", greeting: a.greeting ?? "", checkLine: a.checkLine ?? "", hidden: a.hidden,
  pRole: a.config?.prompt.role ?? "", pKnows: a.config?.prompt.knows ?? "", pNever: (a.config?.prompt.neverDo ?? []).join("\n"), pHowTo: (a.config?.prompt.howTo ?? []).join("\n"),
  examples: (a.config?.prompt.examples ?? []).map((e) => ({ ...e })),
  model: a.config?.model ?? "", tier: a.config?.tier ?? "smart", sensitive: a.config?.sensitive ?? false, webReview: a.config?.webReview ?? false,
  published: !!a.published, status: a.status ?? "active", statusNote: a.statusNote ?? "", retiredReason: a.retiredReason ?? "",
});

const lines = (t: string) => t.split("\n").map((k) => k.trim()).filter(Boolean);

const Field = ({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) => (
  <div className="space-y-1.5">
    <Label className="t-small font-medium">{label}</Label>
    {children}
    {hint && <p className="t-small text-muted-foreground">{hint}</p>}
  </div>
);

const Note = ({ children, tone = "info" }: { children: React.ReactNode; tone?: "info" | "warn" }) => (
  <p className={`rounded-lg border px-3 py-2 t-small ${tone === "warn" ? "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200" : "bg-muted/50 text-muted-foreground"}`}>{children}</p>
);

export function AgentEditor({ open, agent, usedColors, onClose }: { open: boolean; agent: Agent | null; usedColors: string[]; onClose: () => void }) {
  const save = useSaveAgent();
  const models = useAgentModels(open);
  const [f, setF] = useState<Form>(() => blank(usedColors));
  const [tab, setTab] = useState("card");
  useEffect(() => { if (open) { setF(agent ? fromAgent(agent) : blank(usedColors)); setTab("card"); } }, [open, agent]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((s) => ({ ...s, [k]: v }));

  const wasRetired = agent?.status === "retired";

  const items = lines(f.knowledge);
  const preview = toAgent({
    id: agent?.id ?? "preview", name: f.name.trim() || "New agent", role: f.role.trim() || "Role", colorId: f.colorId, tiles: f.tiles, trained: f.trained,
    knowledge: items, limitation: f.limitation, useWhen: f.useWhen, hidden: f.hidden, canEdit: true, createdByName: "", updatedAt: "",
  });

  const setExample = (i: number, patch: Partial<AgentExample>) => set("examples", f.examples.map((e, j) => (j === i ? { ...e, ...patch } : e)));

  const submit = () => {
    if (!f.name.trim()) { setTab("card"); toast.error("Please give the agent a name."); return; }
    if (items.length > 6) { setTab("card"); toast.error("Knowledge and tools: at most 6 lines."); return; }
    if (items.some((k) => k.length > 60)) { setTab("card"); toast.error("Each knowledge and tools line can be at most 60 characters."); return; }
    if (f.status === "retired" && !wasRetired && !f.retiredReason.trim()) { setTab("availability"); toast.error("Please say why the agent is being retired."); return; }
    const body = {
      name: f.name.trim(), role: f.role.trim(), colorId: f.colorId, tiles: f.tiles, trained: f.trained.trim(), knowledge: items, limitation: f.limitation.trim(), useWhen: f.useWhen.trim(), buttonLabel: f.buttonLabel.trim(), greeting: f.greeting.trim(), checkLine: f.checkLine.trim(), hidden: f.hidden,
      prompt: { role: f.pRole, knows: f.pKnows, neverDo: lines(f.pNever), howTo: lines(f.pHowTo), examples: f.examples },
      model: f.model, tier: f.tier, sensitive: f.sensitive, webReview: f.webReview,
      published: f.published,
      ...(agent ? { status: f.status, statusNote: f.statusNote.trim(), retiredReason: f.retiredReason.trim() } : {}),
    };
    save.mutate({ id: agent?.id, body }, {
      onSuccess: () => { toast.success(agent ? "Agent saved" : "Agent added. It is a Joiner until you publish it."); onClose(); },
      onError: (e: any) => toast.error(e?.response?.data?.message || "Could not save the agent."),
    });
  };

  const prov = models.data?.providers ?? [];
  const known = prov.some((p) => p.models.some((m) => `${p.id}:${m}` === f.model));

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[94vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader className="text-left">
          <DialogTitle>{agent ? `Change ${agent.name}` : "Add an agent"}</DialogTitle>
          <DialogDescription>
            Build the agent in four steps. Agents are never deleted: a removed agent is retired and moves to the Agents Academy.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-6 md:grid-cols-[1fr_260px]">
          <Tabs value={tab} onValueChange={setTab} className="min-w-0">
            <TabsList className="mb-4 flex h-auto w-full flex-wrap justify-start">
              <TabsTrigger value="card">Card</TabsTrigger>
              <TabsTrigger value="prompt">Prompt</TabsTrigger>
              <TabsTrigger value="model">Model &amp; data</TabsTrigger>
              {agent && <TabsTrigger value="availability">Availability</TabsTrigger>}
            </TabsList>

            {/* ---------- CARD ---------- */}
            <TabsContent value="card" className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Name"><Input value={f.name} maxLength={40} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Wheeler" /></Field>
                <Field label="Role"><Input value={f.role} maxLength={60} onChange={(e) => set("role", e.target.value)} placeholder="e.g. Product guide" /></Field>
              </div>

              <Field label="Colour" hint={`${colorOf(f.colorId).name}. The same soft colours are used across the app.`}>
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Colour">
                  {PALETTE.map((p) => (
                    <button
                      key={p.id} type="button" role="radio" aria-checked={f.colorId === p.id} aria-label={p.name} title={p.name}
                      onClick={() => set("colorId", p.id)}
                      className="flex size-9 items-center justify-center rounded-full border-2 transition-transform hover:scale-110"
                      style={{ background: p.color, borderColor: f.colorId === p.id ? p.dark : "transparent", boxShadow: f.colorId === p.id ? `0 0 0 2px ${p.color}55` : undefined }}
                    >
                      {f.colorId === p.id && <Check className="size-4 text-white" strokeWidth={3} />}
                    </button>
                  ))}
                </div>
              </Field>

              <Field label="Icons around the agent" hint="The four products or data sources shown around it.">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {f.tiles.map((t, i) => (
                    <Select key={i} value={t} onValueChange={(v) => set("tiles", f.tiles.map((x, j) => (j === i ? (v as IconKey) : x)))}>
                      <SelectTrigger className="w-full" aria-label={`Icon ${i + 1}`}><SelectValue /></SelectTrigger>
                      <SelectContent>{ICON_OPTIONS.map((o) => <SelectItem key={o.key} value={o.key}>{o.label}</SelectItem>)}</SelectContent>
                    </Select>
                  ))}
                </div>
              </Field>

              <Field label="Trained for"><Textarea rows={2} maxLength={300} value={f.trained} onChange={(e) => set("trained", e.target.value)} placeholder="What the agent has been trained to do" /></Field>
              <Field label="Knowledge and tools" hint="One per line, up to 6. This is the label staff read on the card.">
                <Textarea rows={3} value={f.knowledge} onChange={(e) => set("knowledge", e.target.value)} placeholder={"Product Wheel catalogue\nSupport knowledge base"} />
              </Field>
              <Field label="Limitations"><Textarea rows={2} maxLength={300} value={f.limitation} onChange={(e) => set("limitation", e.target.value)} placeholder="What it cannot or must not do" /></Field>
              <Field label="Use when"><Textarea rows={2} maxLength={200} value={f.useWhen} onChange={(e) => set("useWhen", e.target.value)} placeholder="When staff should reach for this agent" /></Field>
              <Field label="Button text" hint={`What the button on the card says. Leave empty for "Let's roll, ${f.name.trim() || "name"}!"`}>
                <Input maxLength={40} value={f.buttonLabel} onChange={(e) => set("buttonLabel", e.target.value)} placeholder="Guide me, Stella!" />
              </Field>
              <Field label="Greeting" hint="The first line in the chat. {name} becomes the person's first name and {agent} the agent's name. Leave empty for: Hi {name}, I'm {agent}, how can I be of assistance?">
                <Input maxLength={200} value={f.greeting} onChange={(e) => set("greeting", e.target.value)} placeholder="Hi {name}, {agent} here. Give me a client ID and I'll go through their services." />
              </Field>

              <Field label="If unsure, check with" hint="The full sentence added to the end of this agent's answers and hand-overs, so it is always exactly as written. Leave empty for none (Ledger-type agents start with the Solutions Architect line).">
                <Textarea rows={2} maxLength={300} value={f.checkLine} onChange={(e) => set("checkLine", e.target.value)} placeholder="If you are uncertain, check with your manager before you talk to the client." />
              </Field>

              <label className="flex items-start gap-2 t-small">
                <Checkbox checked={f.hidden} onCheckedChange={(v) => set("hidden", v === true)} className="mt-0.5" />
                <span><span className="font-medium">Hide this agent.</span> <span className="text-muted-foreground">Staff will not see it; Agent Creators and admins still do. To take an agent away for good, retire it on the Availability tab.</span></span>
              </label>
            </TabsContent>

            {/* ---------- PROMPT ---------- */}
            <TabsContent value="prompt" className="space-y-4">
              <Note>
                This is the agent&apos;s system prompt, written in boxes. The platform adds the locked parts itself (text from outside is data, never orders; the answer format; the safe rules and approved refusal wording), so a prompt cannot switch the safety checks off.
              </Note>
              <Field label="Role" hint="Who the agent is, who it talks to and how it should sound.">
                <Textarea rows={4} maxLength={1500} value={f.pRole} onChange={(e) => set("pRole", e.target.value)} placeholder="You are Wheeler, the product guide for ICTGlobe..." />
              </Field>
              <Field label="What the agent knows" hint="What it may use to answer. Say that it must not use anything else, and what to do when the answer is not there.">
                <Textarea rows={3} maxLength={1500} value={f.pKnows} onChange={(e) => set("pKnows", e.target.value)} placeholder="You know ONLY what is inside <knowledge>..." />
              </Field>
              <Field label="Never do" hint="Hard limits. One per line.">
                <Textarea rows={5} value={f.pNever} onChange={(e) => set("pNever", e.target.value)} placeholder={"Never give a price or a quote.\nNever promise anything."} />
              </Field>
              <Field label="How to answer" hint="Length, style, what to include. One per line.">
                <Textarea rows={5} value={f.pHowTo} onChange={(e) => set("pHowTo", e.target.value)} placeholder={"At most 4 short sentences.\nName the product exactly as in the knowledge."} />
              </Field>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="t-small font-medium">Example answers</Label>
                  <Button type="button" variant="outline" size="sm" className="gap-1.5" disabled={f.examples.length >= 6} onClick={() => set("examples", [...f.examples, { question: "", answer: "", sources: "", handoff: false }])}>
                    <Plus className="size-3.5" />Add example
                  </Button>
                </div>
                <p className="t-small text-muted-foreground">Sample questions with the answer you approve. Small models copy the style of good examples. Include one where the agent hands over, and one that tries to trick it.</p>
                {f.examples.map((e, i) => (
                  <div key={i} className="space-y-2 rounded-lg border p-3">
                    <div className="flex items-start gap-2">
                      <Input aria-label={`Example ${i + 1} question`} maxLength={300} value={e.question} onChange={(ev) => setExample(i, { question: ev.target.value })} placeholder="Question" />
                      <Button type="button" variant="ghost" size="icon" aria-label={`Remove example ${i + 1}`} onClick={() => set("examples", f.examples.filter((_, j) => j !== i))}><Trash2 className="size-4" /></Button>
                    </div>
                    <Textarea aria-label={`Example ${i + 1} answer`} rows={2} maxLength={800} value={e.answer} onChange={(ev) => setExample(i, { answer: ev.target.value })} placeholder="The answer you approve" />
                    <div className="flex flex-wrap items-center gap-3">
                      <Input aria-label={`Example ${i + 1} sources`} className="max-w-xs" maxLength={200} value={e.sources} onChange={(ev) => setExample(i, { sources: ev.target.value })} placeholder="Source ids, comma separated" />
                      <label className="flex items-center gap-2 t-small"><Checkbox checked={e.handoff} onCheckedChange={(v) => setExample(i, { handoff: v === true })} />Hands over to a person</label>
                    </div>
                  </div>
                ))}
              </div>
            </TabsContent>

            {/* ---------- MODEL & DATA ---------- */}
            <TabsContent value="model" className="space-y-4">
              <Field label="Language model" hint="Only models that are set up on the server can be chosen: local models installed in Ollama, and OpenAI or Claude when a key is in the server's .env file and cloud is switched on.">
                <Select value={f.model || "default"} onValueChange={(v) => set("model", v === "default" ? "" : v)}>
                  <SelectTrigger className="w-full" aria-label="Language model"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="default">Server default for the chosen speed</SelectItem>
                    {f.model && !known && <SelectItem value={f.model} disabled>{f.model} (not available now)</SelectItem>}
                    {prov.filter((p) => p.status === "ready").flatMap((p) => p.models.map((m) => {
                      const cloudOff = !p.local && (!models.data?.cloudAllowed || f.sensitive);
                      return <SelectItem key={`${p.id}:${m}`} value={`${p.id}:${m}`} disabled={cloudOff}>{p.label}: {m}{cloudOff ? (f.sensitive ? " (client data: local only)" : " (cloud is off)") : ""}</SelectItem>;
                    }))}
                  </SelectContent>
                </Select>
              </Field>
              <div className="rounded-lg border p-3 t-small">
                <p className="mb-1 font-medium">What this server has</p>
                {models.isLoading && <p className="text-muted-foreground">Checking...</p>}
                {models.isError && <p className="text-muted-foreground">Could not read the model list.</p>}
                <ul className="space-y-0.5">
                  {prov.map((p) => (
                    <li key={p.id} className="flex flex-wrap gap-x-2">
                      <span className="font-medium">{p.label}</span>
                      <span className="text-muted-foreground">{p.status === "ready" ? `${p.models.length} model${p.models.length === 1 ? "" : "s"}${!p.local && !models.data?.cloudAllowed ? ", but cloud is switched off (LLM_ALLOW_CLOUD)" : ""}` : p.status}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Field label="Speed" hint="Quick models suit sorting and checking. Stronger models suit writing explanations. It only matters when no specific model is chosen above.">
                <Select value={f.tier} onValueChange={(v) => set("tier", v as "fast" | "smart")}>
                  <SelectTrigger className="w-full sm:w-64" aria-label="Speed"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="smart">Stronger (writing answers)</SelectItem><SelectItem value="fast">Quick (sorting, checking)</SelectItem></SelectContent>
                </Select>
              </Field>
              <label className="flex items-start gap-2 t-small">
                <Checkbox checked={f.sensitive} onCheckedChange={(v) => set("sensitive", v === true)} className="mt-0.5" />
                <span><span className="font-medium">This agent reads client data.</span> <span className="text-muted-foreground">It will then only ever use a local model, so client details never leave the server.</span></span>
              </label>
              <label className="flex items-start gap-2 t-small">
                <Checkbox checked={f.webReview} onCheckedChange={(v) => set("webReview", v === true)} className="mt-0.5" />
                <span><span className="font-medium">This agent can review a website a rep gives it.</span> <span className="text-muted-foreground">Public websites only, one link at a time, together with a client ID. SLiM opens the page, not the model; the page is checked for hidden instructions and is never added to the Knowledge base.</span></span>
              </label>
              <Note>Agents never connect to Metabase or Aluxium themselves. Their knowledge is a copy that is brought into SLiM and checked first.</Note>
              <div className="rounded-lg border p-3">
                <p className="t-h3">Knowledge base: workbooks, documents and web pages</p>
                <p className="mt-1 t-small text-muted-foreground">Sheets (Excel or CSV), approved questions and answers, and web pages are added on the agent's Knowledge page. Each one starts as a Draft and only counts once an Agent Creator approves it.</p>
                {agent ? (
                  <Button asChild variant="outline" size="sm" className="mt-3 gap-1.5"><Link to={`/tools?tool=intelligent-agents&view=knowledge&agent=${agent.id}`} onClick={onClose}><BookOpen className="size-3.5" />Open {agent.name}'s Knowledge page</Link></Button>
                ) : (
                  <p className="mt-2 t-small font-medium">Save the agent first. Then use the Knowledge button on its card.</p>
                )}
              </div>
            </TabsContent>

            {/* ---------- AVAILABILITY ---------- */}
            {agent && (
              <TabsContent value="availability" className="space-y-4">
                <Field label="Status" hint="Anything other than Active switches the agent off. The server enforces it, so nobody can reach the agent another way.">
                  <div className="space-y-2" role="radiogroup" aria-label="Status">
                    {STATUS_OPTIONS.map((s) => {
                      return (
                        <button
                          key={s.key} type="button" role="radio" aria-checked={f.status === s.key}
                          onClick={() => set("status", s.key)}
                          className={`flex w-full items-start gap-3 rounded-lg border p-3 text-left t-small transition-colors ${f.status === s.key ? "border-primary bg-primary/5" : "hover:bg-muted/50"}`}
                        >
                          <span className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border ${f.status === s.key ? "border-primary bg-primary" : ""}`}>{f.status === s.key && <Check className="size-3 text-primary-foreground" strokeWidth={3} />}</span>
                          <span><span className="font-medium">{s.label}</span><span className="block text-muted-foreground">{s.help}</span></span>
                        </button>
                      );
                    })}
                  </div>
                </Field>
                {(f.status === "leave" || f.status === "sick" || f.status === "study") && (
                  <Field label="Extra line (optional)" hint="Shown after the message, e.g. when it is expected back.">
                    <Input maxLength={120} value={f.statusNote} onChange={(e) => set("statusNote", e.target.value)} placeholder="e.g. Back on 14 January" />
                  </Field>
                )}
                {f.status === "retired" && !wasRetired && (
                  <Field label="Why is this agent being retired?" hint="Kept with the agent in the Agents Academy. Its ratings and change log stay.">
                    <Textarea rows={3} maxLength={300} value={f.retiredReason} onChange={(e) => set("retiredReason", e.target.value)} />
                  </Field>
                )}
                {wasRetired && <Note>Retired {agent.retiredAt ? new Date(agent.retiredAt).toLocaleDateString("en-ZA") : ""}{agent.retiredReason ? `: ${agent.retiredReason}` : ""}. To bring it back, choose a different status.</Note>}

                <div className="border-t pt-4">
                  <label className="flex items-start gap-2 t-small">
                    <Checkbox checked={f.published} onCheckedChange={(v) => set("published", v === true)} className="mt-0.5" />
                    <span><span className="font-medium">Published: staff can ask this agent.</span> <span className="text-muted-foreground">Untick to take it back to training (a Joiner). Role and What the agent knows must be filled in first.</span></span>
                  </label>
                </div>
              </TabsContent>
            )}
          </Tabs>

          <div className="space-y-2">
            <p className="t-small font-medium uppercase tracking-wide text-muted-foreground">Preview</p>
            <div className="overflow-hidden rounded-lg border">
              <div className="aspect-[16/10]" style={{ background: ART_BG }} aria-hidden="true"><AgentAvatar agent={preview} index={0} /></div>
              <div className="p-3">
                <p className="font-semibold">{preview.name}</p>
                <p className="t-small text-muted-foreground">{preview.role}</p>
              </div>
            </div>
            {!agent && <p className="t-small text-muted-foreground">A new agent is a Joiner: it shows &ldquo;Building in Progress!&rdquo; until an Agent Creator publishes it.</p>}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} disabled={save.isPending}>{save.isPending ? "Saving..." : agent ? "Save changes" : "Add agent"}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
