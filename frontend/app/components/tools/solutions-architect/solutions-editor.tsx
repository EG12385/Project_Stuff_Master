import { useState } from "react";
import { toast } from "sonner";
import { ChevronDown, ChevronRight, Plus, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ChipPicker } from "../chip-picker";
import { StatusBadge, updatedText } from "./solutions-architect";
import { RequestsLog, TrainingBadge } from "./requests-log";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCreateScenario, useDeleteScenario, useRequestsQuery, useUpdateScenario } from "@/hooks/use-solutions-architect";
import { STATUS_LABEL, type ProductRef, type Scenario, type ScenarioData, type ScenarioInput, type ScenarioStatus } from "./types";

/* A scenario as it is edited: list fields are one-item-per-line text. */
interface Draft {
  title: string; customerType: string; situation: string; profile: string;
  needChips: string[]; questionsToAsk: string; core: ProductRef[]; optional: ProductRef[];
  checkBeforeQuoting: string; talkingPoints: string; watchOuts: string; confirmWithProfessionalServices: string;
  status: ScenarioStatus; expertAdvice: string;
}

const lines = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);
const toDraft = (s?: Scenario): Draft => ({
  title: s?.title ?? "", customerType: s?.customerType ?? "", situation: s?.situation ?? "", profile: s?.profile ?? "",
  needChips: s?.needChips ?? [], questionsToAsk: (s?.questionsToAsk ?? []).join("\n"),
  core: s?.core ?? [], optional: s?.optional ?? [],
  checkBeforeQuoting: (s?.checkBeforeQuoting ?? []).join("\n"), talkingPoints: (s?.talkingPoints ?? []).join("\n"),
  watchOuts: (s?.watchOuts ?? []).join("\n"), confirmWithProfessionalServices: (s?.confirmWithProfessionalServices ?? []).join("\n"),
  status: s?.status ?? "under_review", expertAdvice: s?.expertAdvice ?? "",
});
const toInput = (d: Draft): ScenarioInput => ({
  title: d.title.trim(), customerType: d.customerType.trim(), situation: d.situation.trim(), profile: d.profile.trim(),
  needChips: d.needChips, questionsToAsk: lines(d.questionsToAsk),
  core: d.core.filter((r) => r.productId).map((r) => ({ productId: r.productId, why: r.why.trim() })),
  optional: d.optional.filter((r) => r.productId).map((r) => ({ productId: r.productId, why: r.why.trim() })),
  checkBeforeQuoting: lines(d.checkBeforeQuoting), talkingPoints: lines(d.talkingPoints),
  watchOuts: lines(d.watchOuts), confirmWithProfessionalServices: lines(d.confirmWithProfessionalServices),
  status: d.status, expertAdvice: d.expertAdvice.trim(),
});

const Field = ({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) => (
  <div className="space-y-1.5">
    <Label className="text-sm font-medium">{label}</Label>
    {children}
    {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
  </div>
);

/* Product rows: pick a product and say why it fits. */
function ProductRows({ rows, onChange, options }: { rows: ProductRef[]; onChange: (r: ProductRef[]) => void; options: { value: string; label: string }[] }) {
  return (
    <div className="space-y-2">
      {rows.map((r, i) => (
        <div key={i} className="grid gap-2 md:grid-cols-[minmax(0,14rem)_1fr_auto]">
          <Select value={r.productId} onValueChange={(v) => onChange(rows.map((x, k) => (k === i ? { ...x, productId: v } : x)))}>
            <SelectTrigger className="w-full"><SelectValue placeholder="Choose a product" /></SelectTrigger>
            <SelectContent>{options.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
          </Select>
          <Input value={r.why} maxLength={500} placeholder="Why it fits" onChange={(e) => onChange(rows.map((x, k) => (k === i ? { ...x, why: e.target.value } : x)))} />
          <Button variant="ghost" size="icon" className="size-9 text-red-600" aria-label="Remove product" onClick={() => onChange(rows.filter((_, k) => k !== i))}><Trash2 className="size-4" /></Button>
        </div>
      ))}
      <Button variant="outline" size="sm" className="gap-1.5" onClick={() => onChange([...rows, { productId: "", why: "" }])}><Plus className="size-4" />Add product</Button>
    </div>
  );
}

function ScenarioForm({
  initial, productOptions, needOptions, saving, onSave, onDelete,
}: {
  initial?: Scenario; productOptions: { value: string; label: string }[]; needOptions: { value: string; label: string }[];
  saving: boolean; onSave: (input: ScenarioInput) => void; onDelete?: () => void;
}) {
  const [d, setD] = useState<Draft>(() => toDraft(initial));
  const set = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }));

  const submit = () => {
    if (!d.title.trim()) { toast.error("Give the scenario a title."); return; }
    if (d.core.some((r) => !r.productId) || d.optional.some((r) => !r.productId)) { toast.error("Choose a product for every product row, or remove the empty row."); return; }
    onSave(toInput(d));
  };

  return (
    <div className="grid gap-4 border-t p-4 md:grid-cols-2">
      <div className="md:col-span-2"><Field label="Title"><Input value={d.title} maxLength={120} onChange={(e) => set({ title: e.target.value })} /></Field></div>
      <Field label="Customer type"><Input value={d.customerType} maxLength={160} onChange={(e) => set({ customerType: e.target.value })} /></Field>
      <Field label="Customer need (optional)" hint="Links the scenario to the Product Wheel's need chips.">
        <ChipPicker value={d.needChips} onChange={(v) => set({ needChips: v })} options={needOptions} placeholder="Add a need…" max={6} />
      </Field>
      <div className="md:col-span-2"><Field label="What the customer typically says"><Textarea rows={2} value={d.situation} maxLength={600} onChange={(e) => set({ situation: e.target.value })} /></Field></div>
      <div className="md:col-span-2"><Field label="Profile"><Textarea rows={2} value={d.profile} maxLength={500} onChange={(e) => set({ profile: e.target.value })} /></Field></div>
      <div className="md:col-span-2"><Field label="Questions to ask" hint="One per line."><Textarea rows={5} value={d.questionsToAsk} onChange={(e) => set({ questionsToAsk: e.target.value })} /></Field></div>
      <div className="space-y-4 md:col-span-2">
        <Field label="Suggested solution: core products"><ProductRows rows={d.core} onChange={(r) => set({ core: r })} options={productOptions} /></Field>
        <Field label="Suggested solution: optional add-ons"><ProductRows rows={d.optional} onChange={(r) => set({ optional: r })} options={productOptions} /></Field>
      </div>
      <Field label="Check before quoting" hint="One per line."><Textarea rows={4} value={d.checkBeforeQuoting} onChange={(e) => set({ checkBeforeQuoting: e.target.value })} /></Field>
      <Field label="Talking points" hint="One per line."><Textarea rows={4} value={d.talkingPoints} onChange={(e) => set({ talkingPoints: e.target.value })} /></Field>
      <Field label="Watch-outs" hint="One per line."><Textarea rows={4} value={d.watchOuts} onChange={(e) => set({ watchOuts: e.target.value })} /></Field>
      <Field label="Confirm with a solutions architect or product specialist" hint="One per line."><Textarea rows={4} value={d.confirmWithProfessionalServices} onChange={(e) => set({ confirmWithProfessionalServices: e.target.value })} /></Field>

      <div className="rounded-lg border bg-muted/30 p-3 md:col-span-2">
        <div className="grid gap-4 md:grid-cols-[14rem_1fr]">
          <Field label="Expert advice status">
            <Select value={d.status} onValueChange={(v) => set({ status: v as ScenarioStatus })}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>{(Object.keys(STATUS_LABEL) as ScenarioStatus[]).map((k) => <SelectItem key={k} value={k}>{STATUS_LABEL[k]}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <Field label="Expert advice (optional)" hint="Shown to everyone once the status is Approved.">
            <Textarea rows={3} value={d.expertAdvice} maxLength={2000} onChange={(e) => set({ expertAdvice: e.target.value })} />
          </Field>
        </div>
      </div>

      <div className="flex items-center justify-between md:col-span-2">
        {onDelete
          ? <Button variant="outline" className="gap-1.5 text-red-600" onClick={onDelete}><Trash2 className="size-4" />Remove scenario</Button>
          : <span />}
        <Button onClick={submit} disabled={saving} className="gap-1.5"><Save className="size-4" />{saving ? "Saving…" : "Save scenario"}</Button>
      </div>
    </div>
  );
}

export function SolutionsEditor({
  data, productOptions, needOptions, initialOpenId,
}: {
  data: ScenarioData; productOptions: { value: string; label: string }[]; needOptions: { value: string; label: string }[]; initialOpenId?: string | null;
}) {
  const create = useCreateScenario();
  const update = useUpdateScenario();
  const del = useDeleteScenario();
  const [open, setOpen] = useState<string | null>(initialOpenId ?? null);
  const [adding, setAdding] = useState(false);
  // The questions log (editors, admins and super admins only reach this screen).
  const requests = useRequestsQuery(true);
  const flagged = new Map((requests.data?.summary ?? []).filter((x) => x.flagged).map((x) => [x.scenarioId, x]));

  const err = (e: any) => toast.error(e?.response?.data?.message || "Could not save. Check the fields and try again.");

  return (
    <div className="rounded-xl border bg-background p-4 md:p-6">
      <Tabs defaultValue="scenarios">
        <TabsList>
          <TabsTrigger value="scenarios">Scenarios ({data.scenarios.length})</TabsTrigger>
          <TabsTrigger value="log" className="gap-2">
            Questions log
            {flagged.size > 0 && <span className="rounded-full bg-rose-600 px-1.5 text-[11px] font-medium text-white">{flagged.size}</span>}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="scenarios" className="space-y-3 pt-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold">Scenarios ({data.scenarios.length})</h3>
          <p className="text-xs text-muted-foreground">Change a scenario, remove one that no longer applies, or add a new one when you spot it.</p>
        </div>
        <Button variant="outline" size="sm" className="gap-1.5" onClick={() => { setAdding(true); setOpen(null); }} disabled={adding}><Plus className="size-4" />Add scenario</Button>
      </div>

      {adding && (
        <div className="rounded-lg border bg-card">
          <div className="flex items-center justify-between px-3 py-2">
            <span className="font-medium">New scenario</span>
            <Button variant="ghost" size="sm" onClick={() => setAdding(false)}>Cancel</Button>
          </div>
          <ScenarioForm productOptions={productOptions} needOptions={needOptions} saving={create.isPending}
            onSave={(input) => create.mutate(input, { onSuccess: (s) => { toast.success("Scenario added"); setAdding(false); setOpen(s.id); }, onError: err })} />
        </div>
      )}

      {data.scenarios.map((s) => {
        const isOpen = open === s.id;
        return (
          <div key={s.id} className="rounded-lg border bg-card">
            <button type="button" className="flex w-full items-center gap-2 px-3 py-2 text-left" onClick={() => setOpen(isOpen ? null : s.id)}>
              {isOpen ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
              <span className="flex-1"><span className="block font-medium">{s.title}</span><span className="block text-xs text-muted-foreground">{updatedText(s)}</span></span>
              {flagged.has(s.id) && <TrainingBadge>Asked {flagged.get(s.id)!.asks}× in {requests.data?.windowDays} days: training suggested</TrainingBadge>}
              <StatusBadge status={s.status} />
            </button>
            {isOpen && (
              <ScenarioForm key={s.updatedAt} initial={s} productOptions={productOptions} needOptions={needOptions}
                saving={update.isPending}
                onSave={(input) => update.mutate({ id: s.id, ...input }, { onSuccess: () => toast.success("Scenario saved"), onError: err })}
                onDelete={() => {
                  if (!window.confirm(`Remove “${s.title}”? This can't be undone.`)) return;
                  del.mutate(s.id, { onSuccess: () => { toast.success("Scenario removed"); setOpen(null); }, onError: err });
                }} />
            )}
          </div>
        );
      })}
        </TabsContent>
        <TabsContent value="log" className="pt-4">
          <RequestsLog data={requests.data} loading={requests.isLoading} failed={requests.isError} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
