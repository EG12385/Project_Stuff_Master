import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, Plus, Save, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useUpdateWheelCategory, useUpdateWheelSettings } from "@/hooks/use-product-wheel";
import type { WheelCategory, WheelContact, WheelData, WheelNeed, WheelProduct } from "./types";

type Related = NonNullable<WheelProduct["related"]>[number];

/* A product as it is edited: list fields are one-item-per-line text. */
interface DraftProduct {
  id: string; isNew: boolean; name: string; what: string; offer: string;
  ideal: string; benefits: string; opp: string; ask: string; say: string; tech: string; help: string;
  promo: string; reseller: boolean; verify: boolean; related: Related[]; label: string[];
}

const lines = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);
const joinLines = (a?: string[] | string) => (Array.isArray(a) ? a : a ? [a] : []).join("\n");
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 36) || "product";

const toDraft = (p: WheelProduct): DraftProduct => ({
  id: p.id, isNew: false, name: p.name, what: p.what, offer: p.offer,
  ideal: joinLines(p.ideal), benefits: joinLines(p.benefits), opp: p.opp,
  ask: joinLines(p.ask), say: p.say ?? "", tech: joinLines(p.tech), help: p.help,
  promo: p.promo ?? "", reseller: !!p.reseller, verify: !!p.verify,
  related: p.related ?? [], label: p.label ?? [],
});

const fromDraft = (d: DraftProduct): WheelProduct => ({
  id: d.id, name: d.name.trim(), what: d.what.trim(), offer: d.offer.trim(),
  ideal: lines(d.ideal), benefits: lines(d.benefits), opp: d.opp.trim(),
  ask: lines(d.ask), say: d.say.trim(), tech: lines(d.tech), help: d.help.trim(),
  promo: d.promo.trim(), reseller: d.reseller, verify: d.verify,
  related: d.related, label: d.label,
});

const Field = ({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) => (
  <div className="space-y-1.5">
    <Label className="text-sm font-medium">{label}</Label>
    {children}
    {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
  </div>
);

/* Chips for a list of product ids, plus a dropdown to add another. */
function ProductPicker({
  value, onChange, options, exclude,
}: {
  value: string[]; onChange: (v: string[]) => void;
  options: { id: string; name: string }[]; exclude?: string;
}) {
  const nameOf = (id: string) => options.find((o) => o.id === id)?.name ?? id;
  const available = options.filter((o) => o.id !== exclude && !value.includes(o.id));
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {value.length === 0 && <span className="text-xs text-muted-foreground">None</span>}
        {value.map((id) => (
          <span key={id} className="inline-flex items-center gap-1 rounded-full border bg-muted px-2.5 py-0.5 text-xs">
            {nameOf(id)}
            <button type="button" aria-label={`Remove ${nameOf(id)}`} onClick={() => onChange(value.filter((v) => v !== id))}>
              <X className="size-3" />
            </button>
          </span>
        ))}
      </div>
      {available.length > 0 && (
        <Select value="" onValueChange={(id) => onChange([...value, id])}>
          <SelectTrigger className="h-8 w-full max-w-xs text-xs"><SelectValue placeholder="Add a product…" /></SelectTrigger>
          <SelectContent>
            {available.map((o) => <SelectItem key={o.id} value={o.id}>{o.name}</SelectItem>)}
          </SelectContent>
        </Select>
      )}
    </div>
  );
}

/* ---------------- Categories & products ---------------- */
function CategoryEditor({ data, initialCategoryId }: { data: WheelData; initialCategoryId?: string | null }) {
  // Only the categories this person has been given the right to edit.
  const editable = data.categories.filter((c) => (data.permissions.categories ?? []).includes(c.id));
  const [catId, setCatId] = useState(editable.some((c) => c.id === initialCategoryId) ? initialCategoryId! : editable[0]?.id ?? "");
  const cat = editable.find((c) => c.id === catId) ?? editable[0];
  const save = useUpdateWheelCategory();

  const [name, setName] = useState("");
  const [tagline, setTagline] = useState("");
  const [wheel, setWheel] = useState("");
  const [items, setItems] = useState<DraftProduct[]>([]);
  const [open, setOpen] = useState<string | null>(null);

  // Load the chosen category into the form (when switching, or after a save refreshes the data).
  const loaded = useMemo(() => JSON.stringify(cat), [cat]);
  useEffect(() => {
    if (!cat) return;
    setName(cat.name); setTagline(cat.tagline); setWheel(cat.wheel.join("\n"));
    setItems(cat.products.map(toDraft)); setOpen(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded]);

  const allProducts = useMemo(
    () => data.categories.flatMap((c) => c.products.map((p) => ({ id: p.id, name: p.name }))),
    [data.categories]
  );
  const pickerOptions = useMemo(() => {
    // include unsaved new products in this category so they can be linked straight away
    const inCat = new Set(items.map((i) => i.id));
    return [...allProducts.filter((p) => !inCat.has(p.id) || items.some((i) => i.id === p.id && !i.isNew)), ...items.filter((i) => i.isNew).map((i) => ({ id: i.id, name: i.name || i.id }))];
  }, [allProducts, items]);

  if (!cat) return null;

  const patch = (id: string, p: Partial<DraftProduct>) => setItems((arr) => arr.map((x) => (x.id === id ? { ...x, ...p } : x)));
  const move = (i: number, d: number) => setItems((arr) => {
    const j = i + d; if (j < 0 || j >= arr.length) return arr;
    const n = [...arr]; [n[i], n[j]] = [n[j], n[i]]; return n;
  });
  const remove = (id: string) => {
    if (!window.confirm("Delete this product? It is also removed from customer needs and other products' related lists once you save.")) return;
    setItems((arr) => arr.filter((x) => x.id !== id));
  };
  const add = () => {
    const taken = new Set([...allProducts.map((p) => p.id), ...items.map((i) => i.id)]);
    let id = "new-product", n = 2;
    while (taken.has(id)) id = `new-product-${n++}`;
    const d: DraftProduct = { ...toDraft({ id, name: "", what: "", offer: "", ideal: [], benefits: [], opp: "", help: "" }), isNew: true };
    setItems((arr) => [...arr, d]); setOpen(id);
  };

  const submit = () => {
    const prods = items.map((d) => {
      // a new product gets its address (id) from its name
      if (d.isNew) {
        const taken = new Set([...allProducts.map((p) => p.id), ...items.filter((x) => x !== d).map((x) => x.id)]);
        let id = slugify(d.name), n = 2; const base = id;
        while (taken.has(id) && id !== d.id) id = `${base}-${n++}`;
        return fromDraft({ ...d, id });
      }
      return fromDraft(d);
    });
    const bad = prods.find((p) => !p.name);
    if (bad) { toast.error("Every product needs a name."); return; }
    const w = lines(wheel);
    if (!name.trim() || w.length === 0 || w.length > 3) { toast.error("Give the category a name and a wheel label of 1 to 3 lines."); return; }
    save.mutate(
      { id: cat.id, name: name.trim(), tagline: tagline.trim(), wheel: w, products: prods },
      {
        onSuccess: () => toast.success(`${name.trim()} saved`),
        onError: (e: any) => toast.error(e?.response?.data?.message || "Could not save. Check the fields and try again."),
      }
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Category">
          <Select value={cat.id} onValueChange={setCatId}>
            <SelectTrigger className="w-64"><SelectValue /></SelectTrigger>
            <SelectContent>{editable.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
          </Select>
        </Field>
        <Button onClick={submit} disabled={save.isPending} className="ml-auto gap-1.5"><Save className="size-4" />{save.isPending ? "Saving…" : "Save this category"}</Button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Field label="Name"><Input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} /></Field>
        <Field label="Tagline" hint="Shown under the category name."><Input value={tagline} onChange={(e) => setTagline(e.target.value)} maxLength={200} /></Field>
        <Field label="Label on the wheel" hint="1 to 3 short lines, one per line.">
          <Textarea rows={2} value={wheel} onChange={(e) => setWheel(e.target.value)} />
        </Field>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">Products ({items.length})</h3>
          <Button variant="outline" size="sm" className="gap-1.5" onClick={add} disabled={items.length >= 30}><Plus className="size-4" />Add product</Button>
        </div>

        {items.map((p, i) => {
          const isOpen = open === p.id;
          return (
            <div key={p.id} className="rounded-lg border bg-card">
              <div className="flex items-center gap-2 px-3 py-2">
                <button type="button" className="flex flex-1 items-center gap-2 text-left" onClick={() => setOpen(isOpen ? null : p.id)}>
                  {isOpen ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                  <span className="font-medium">{p.name || <em className="text-muted-foreground">New product</em>}</span>
                  {p.isNew && <span className="rounded bg-blue-100 px-1.5 text-[11px] text-blue-800">new, not saved</span>}
                </button>
                <Button variant="ghost" size="icon" className="size-7" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp className="size-4" /></Button>
                <Button variant="ghost" size="icon" className="size-7" aria-label="Move down" disabled={i === items.length - 1} onClick={() => move(i, 1)}><ArrowDown className="size-4" /></Button>
                <Button variant="ghost" size="icon" className="size-7 text-red-600" aria-label="Delete product" disabled={items.length <= 1} onClick={() => remove(p.id)}><Trash2 className="size-4" /></Button>
              </div>

              {isOpen && (
                <div className="grid gap-4 border-t p-4 md:grid-cols-2">
                  <Field label="Name"><Input value={p.name} maxLength={120} onChange={(e) => patch(p.id, { name: e.target.value })} /></Field>
                  <Field label="Promo tag (optional)" hint="A short badge, e.g. “New”."><Input value={p.promo} maxLength={60} onChange={(e) => patch(p.id, { promo: e.target.value })} /></Field>
                  <div className="md:col-span-2"><Field label="One-line description" hint="Shown on the product card."><Input value={p.what} maxLength={300} onChange={(e) => patch(p.id, { what: e.target.value })} /></Field></div>
                  <div className="md:col-span-2"><Field label="What does ICTGlobe offer?"><Textarea rows={4} value={p.offer} maxLength={2500} onChange={(e) => patch(p.id, { offer: e.target.value })} /></Field></div>
                  <Field label="Ideal for" hint="One per line."><Textarea rows={4} value={p.ideal} onChange={(e) => patch(p.id, { ideal: e.target.value })} /></Field>
                  <Field label="Key benefits" hint="One per line."><Textarea rows={4} value={p.benefits} onChange={(e) => patch(p.id, { benefits: e.target.value })} /></Field>
                  <div className="md:col-span-2"><Field label="Sales opportunity"><Textarea rows={3} value={p.opp} maxLength={1500} onChange={(e) => patch(p.id, { opp: e.target.value })} /></Field></div>
                  <Field label="Try asking (optional)" hint="One question per line."><Textarea rows={3} value={p.ask} onChange={(e) => patch(p.id, { ask: e.target.value })} /></Field>
                  <Field label="Try saying (optional)"><Textarea rows={3} value={p.say} maxLength={400} onChange={(e) => patch(p.id, { say: e.target.value })} /></Field>
                  <div className="md:col-span-2"><Field label="Technical details (optional)" hint="One per line. Shown collapsed."><Textarea rows={4} value={p.tech} onChange={(e) => patch(p.id, { tech: e.target.value })} /></Field></div>
                  <div className="md:col-span-2"><Field label="Need help? (next step)"><Textarea rows={2} value={p.help} maxLength={600} onChange={(e) => patch(p.id, { help: e.target.value })} /></Field></div>
                  <div className="md:col-span-2">
                    <Field label="Sell it with / Related">
                      <ProductPicker
                        value={p.related.filter((r): r is string => typeof r === "string")}
                        onChange={(ids) => patch(p.id, { related: [...ids, ...p.related.filter((r) => typeof r !== "string")] })}
                        options={pickerOptions} exclude={p.id}
                      />
                      {p.related.some((r) => typeof r !== "string") && (
                        <p className="text-xs text-muted-foreground">Category links ({p.related.filter((r) => typeof r !== "string").map((r: any) => r.label).join(", ")}) are kept as they are.</p>
                      )}
                    </Field>
                  </div>
                  <div className="flex flex-wrap gap-6 md:col-span-2">
                    <label className="flex items-center gap-2 text-sm"><Checkbox checked={p.reseller} onCheckedChange={(v) => patch(p.id, { reseller: v === true })} />Reseller tool</label>
                    <label className="flex items-center gap-2 text-sm"><Checkbox checked={p.verify} onCheckedChange={(v) => patch(p.id, { verify: v === true })} />Show “confirm scope and pricing” note</label>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------- Customer needs ---------------- */
function NeedsAndContact({ data }: { data: WheelData }) {
  const save = useUpdateWheelSettings();
  const [needs, setNeeds] = useState<WheelNeed[]>([]);
  const [contact, setContact] = useState<WheelContact | null>(null);
  const loaded = useMemo(() => JSON.stringify([data.needs, data.contact]), [data.needs, data.contact]);
  useEffect(() => {
    setNeeds(data.needs.map((n) => ({ ...n, ids: [...n.ids] })));
    setContact(data.contact ? { ...data.contact, crm: { ...data.contact.crm } } : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded]);

  const options = useMemo(() => data.categories.flatMap((c) => c.products.map((p) => ({ id: p.id, name: p.name }))), [data.categories]);

  const submit = () => {
    if (!contact) return;
    if (needs.some((n) => !n.label.trim())) { toast.error("Every customer need needs a label."); return; }
    save.mutate(
      { needs: needs.map((n) => ({ label: n.label.trim(), ids: n.ids })), contact },
      {
        onSuccess: () => toast.success("Saved"),
        onError: (e: any) => toast.error(e?.response?.data?.message || "Could not save. Check the links and email addresses."),
      }
    );
  };

  const setC = (k: keyof WheelContact, v: string) => setContact((c) => (c ? { ...c, [k]: v } : c));
  const setCrm = (k: keyof WheelContact["crm"], v: string) => setContact((c) => (c ? { ...c, crm: { ...c.crm, [k]: v } } : c));

  return (
    <div className="space-y-8">
      <div className="flex justify-end">
        <Button onClick={submit} disabled={save.isPending || !contact} className="gap-1.5"><Save className="size-4" />{save.isPending ? "Saving…" : "Save needs and contact"}</Button>
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-semibold">Customer needs</h3>
            <p className="text-xs text-muted-foreground">The chips on the wheel's overview. Each one lists the products to suggest.</p>
          </div>
          <Button variant="outline" size="sm" className="gap-1.5" disabled={needs.length >= 20} onClick={() => setNeeds((n) => [...n, { label: "", ids: [] }])}><Plus className="size-4" />Add need</Button>
        </div>
        {needs.map((n, i) => (
          <div key={i} className="space-y-3 rounded-lg border bg-card p-3">
            <div className="flex items-center gap-2">
              <Input value={n.label} maxLength={120} placeholder="e.g. Faster internet" onChange={(e) => setNeeds((arr) => arr.map((x, k) => (k === i ? { ...x, label: e.target.value } : x)))} />
              <Button variant="ghost" size="icon" className="size-8 text-red-600" aria-label="Delete need" onClick={() => setNeeds((arr) => arr.filter((_, k) => k !== i))}><Trash2 className="size-4" /></Button>
            </div>
            <ProductPicker value={n.ids} options={options} onChange={(ids) => setNeeds((arr) => arr.map((x, k) => (k === i ? { ...x, ids: ids.slice(0, 10) } : x)))} />
          </div>
        ))}
      </section>

      {contact && (
        <section className="space-y-4">
          <div>
            <h3 className="font-semibold">Contact details</h3>
            <p className="text-xs text-muted-foreground">Shown in the “Talk to …” banner and the “Need help?” section.</p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            <Field label="Contact name" hint="Shown under the “Talk to an ICTGlobe professional” banner."><Input value={contact.crm.name} onChange={(e) => setCrm("name", e.target.value)} /></Field>
            <Field label="Role (optional)"><Input value={contact.crm.role} onChange={(e) => setCrm("role", e.target.value)} /></Field>
            <Field label="Initials" hint="Shown in the round badge."><Input value={contact.crm.initials} maxLength={4} onChange={(e) => setCrm("initials", e.target.value)} /></Field>
            <Field label="Second phone (optional)"><Input value={contact.crm.office} onChange={(e) => setCrm("office", e.target.value)} /></Field>
            <Field label="Phone number"><Input value={contact.crm.mobile} onChange={(e) => setCrm("mobile", e.target.value)} /></Field>
            <Field label="Email shown"><Input type="email" value={contact.crm.email} onChange={(e) => setCrm("email", e.target.value)} /></Field>
            <Field label="Send emails to (testing)" hint="Leave empty to send to the email shown. While testing, enter your own address here."><Input type="email" value={contact.crm.sendTo ?? ""} onChange={(e) => setCrm("sendTo", e.target.value)} /></Field>
            <Field label="Website address" hint="Must start with https://"><Input value={contact.crm.web} onChange={(e) => setCrm("web", e.target.value)} /></Field>
            <Field label="Website label"><Input value={contact.crm.webLabel} onChange={(e) => setCrm("webLabel", e.target.value)} /></Field>
          </div>
          <h4 className="pt-2 text-sm font-semibold">ICTGlobe support</h4>
          <div className="grid gap-4 md:grid-cols-3">
            <Field label="Support phone (local)"><Input value={contact.phoneLocal} onChange={(e) => setC("phoneLocal", e.target.value)} /></Field>
            <Field label="Support phone (international)"><Input value={contact.phoneIntl} onChange={(e) => setC("phoneIntl", e.target.value)} /></Field>
            <Field label="Support email"><Input type="email" value={contact.email} onChange={(e) => setC("email", e.target.value)} /></Field>
            <Field label="Support ticket link" hint="Must start with https://"><Input value={contact.ticket} onChange={(e) => setC("ticket", e.target.value)} /></Field>
            <Field label="ICTGlobe website" hint="Must start with https://"><Input value={contact.site} onChange={(e) => setC("site", e.target.value)} /></Field>
          </div>
        </section>
      )}
    </div>
  );
}

export function ProductWheelEditor({ data, initialCategoryId }: { data: WheelData; initialCategoryId?: string | null }) {
  const canCategories = (data.permissions.categories ?? []).length > 0;
  const canSettings = !!data.permissions.settings;
  return (
    <div className="rounded-xl border bg-background p-4 md:p-6">
      <Tabs defaultValue={canCategories ? "categories" : "needs"}>
        <TabsList>
          {canCategories && <TabsTrigger value="categories">Categories &amp; products</TabsTrigger>}
          {canSettings && <TabsTrigger value="needs">Customer needs &amp; contact</TabsTrigger>}
        </TabsList>
        {canCategories && <TabsContent value="categories" className="pt-4"><CategoryEditor data={data} initialCategoryId={initialCategoryId} /></TabsContent>}
        {canSettings && <TabsContent value="needs" className="pt-4"><NeedsAndContact data={data} /></TabsContent>}
      </Tabs>
    </div>
  );
}
