import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useKnowledgeOneQuery, useUpdateKnowledge, type KnowledgeSource } from "@/hooks/use-agents";

/* Reads a whole knowledge document and lets an Agent Creator change it: every row of a sheet, or the whole text of a
   copied web page. Question sets have their own editor. Saving sends the change to the server, which cleans it the same
   way as an upload and puts the source back to Draft, so someone has to approve it again before the agent uses it. */

const PAGE = 25;
const roleNote = (role: string) => (role === "key" ? " (client code)" : ["has", "missing", "suggest", "why", "code", "name"].includes(role) ? ` (${role})` : "");

export function KnowledgeViewer({ slug, source, onClose }: { slug: string; source: KnowledgeSource | null; onClose: () => void }) {
  const full = useKnowledgeOneQuery(slug, source?.id ?? null);
  const update = useUpdateKnowledge(slug);
  const d = full.data;
  const [rows, setRows] = useState<string[][]>([]);
  const [text, setText] = useState("");
  const [find, setFind] = useState("");
  const [page, setPage] = useState(0);
  const [changed, setChanged] = useState(false);

  useEffect(() => {
    if (d) { setRows(d.rows.map((r) => [...r])); setText(d.text); setChanged(false); setPage(0); setFind(""); }
  }, [d?.id, d?.updatedAt]);

  const shown = useMemo(() => {
    const q = find.trim().toLowerCase();
    const all = rows.map((r, i) => ({ r, i }));
    return q ? all.filter((x) => x.r.some((c) => c.toLowerCase().includes(q))) : all;
  }, [rows, find]);
  const pages = Math.max(1, Math.ceil(shown.length / PAGE));
  const cur = Math.min(page, pages - 1);
  const slice = shown.slice(cur * PAGE, cur * PAGE + PAGE);

  const err = (e: any) => toast.error(e?.response?.data?.message || "Something went wrong. Please try again.");
  const save = () => {
    if (!source) return;
    const body = source.kind === "table" ? { rows } : { text };
    update.mutate({ id: source.id, body }, {
      onSuccess: () => { toast.success("Saved. It is back to Draft: approve it again to put it in use."); setChanged(false); onClose(); },
      onError: err,
    });
  };
  const setCell = (i: number, j: number, v: string) => { setRows((rs) => rs.map((r, k) => (k === i ? r.map((c, m) => (m === j ? v : c)) : r))); setChanged(true); };
  const delRow = (i: number) => { setRows((rs) => rs.filter((_, k) => k !== i)); setChanged(true); };
  const addRow = () => { if (!d) return; setRows((rs) => [d.columns.map(() => ""), ...rs]); setFind(""); setPage(0); setChanged(true); };

  return (
    <Dialog open={!!source} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[94vh] gap-3 overflow-y-auto sm:max-w-6xl">
        <DialogHeader className="text-left">
          <DialogTitle>{source?.name}</DialogTitle>
          <DialogDescription>
            {source?.kind === "table"
              ? `${rows.length} rows. Click a cell to change it. Saving puts this source back to Draft, and an Agent Creator approves it again before the agent uses it.`
              : "The text copied from the web page. Change it here, or use Refresh on the card to copy the page again. Saving puts it back to Draft."}
          </DialogDescription>
        </DialogHeader>

        {full.isLoading && <p className="t-small text-muted-foreground">Loading…</p>}
        {full.isError && <p className="t-small text-destructive">Could not load this source. Please try again.</p>}

        {d && source?.kind === "table" && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[220px] flex-1">
                <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
                <Input value={find} onChange={(e) => { setFind(e.target.value); setPage(0); }} placeholder="Search this sheet…" className="pl-8" aria-label="Search this sheet" />
              </div>
              <Button variant="outline" size="sm" className="gap-1.5" onClick={addRow}><Plus className="size-3.5" />Add row</Button>
            </div>
            <div className="max-h-[56vh] overflow-auto rounded-lg border">
              <table className="w-full t-small">
                <thead className="sticky top-0 z-10 bg-muted"><tr className="border-b text-left">
                  <th className="w-8 p-2" />
                  {d.columns.map((c) => <th key={c.name} className="min-w-[200px] p-2 font-medium">{c.name}{roleNote(c.role)}</th>)}
                </tr></thead>
                <tbody>
                  {slice.map(({ r, i }) => (
                    <tr key={i} className="border-b last:border-0 odd:bg-muted/20">
                      <td className="p-1"><Button variant="ghost" size="icon" className="size-7" aria-label="Delete this row" onClick={() => delRow(i)}><Trash2 className="size-3.5" /></Button></td>
                      {r.map((c, j) => <td key={j} className="p-1 align-top"><Textarea rows={1} value={c} maxLength={1000} onChange={(e) => setCell(i, j, e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }} className="field-sizing-content min-h-7 resize-none px-2 py-1 t-small leading-snug" aria-label={`${d.columns[j]?.name} row ${i + 1}`} /></td>)}
                    </tr>
                  ))}
                  {!slice.length && <tr><td colSpan={d.columns.length + 1} className="p-4 text-center text-muted-foreground">Nothing matches.</td></tr>}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between t-small text-muted-foreground">
              <span>{shown.length} {find ? "matching " : ""}rows</span>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="icon" className="size-7" disabled={cur === 0} onClick={() => setPage(cur - 1)} aria-label="Previous page"><ChevronLeft className="size-4" /></Button>
                <span>Page {cur + 1} of {pages}</span>
                <Button variant="outline" size="icon" className="size-7" disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)} aria-label="Next page"><ChevronRight className="size-4" /></Button>
              </div>
            </div>
          </div>
        )}

        {d && source?.kind === "link" && (
          <Textarea rows={18} value={text} onChange={(e) => { setText(e.target.value); setChanged(true); }} className="font-mono t-small" aria-label="Page text" />
        )}

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Close</Button>
          <Button disabled={!changed || update.isPending} onClick={save}>{update.isPending ? "Saving…" : "Save changes"}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
