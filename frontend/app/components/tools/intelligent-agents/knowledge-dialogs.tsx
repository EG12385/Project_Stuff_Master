import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAddKnowledge, useUpdateKnowledge, type ColumnRole, type KnowledgeData, type KnowledgeSource, type QaRow } from "@/hooks/use-agents";

/* The three ways to give an agent knowledge. Everything is saved as a DRAFT: an Agent Creator approves it afterwards. */

const Field = ({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) => (
  <div className="space-y-1.5">
    <Label className="t-small font-medium">{label}</Label>
    {children}
    {hint && <p className="t-small text-muted-foreground">{hint}</p>}
  </div>
);
const fail = (e: any) => toast.error(e?.response?.data?.message || "Could not save. Please try again.");

/* ---------------- write or edit questions and answers ---------------- */
export function QaDialog({ slug, open, source, onClose }: { slug: string; open: boolean; source: KnowledgeSource | null; onClose: () => void }) {
  const add = useAddKnowledge(slug);
  const update = useUpdateKnowledge(slug);
  const [name, setName] = useState("");
  const [rows, setRows] = useState<QaRow[]>([]);
  useEffect(() => {
    if (!open) return;
    setName(source?.name ?? "");
    setRows(source?.preview.qa?.length ? source.preview.qa.map((q) => ({ ...q })) : [{ question: "", answer: "", sources: "" }]);
  }, [open, source]);
  const set = (i: number, patch: Partial<QaRow>) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const filled = rows.filter((r) => r.question.trim() && r.answer.trim());
  const tooBig = !!source && source.qaCount > (source.preview.qa?.length ?? 0); // the page holds up to 100 questions to edit

  const save = () => {
    if (!name.trim()) { toast.error("Give the set a name."); return; }
    if (!filled.length) { toast.error("Add at least one question with its answer."); return; }
    const done = { onSuccess: () => { toast.success(source ? "Saved. It is a Draft again and needs approving." : "Saved as a Draft. Approve it to let the agent use it."); onClose(); }, onError: fail };
    if (source) update.mutate({ id: source.id, body: { name: name.trim(), qa: filled } }, done);
    else add.mutate({ kind: "qa", name: name.trim(), qa: filled }, done);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader className="text-left">
          <DialogTitle>{source ? "Edit questions and answers" : "Write questions and answers"}</DialogTitle>
          <DialogDescription>The answers you approve here are the wording the agent leans on. Keep them short and exact. Prices, emails and phone numbers are masked when saved.</DialogDescription>
        </DialogHeader>
        {tooBig && <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 t-small text-amber-900">This set has {source?.qaCount} questions, too many to edit here. Change the sheet and upload it again instead.</p>}
        <Field label="Name of this set"><Input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="e.g. Product FAQ" /></Field>
        <div className="space-y-3">
          {rows.map((r, i) => (
            <div key={i} className="space-y-2 rounded-lg border p-3">
              <div className="flex items-start gap-2">
                <Input aria-label={`Question ${i + 1}`} value={r.question} maxLength={400} onChange={(e) => set(i, { question: e.target.value })} placeholder="Question" />
                <Button type="button" variant="ghost" size="icon" aria-label={`Remove question ${i + 1}`} onClick={() => setRows((x) => x.filter((_, j) => j !== i))}><Trash2 className="size-4" /></Button>
              </div>
              <Textarea aria-label={`Answer ${i + 1}`} rows={3} value={r.answer} maxLength={1200} onChange={(e) => set(i, { answer: e.target.value })} placeholder="The approved answer" />
            </div>
          ))}
          <Button type="button" variant="outline" size="sm" className="gap-1.5" disabled={rows.length >= 500} onClick={() => setRows((x) => [...x, { question: "", answer: "", sources: "" }])}><Plus className="size-3.5" />Add a question</Button>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={add.isPending || update.isPending || tooBig}>{add.isPending || update.isPending ? "Saving..." : "Save"}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ---------------- add a web page ---------------- */
export function LinkDialog({ slug, open, hosts, onClose }: { slug: string; open: boolean; hosts: string[]; onClose: () => void }) {
  const add = useAddKnowledge(slug);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  useEffect(() => { if (open) { setName(""); setUrl(""); } }, [open]);
  const save = () => {
    if (!name.trim() || !url.trim()) { toast.error("Give the page a name and an address."); return; }
    add.mutate({ kind: "link", name: name.trim(), url: url.trim() }, { onSuccess: () => { toast.success("Page copied as a Draft. Check the preview, then approve it."); onClose(); }, onError: fail });
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader className="text-left">
          <DialogTitle>Add a web page</DialogTitle>
          <DialogDescription>SLiM copies the text of the page now and keeps the copy. The agent never visits the website. Use Refresh later to copy it again; if the page changed it goes back to Draft.</DialogDescription>
        </DialogHeader>
        <Field label="Name"><Input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="e.g. Fibre product page" /></Field>
        <Field label="Address" hint={`Only https:// pages on: ${hosts.join(", ")}. An admin can add websites in the server settings (AGENT_LINK_HOSTS).`}>
          <Input value={url} maxLength={400} onChange={(e) => setUrl(e.target.value)} placeholder="https://www.ictglobe.com/..." />
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={add.isPending}>{add.isPending ? "Copying the page..." : "Copy the page"}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ---------------- upload a sheet ---------------- */
type Mode = "table" | "qa" | "client" | "pairs" | "names";
type PairCols = { has: string; missing: string; suggest: string; why: string };
const PAIR_LABEL: Record<keyof PairCols, string> = { has: "What the client has", missing: "What the client does not have (optional)", suggest: "What to suggest", why: "Why it suits them (optional)" };
interface Parsed { fileName: string; sheets: Record<string, string[][]>; sheet: string }

// Columns that usually hold personal details or money start as "Do not import". The creator can still switch them on.
const RISKY = /e-?mail|phone|mobile|cell|tel|contact|cost|price|amount|commission|margin|password|passport|id number|bank|account number/i;

const ROLE_LABEL: Record<ColumnRole, string> = { use: "Use", title: "Use, and use as the title", key: "Client code (billing account code)", skip: "Do not import", code: "Item code", name: "Plain product name", has: "What the client has", missing: "What the client does not have", suggest: "What to suggest", why: "Why it suits them" };

export function UploadDialog({ slug, open, data, onClose }: { slug: string; open: boolean; data: KnowledgeData | undefined; onClose: () => void }) {
  const add = useAddKnowledge(slug);
  const [parsed, setParsed] = useState<Parsed | null>(null);
  const [mode, setMode] = useState<Mode>("table");
  const [name, setName] = useState("");
  const [map, setMap] = useState<Record<string, ColumnRole>>({});
  const [qCol, setQCol] = useState(""); const [aCol, setACol] = useState("");
  const [pairs, setPairs] = useState<PairCols>({ has: "", missing: "", suggest: "", why: "" });
  const [nm, setNm] = useState({ code: "", name: "" });
  const [reading, setReading] = useState(false);

  useEffect(() => { if (open) { setParsed(null); setMode("table"); setName(""); setMap({}); setQCol(""); setACol(""); setPairs({ has: "", missing: "", suggest: "", why: "" }); setNm({ code: "", name: "" }); } }, [open]);

  const rowsOf = (p: Parsed) => p.sheets[p.sheet] ?? [];
  const headers = parsed ? (rowsOf(parsed)[0] ?? []).map((h) => String(h ?? "").trim()) : [];
  const body = parsed ? rowsOf(parsed).slice(1) : [];

  const chooseSheet = (p: Parsed, sheet: string) => {
    const hs = (p.sheets[sheet]?.[0] ?? []).map((h) => String(h ?? "").trim());
    setParsed({ ...p, sheet });
    setMap(Object.fromEntries(hs.filter(Boolean).map((h) => [h, (RISKY.test(h) ? "skip" : "use") as ColumnRole]))); // personal or money columns start as Do not import
    setQCol(hs.find((h) => /question|vraag/i.test(h)) ?? hs[0] ?? "");
    setACol(hs.find((h) => /answer|antwoord/i.test(h)) ?? hs[1] ?? "");
    const missing = hs.find((h) => /not have|missing|lacks|without/i.test(h)) ?? "";
    setPairs({ missing, has: hs.find((h) => h !== missing && /\bhas\b|\bhave\b|currently/i.test(h)) ?? "", suggest: hs.find((h) => /suggest|add-?on|offer/i.test(h)) ?? "", why: hs.find((h) => /why|reason|benefit/i.test(h)) ?? "" });
    setNm({ code: hs.find((h) => /code|item/i.test(h)) ?? hs[0] ?? "", name: hs.find((h) => /name|description|product/i.test(h) && !/code/i.test(h)) ?? hs[1] ?? "" });
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    if (!/\.(xlsx|xls|csv)$/i.test(file.name)) { toast.error("Please choose an Excel (.xlsx, .xls) or .csv file."); return; }
    if (file.size > 8 * 1024 * 1024) { toast.error("That file is larger than 8 MB. Send fewer rows."); return; }
    setReading(true);
    try {
      const XLSX = (await import("xlsx")) as any; // loaded only when someone uploads
      const wb = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: false });
      const sheets: Record<string, string[][]> = {};
      for (const n of wb.SheetNames) sheets[n] = (XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: false, defval: "" }) as any[][]).map((r) => r.map((c) => String(c ?? "")));
      const first = wb.SheetNames.find((n: string) => (sheets[n]?.length ?? 0) > 1) ?? wb.SheetNames[0];
      if (!first || !sheets[first]?.length) { toast.error("That file has no data."); return; }
      const p = { fileName: file.name, sheets, sheet: first };
      setName(file.name.replace(/\.[^.]+$/, ""));
      chooseSheet(p, first);
    } catch {
      toast.error("That file could not be read. Is it a normal Excel or .csv file?");
    } finally { setReading(false); }
  };

  const setRole = (h: string, role: ColumnRole) => setMap((m) => {
    const next = { ...m, [h]: role };
    if (role === "key") for (const k of Object.keys(next)) if (k !== h && next[k] === "key") next[k] = "use"; // only one client code
    return next;
  });

  const save = () => {
    if (!parsed) return;
    if (!name.trim()) { toast.error("Give the source a name."); return; }
    const limits = data?.limits;
    if (limits && body.length > limits.rows) { toast.error(`That sheet has ${body.length} rows. At most ${limits.rows} are allowed.`); return; }
    const done = { onSuccess: () => { toast.success("Saved as a Draft. Check the preview, then approve it."); onClose(); }, onError: fail };
    if (mode === "qa") {
      if (!qCol || !aCol || qCol === aCol) { toast.error("Choose a different column for the questions and for the answers."); return; }
      const qi = headers.indexOf(qCol), ai = headers.indexOf(aCol);
      const qa = body.map((r) => ({ question: r[qi] ?? "", answer: r[ai] ?? "" })).filter((r) => r.question.trim() && r.answer.trim());
      if (!qa.length) { toast.error("No rows with both a question and an answer."); return; }
      add.mutate({ kind: "qa", name: name.trim(), qa }, done);
      return;
    }
    if (mode === "names") {
      if (!nm.code || !nm.name || nm.code === nm.name) { toast.error("Choose one column for the item code and a different column for the plain name."); return; }
      const extra = headers.filter((h) => h && h !== nm.code && h !== nm.name && /customers|category|used/i.test(h));
      const cols = [nm.code, nm.name, ...extra];
      add.mutate({
        kind: "table", name: name.trim(), fileName: parsed.fileName, purpose: "names",
        headers: cols, rows: body.map((r) => cols.map((h) => r[headers.indexOf(h)] ?? "")),
        mapping: Object.fromEntries(cols.map((h, i) => [h, (i === 0 ? "code" : i === 1 ? "name" : "use") as ColumnRole])),
      }, done);
      return;
    }
    if (mode === "pairs") {
      const chosen = (Object.keys(pairs) as (keyof PairCols)[]).filter((k) => pairs[k]);
      if (!pairs.has || !pairs.suggest) { toast.error("Choose the column for what the client has and the column for what to suggest."); return; }
      if (new Set(chosen.map((k) => pairs[k])).size !== chosen.length) { toast.error("Each rule column must be a different column of the sheet."); return; }
      add.mutate({
        kind: "table", name: name.trim(), fileName: parsed.fileName, purpose: "pairs",
        headers: chosen.map((k) => pairs[k]), rows: body.map((r) => chosen.map((k) => r[headers.indexOf(pairs[k])] ?? "")),
        mapping: Object.fromEntries(chosen.map((k) => [pairs[k], k as ColumnRole])),
      }, done);
      return;
    }
    // Only the columns that are kept are sent. "Do not import" columns never leave your computer.
    const kept = headers.map((h, i) => ({ h, i })).filter((c) => c.h && (map[c.h] ?? "skip") !== "skip");
    if (!kept.length) { toast.error("Choose at least one column to import."); return; }
    if (mode === "client" && kept.filter((c) => map[c.h] === "key").length !== 1) { toast.error("Mark exactly one column as the client code (the billing account code)."); return; }
    add.mutate({
      kind: "table", name: name.trim(), fileName: parsed.fileName, clientData: mode === "client",
      headers: kept.map((c) => c.h), rows: body.map((r) => kept.map((c) => r[c.i] ?? "")),
      mapping: Object.fromEntries(kept.map((c) => [c.h, map[c.h]])),
    }, done);
  };

  const sheetNames = parsed ? Object.keys(parsed.sheets) : [];
  const clientBlocked = mode === "client" && data && !data.agent.sensitive;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[94vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader className="text-left">
          <DialogTitle>Upload a sheet</DialogTitle>
          <DialogDescription>Choose an Excel or .csv file, say what it is, and pick the columns to keep. Columns you do not import are never sent to SLiM. Emails, phone numbers and ID numbers in kept columns are masked.</DialogDescription>
        </DialogHeader>

        {!parsed ? (
          <div className="space-y-3">
            <input type="file" accept=".xlsx,.xls,.csv" aria-label="Choose a sheet" onChange={(e) => onFile(e.target.files?.[0])} className="block w-full cursor-pointer rounded-lg border border-dashed p-6 t-small file:mr-4 file:rounded-md file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-primary-foreground" />
            {reading && <p className="t-small text-muted-foreground">Reading the file...</p>}
            <p className="t-small text-muted-foreground">The first row must hold the column headings. Up to {data?.limits.rows ?? 5000} rows and {data?.limits.columns ?? 30} columns.</p>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name"><Input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} /></Field>
              {sheetNames.length > 1 && (
                <Field label="Sheet in the file">
                  <Select value={parsed.sheet} onValueChange={(v) => chooseSheet(parsed, v)}>
                    <SelectTrigger className="w-full" aria-label="Sheet"><SelectValue /></SelectTrigger>
                    <SelectContent>{sheetNames.map((n) => <SelectItem key={n} value={n}>{n}</SelectItem>)}</SelectContent>
                  </Select>
                </Field>
              )}
            </div>

            <Field label="What is in this sheet?">
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5" role="radiogroup" aria-label="What is in this sheet">
                {([
                  ["table", "An information table", "Each row is a piece of knowledge, such as a product list."],
                  ["qa", "Questions and answers", "One column of questions, one of approved answers."],
                  ["client", "Client data", "Rows about named clients, found by client code. Only for agents that read client data."],
                  ["pairs", "Add-on rules", "If the client has X and not Y, suggest Z. Used to find opportunities for one client."],
                  ["names", "Product names", "Turns billing item codes into plain product names in the agent's answers."],
                ] as [Mode, string, string][]).map(([m, title, help]) => (
                  <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => setMode(m)}
                    className={`rounded-lg border p-3 text-left t-small transition-colors ${mode === m ? "border-primary bg-primary/5" : "hover:bg-muted/50"}`}>
                    <span className="font-medium">{title}</span><span className="block t-small text-muted-foreground">{help}</span>
                  </button>
                ))}
              </div>
            </Field>
            {clientBlocked && <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 t-small text-amber-900">{data?.agent.name} is not marked as reading client data. Tick that on its Model &amp; data tab first, so it is limited to a local model.</p>}

            {mode === "names" ? (
              <div className="grid gap-4 sm:grid-cols-2">
                {(["code", "name"] as const).map((k) => (
                  <Field key={k} label={k === "code" ? "Item code column" : "Plain product name column"}>
                    <Select value={nm[k] || "none"} onValueChange={(v) => setNm((p) => ({ ...p, [k]: v === "none" ? "" : v }))}>
                      <SelectTrigger className="w-full" aria-label={k === "code" ? "Item code column" : "Plain product name column"}><SelectValue /></SelectTrigger>
                      <SelectContent>{headers.filter(Boolean).map((h) => <SelectItem key={h} value={h}>{h}</SelectItem>)}</SelectContent>
                    </Select>
                  </Field>
                ))}
              </div>
            ) : mode === "pairs" ? (
              <div className="grid gap-4 sm:grid-cols-2">
                {(Object.keys(PAIR_LABEL) as (keyof PairCols)[]).map((k) => (
                  <Field key={k} label={PAIR_LABEL[k]} hint={k === "has" || k === "missing" ? "Several products in one cell: separate them with |" : undefined}>
                    <Select value={pairs[k] || "none"} onValueChange={(v) => setPairs((p) => ({ ...p, [k]: v === "none" ? "" : v }))}>
                      <SelectTrigger className="w-full" aria-label={PAIR_LABEL[k]}><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {(k === "missing" || k === "why") && <SelectItem value="none">(none)</SelectItem>}
                        {headers.filter(Boolean).map((h) => <SelectItem key={h} value={h}>{h}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </Field>
                ))}
              </div>
            ) : mode === "qa" ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Column with the questions">
                  <Select value={qCol} onValueChange={setQCol}><SelectTrigger className="w-full" aria-label="Question column"><SelectValue /></SelectTrigger><SelectContent>{headers.filter(Boolean).map((h) => <SelectItem key={h} value={h}>{h}</SelectItem>)}</SelectContent></Select>
                </Field>
                <Field label="Column with the approved answers">
                  <Select value={aCol} onValueChange={setACol}><SelectTrigger className="w-full" aria-label="Answer column"><SelectValue /></SelectTrigger><SelectContent>{headers.filter(Boolean).map((h) => <SelectItem key={h} value={h}>{h}</SelectItem>)}</SelectContent></Select>
                </Field>
              </div>
            ) : (
              <Field label="Columns" hint={(mode === "client" ? "Mark the billing account code as the client code. " : "") + "Columns that look personal or like money (emails, phone numbers, amounts) start as Do not import. Switch on only what the agent really needs."}>
                <div className="overflow-x-auto rounded-lg border">
                  <table className="w-full t-small">
                    <thead><tr className="border-b bg-muted/50 text-left"><th className="p-2 font-medium">Column</th><th className="p-2 font-medium">Example</th><th className="p-2 font-medium">What to do</th></tr></thead>
                    <tbody>
                      {headers.map((h, i) => h && (
                        <tr key={i} className="border-b last:border-0">
                          <td className="p-2 font-medium">{h}</td>
                          <td className="max-w-[220px] truncate p-2 text-muted-foreground">{body.find((r) => r[i])?.[i] ?? ""}</td>
                          <td className="p-2">
                            <Select value={map[h] ?? "skip"} onValueChange={(v) => setRole(h, v as ColumnRole)}>
                              <SelectTrigger className="w-full sm:w-72" aria-label={`What to do with ${h}`}><SelectValue /></SelectTrigger>
                              <SelectContent>
                                {(["use", "title", "key", "skip"] as ColumnRole[]).filter((r) => r !== "key" || mode === "client").map((r) => <SelectItem key={r} value={r}>{ROLE_LABEL[r]}</SelectItem>)}
                              </SelectContent>
                            </Select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Field>
            )}
            <p className="t-small text-muted-foreground">{body.length} rows found.</p>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          {parsed && <Button onClick={save} disabled={add.isPending || !!clientBlocked}>{add.isPending ? "Saving..." : "Save as Draft"}</Button>}
        </div>
      </DialogContent>
    </Dialog>
  );
}
