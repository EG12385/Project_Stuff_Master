import { useState } from "react";
import { Link } from "react-router";
import { AlertTriangle, ArrowLeft, BookOpen, CheckCircle2, FileSpreadsheet, Link2, MessageSquareText, Pencil, Plus, RefreshCw, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { useAgentCatalog, useDeleteKnowledge, useKnowledgeQuery, useRefreshKnowledge, useUpdateKnowledge, type KnowledgeSource } from "@/hooks/use-agents";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { LinkDialog, QaDialog, UploadDialog } from "./knowledge-dialogs";
import { KnowledgeViewer } from "./knowledge-viewer";

/* The knowledge base of one agent. Agents never connect to Metabase, Aluxium or a website: they read the copies kept
   here. Every source is a Draft until an Agent Creator approves it, and only approved sources are used. */

const KIND = {
  qa: { label: "Questions and answers", Icon: MessageSquareText },
  table: { label: "Sheet", Icon: FileSpreadsheet },
  link: { label: "Web page", Icon: Link2 },
} as const;

const when = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString("en-ZA", { day: "numeric", month: "short", year: "numeric" }) : "");

function Preview({ s }: { s: KnowledgeSource }) {
  const p = s.preview;
  if (s.kind === "table" && p.columns && p.rows) {
    return (
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-xs">
          <thead><tr className="border-b bg-muted/50 text-left">{p.columns.map((c) => <th key={c.name} className="p-2 font-medium">{c.name}{c.role === "key" ? " (client code)" : ["has", "missing", "suggest", "why", "code", "name"].includes(c.role) ? ` (${c.role})` : ""}</th>)}</tr></thead>
          <tbody>{p.rows.slice(0, 5).map((r, i) => <tr key={i} className="border-b last:border-0">{r.map((c, j) => <td key={j} className="max-w-[220px] truncate p-2">{c}</td>)}</tr>)}</tbody>
        </table>
        {s.rowCount > 5 && <p className="p-2 text-xs text-muted-foreground">Showing 5 of {s.rowCount} rows.</p>}
      </div>
    );
  }
  if (s.kind === "qa" && p.qa) {
    return (
      <div className="space-y-2">
        {p.qa.slice(0, 5).map((q, i) => <div key={i} className="rounded-lg border p-2 text-sm"><p className="font-medium">{q.question}</p><p className="text-muted-foreground">{q.answer}</p></div>)}
        {s.qaCount > 5 && <p className="text-xs text-muted-foreground">Showing 5 of {s.qaCount} questions.</p>}
      </div>
    );
  }
  return <p className="max-h-48 overflow-y-auto whitespace-pre-line rounded-lg border p-3 text-sm text-muted-foreground">{p.text}{s.textChars > 1500 ? " ..." : ""}</p>;
}

function SourceCard({ slug, s, onEdit, onOpen }: { slug: string; s: KnowledgeSource; onEdit: (s: KnowledgeSource) => void; onOpen: (s: KnowledgeSource) => void }) {
  const update = useUpdateKnowledge(slug);
  const refresh = useRefreshKnowledge(slug);
  const remove = useDeleteKnowledge(slug);
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const { label, Icon } = KIND[s.kind];
  const approved = s.status === "approved";
  const flagged = s.flags.length > 0;
  const err = (e: any) => toast.error(e?.response?.data?.message || "Something went wrong. Please try again.");

  const counts = s.kind === "qa" ? `${s.qaCount} questions` : s.kind === "table" ? `${s.rowCount} rows, ${s.columns.length} columns` : `${s.textChars.toLocaleString("en-ZA")} characters`;
  return (
    <Card className="gap-3 p-4">
      <div className="flex flex-wrap items-start gap-3">
        <Icon className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{s.name}</p>
          <p className="text-sm text-muted-foreground">
            {label}{s.fileName ? `, from ${s.fileName}` : ""} · {counts} · added {when(s.createdAt)}{s.createdByName ? ` by ${s.createdByName}` : ""}
          </p>
          {s.kind === "link" && <p className="truncate text-xs text-muted-foreground">{s.url} · copied {when(s.fetchedAt)}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {s.clientData && <span className="rounded-full border border-violet-300 bg-violet-50 px-2 py-0.5 text-xs text-violet-900">Client data</span>}
          {s.purpose === "pairs" && <span className="rounded-full border border-sky-300 bg-sky-50 px-2 py-0.5 text-xs text-sky-900">Add-on rules</span>}
          {s.purpose === "names" && <span className="rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-xs text-emerald-900">Product names</span>}
          {approved
            ? <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-xs text-emerald-900"><CheckCircle2 className="size-3" />Approved{s.approvedBy ? ` by ${s.approvedBy}` : ""}</span>
            : <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs text-amber-900">Draft, not used yet</span>}
        </div>
      </div>

      {flagged && (
        <p role="alert" className="flex items-start gap-2 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-900">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <span>Text that looks like instructions to the agent was found ({s.flags.slice(0, 3).map((f) => f.where).join("; ")}{s.flags.length > 3 ? "; ..." : ""}). This source cannot be approved. Remove that text and add it again.</span>
        </p>
      )}
      {s.changedSinceApproved && !approved && (
        <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">The page changed since it was approved, so it is back in Draft. Look at the new text, then approve it again.</p>
      )}
      {s.purpose === "names" && <p className="text-xs text-muted-foreground">Product names turn billing item codes into plain names in the agent's answers. A code with no name shows as "Unnamed product". They are applied by SLiM, not searched by words. Use View and edit to fill in the blank names.</p>}
      {s.purpose === "pairs" && <p className="text-xs text-muted-foreground">Add-on rules are applied by SLiM to one client at a time to find opportunities. They are not searched by words, so the agent can only suggest what an approved rule says.</p>}
      {s.clientData && <p className="text-xs text-muted-foreground">Client data is never searched by words. It is looked up by client code, and only by agents that read client data.</p>}

      {open && <Preview s={s} />}

      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => setOpen((o) => !o)}>{open ? "Hide preview" : "Preview"}</Button>
        {approved
          ? <Button variant="outline" size="sm" disabled={update.isPending} onClick={() => update.mutate({ id: s.id, body: { status: "draft" } }, { onSuccess: () => toast.success("Back to Draft. The agent no longer uses it."), onError: err })}>Take out of use</Button>
          : <Button size="sm" disabled={update.isPending || flagged} onClick={() => update.mutate({ id: s.id, body: { status: "approved" } }, { onSuccess: () => toast.success("Approved. The agent can use it now."), onError: err })}>Approve</Button>}
        {s.kind === "qa" && <Button variant="outline" size="sm" className="gap-1.5" onClick={() => onEdit(s)}><Pencil className="size-3.5" />View and edit</Button>}
        {s.kind !== "qa" && <Button variant="outline" size="sm" className="gap-1.5" onClick={() => onOpen(s)}><Pencil className="size-3.5" />View and edit</Button>}
        {s.kind === "link" && <Button variant="outline" size="sm" className="gap-1.5" disabled={refresh.isPending} onClick={() => refresh.mutate(s.id, { onSuccess: (r) => toast.success(r.changed ? "The page changed. It is back in Draft for you to check." : "Copied again. Nothing changed."), onError: err })}><RefreshCw className={`size-3.5 ${refresh.isPending ? "animate-spin" : ""}`} />Refresh</Button>}
        <Button variant="ghost" size="sm" className="ml-auto gap-1.5 text-rose-700 hover:text-rose-800" onClick={() => setConfirm(true)}><Trash2 className="size-3.5" />Remove</Button>
      </div>

      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader className="text-left">
            <DialogTitle>Remove &ldquo;{s.name}&rdquo;?</DialogTitle>
            <DialogDescription>{approved ? "The agent is using this now and will stop. " : ""}This deletes the copy kept in SLiM. It cannot be undone, but you can upload the file again.</DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirm(false)}>Cancel</Button>
            <Button variant="destructive" disabled={remove.isPending} onClick={() => remove.mutate(s.id, { onSuccess: () => { toast.success("Removed."); setConfirm(false); }, onError: err })}>Remove it</Button>
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

export function KnowledgePage({ agentId }: { agentId: string | null }) {
  const { agents, canCreate, isLoading } = useAgentCatalog();
  const q = useKnowledgeQuery(canCreate ? agentId : null);
  const [qa, setQa] = useState<KnowledgeSource | "new" | null>(null);
  const [upload, setUpload] = useState(false);
  const [link, setLink] = useState(false);
  const [viewing, setViewing] = useState<KnowledgeSource | null>(null);

  if (!isLoading && !canCreate) return <p className="text-sm text-muted-foreground">Only people with Agent Creator access can use the knowledge base.</p>;

  // No agent chosen yet: pick one.
  if (!agentId) {
    const list = agents.filter((a) => a.status !== "retired");
    return (
      <div className="space-y-4">
        <Button asChild variant="outline" className="gap-2"><Link to="/tools?tool=intelligent-agents"><ArrowLeft className="size-4" />Back to the agents</Link></Button>
        <p className="text-sm text-muted-foreground">Choose the agent whose knowledge you want to look after.</p>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((a) => (
            <Link key={a.id} to={`/tools?tool=intelligent-agents&view=knowledge&agent=${a.id}`} className="flex items-center gap-3 rounded-lg border p-4 transition-colors hover:bg-muted/50">
              <span className="size-10 shrink-0 rounded-full" style={{ background: a.color }} aria-hidden="true" />
              <span><span className="block font-semibold">{a.name}</span><span className="text-sm text-muted-foreground">{a.role}</span></span>
            </Link>
          ))}
        </div>
      </div>
    );
  }

  const d = q.data;
  const approvedCount = d?.sources.filter((s) => s.status === "approved").length ?? 0;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="outline" className="gap-2"><Link to="/tools?tool=intelligent-agents"><ArrowLeft className="size-4" />Back to the agents</Link></Button>
        <div className="flex flex-wrap gap-2">
          <Button className="gap-2" onClick={() => setQa("new")}><Plus className="size-4" />Write questions and answers</Button>
          <Button variant="outline" className="gap-2" onClick={() => setUpload(true)}><Upload className="size-4" />Upload a sheet</Button>
          <Button variant="outline" className="gap-2" onClick={() => setLink(true)}><Link2 className="size-4" />Add a web page</Button>
        </div>
      </div>

      <div>
        <h2 className="flex items-center gap-2 text-xl font-semibold"><BookOpen className="size-5 text-primary" />{d ? `${d.agent.name}'s knowledge` : "Knowledge"}</h2>
        <p className="text-sm text-muted-foreground">
          The agent only reads the copies kept here, never Metabase, Aluxium or a website itself. Everything starts as a Draft; an Agent Creator approves it, and only approved sources are used.
          {d && ` ${approvedCount} of ${d.sources.length} approved.`}
        </p>
        {d?.agent.sensitive && <p className="mt-1 text-sm text-violet-800">{d.agent.name} reads client data, so it only ever uses a local model.</p>}
      </div>

      {q.isLoading && <p className="text-sm text-muted-foreground">Loading...</p>}
      {q.isError && <p className="text-sm text-rose-700">The knowledge base could not be loaded.</p>}
      {d && d.sources.length === 0 && (
        <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          Nothing here yet. Write some questions and answers, upload a sheet or add a web page to start.
        </div>
      )}
      <div className="grid gap-3">{d?.sources.map((s) => <SourceCard key={s.id} slug={agentId} s={s} onEdit={setQa} onOpen={setViewing} />)}</div>
      <KnowledgeViewer slug={agentId} source={viewing} onClose={() => setViewing(null)} />

      <QaDialog slug={agentId} open={qa !== null} source={qa === "new" ? null : qa} onClose={() => setQa(null)} />
      <UploadDialog slug={agentId} open={upload} data={d} onClose={() => setUpload(false)} />
      <LinkDialog slug={agentId} open={link} hosts={d?.allowedHosts ?? []} onClose={() => setLink(false)} />
    </div>
  );
}
