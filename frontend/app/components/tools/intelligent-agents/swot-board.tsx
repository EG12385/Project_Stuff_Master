import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAddSwotNote, useDeleteSwotNote, type Quadrant, type SwotBlock } from "@/hooks/use-agents";

/* The Agent SWOT: Strengths, Weaknesses, Opportunities, Threats. Each box shows two kinds of lines:
   - "From the data": worked out from ratings and from what the live agent was asked (agents/06-swot.js on the server)
   - notes that the people who look after the agents add themselves (an opportunity or a threat is a judgement, not a number)
   Only people with the agents permission reach this, and the server checks it too. */

const BOXES: { q: Quadrant; title: string; hint: string; cls: string }[] = [
  { q: "S", title: "Strengths", hint: "What works well", cls: "border-emerald-300 bg-emerald-50/60 dark:border-emerald-900 dark:bg-emerald-950/20" },
  { q: "W", title: "Weaknesses", hint: "What needs fixing", cls: "border-rose-300 bg-rose-50/60 dark:border-rose-900 dark:bg-rose-950/20" },
  { q: "O", title: "Opportunities", hint: "What we could do next", cls: "border-sky-300 bg-sky-50/60 dark:border-sky-900 dark:bg-sky-950/20" },
  { q: "T", title: "Threats", hint: "What could go wrong or get in the way", cls: "border-amber-300 bg-amber-50/60 dark:border-amber-900 dark:bg-amber-950/20" },
];

function Box({ agentId, q, title, hint, cls, block }: { agentId: string; q: Quadrant; title: string; hint: string; cls: string; block: SwotBlock }) {
  const add = useAddSwotNote();
  const del = useDeleteSwotNote();
  const [text, setText] = useState("");
  const notes = block.notes.filter((n) => n.quadrant === q);
  const save = () => {
    const t = text.trim();
    if (!t) return;
    add.mutate({ agentId, quadrant: q, text: t }, {
      onSuccess: () => setText(""),
      onError: (e: any) => toast.error(e?.response?.data?.message || "Could not save the note."),
    });
  };
  return (
    <div className={`flex flex-col gap-3 rounded-xl border-2 p-4 ${cls}`}>
      <div>
        <h4 className="font-semibold">{title}</h4>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </div>
      <ul className="flex-1 space-y-2 text-sm">
        {block.auto[q].map((line) => (
          <li key={line} className="flex gap-2"><span className="mt-0.5 shrink-0 rounded bg-background/80 px-1.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Data</span><span>{line}</span></li>
        ))}
        {notes.map((n) => (
          <li key={n.id} className="flex items-start gap-2">
            <span className="mt-0.5 shrink-0 rounded bg-background/80 px-1.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Note</span>
            <span className="flex-1">{n.text}<span className="block text-xs text-muted-foreground">{n.by || "unknown"}</span></span>
            <Button variant="ghost" size="icon" className="size-6 text-red-600" aria-label={`Delete note: ${n.text}`}
              onClick={() => { if (window.confirm("Delete this note?")) del.mutate({ agentId, id: n.id }, { onSuccess: () => toast.success("Note deleted") }); }}><Trash2 className="size-3.5" /></Button>
          </li>
        ))}
        {block.auto[q].length === 0 && notes.length === 0 && <li className="text-muted-foreground">Nothing yet.</li>}
      </ul>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Input value={text} maxLength={300} placeholder="Add a note…" aria-label={`Add a note to ${title}`} className="bg-background" onChange={(e) => setText(e.target.value)} />
        <Button type="submit" size="icon" variant="outline" className="shrink-0 bg-background" disabled={add.isPending || !text.trim()} aria-label="Add note"><Plus className="size-4" /></Button>
      </form>
    </div>
  );
}

export function SwotBoard({ agentId, title, block }: { agentId: string; title: string; block: SwotBlock }) {
  return (
    <section className="space-y-3">
      <div>
        <h3 className="text-lg font-semibold">{title}</h3>
        <p className="text-xs text-muted-foreground">Lines marked Data are worked out from ratings and live questions. Notes are written by the people who look after the agents.</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {BOXES.map((b) => <Box key={b.q} agentId={agentId} block={block} {...b} />)}
      </div>
    </section>
  );
}
