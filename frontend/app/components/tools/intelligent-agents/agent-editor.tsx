import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { PALETTE, colorOf } from "@/lib/palette";
import { useSaveAgent } from "@/hooks/use-agents";
import { ART_BG } from "../tool-art";
import { ICON_OPTIONS, toAgent, type Agent, type IconKey } from "./agents";
import { AgentAvatar } from "./agent-avatar";

/* Add or change an agent. AI Agent creators add agents and change the ones they created; admins change any.
   The look is limited on purpose: the 12 soft colours used across the app and the product icons, so every agent
   fits in with the rest. The preview on the right is the real avatar. */
interface Form { name: string; role: string; colorId: string; tiles: IconKey[]; trained: string; knowledge: string; limitation: string; useWhen: string; hidden: boolean }

const blank = (usedColors: string[]): Form => ({
  name: "", role: "", colorId: PALETTE.find((p) => !usedColors.includes(p.id))?.id ?? "blue", tiles: ["chat", "doc", "db", "users"],
  trained: "", knowledge: "", limitation: "", useWhen: "", hidden: false,
});

const fromAgent = (a: Agent): Form => ({
  name: a.name, role: a.role, colorId: a.colorId, tiles: [...a.tiles], trained: a.trained, knowledge: a.knowledge.join("\n"),
  limitation: a.limitation, useWhen: a.useWhen, hidden: a.hidden,
});

const Field = ({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) => (
  <div className="space-y-1.5">
    <Label className="text-sm font-medium">{label}</Label>
    {children}
    {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
  </div>
);

export function AgentEditor({ open, agent, usedColors, onClose }: { open: boolean; agent: Agent | null; usedColors: string[]; onClose: () => void }) {
  const save = useSaveAgent();
  const [f, setF] = useState<Form>(() => blank(usedColors));
  useEffect(() => { if (open) setF(agent ? fromAgent(agent) : blank(usedColors)); }, [open, agent]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((s) => ({ ...s, [k]: v }));

  const items = f.knowledge.split("\n").map((k) => k.trim()).filter(Boolean);
  const preview = toAgent({
    id: agent?.id ?? "preview", name: f.name.trim() || "New agent", role: f.role.trim() || "Role", colorId: f.colorId, tiles: f.tiles, trained: f.trained,
    knowledge: items, limitation: f.limitation, useWhen: f.useWhen, hidden: f.hidden, canEdit: true, createdByName: "", updatedAt: "",
  });

  const submit = () => {
    if (!f.name.trim()) { toast.error("Please give the agent a name."); return; }
    if (items.length > 6) { toast.error("Knowledge and tools: at most 6 lines."); return; }
    if (items.some((k) => k.length > 60)) { toast.error("Each knowledge and tools line can be at most 60 characters."); return; }
    save.mutate(
      { id: agent?.id, body: { name: f.name.trim(), role: f.role.trim(), colorId: f.colorId, tiles: f.tiles, trained: f.trained.trim(), knowledge: items, limitation: f.limitation.trim(), useWhen: f.useWhen.trim(), hidden: f.hidden } },
      {
        onSuccess: () => { toast.success(agent ? "Agent saved" : "Agent added"); onClose(); },
        onError: (e: any) => toast.error(e?.response?.data?.message || "Could not save the agent."),
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[94vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader className="text-left">
          <DialogTitle>{agent ? `Change ${agent.name}` : "Add an agent"}</DialogTitle>
          <DialogDescription>
            The colours and icons come from the shared ICTGlobe palette, so every agent fits in with the rest. Agents are never deleted: hide one to take it off the page.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-6 md:grid-cols-[1fr_280px]">
          <div className="space-y-4">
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
            <Field label="Knowledge and tools" hint="One per line, up to 6.">
              <Textarea rows={3} value={f.knowledge} onChange={(e) => set("knowledge", e.target.value)} placeholder={"Product Wheel catalogue\nSupport knowledge base"} />
            </Field>
            <Field label="Limitations"><Textarea rows={2} maxLength={300} value={f.limitation} onChange={(e) => set("limitation", e.target.value)} placeholder="What it cannot or must not do" /></Field>
            <Field label="Use when"><Textarea rows={2} maxLength={200} value={f.useWhen} onChange={(e) => set("useWhen", e.target.value)} placeholder="When staff should reach for this agent" /></Field>

            <label className="flex items-start gap-2 text-sm">
              <Checkbox checked={f.hidden} onCheckedChange={(v) => set("hidden", v === true)} className="mt-0.5" />
              <span><span className="font-medium">Hide this agent.</span> <span className="text-muted-foreground">Staff will not see it; you and admins still do, and its ratings and change log are kept.</span></span>
            </label>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Preview</p>
            <div className="overflow-hidden rounded-lg border">
              <div className="aspect-[16/10]" style={{ background: ART_BG }} aria-hidden="true"><AgentAvatar agent={preview} index={0} /></div>
              <div className="p-3">
                <p className="font-semibold">{preview.name}</p>
                <p className="text-sm text-muted-foreground">{preview.role}</p>
              </div>
            </div>
            {!agent && <p className="text-xs text-muted-foreground">A new agent shows &ldquo;Planning in Progress!&rdquo; on the page. Its sample conversation has to be built by a developer.</p>}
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
