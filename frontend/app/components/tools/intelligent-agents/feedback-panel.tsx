import { useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, ArrowRight, Download, Info, Plus, Star, Trash2 } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAddAgentChange, useAgentCatalog, useAgentChangesQuery, useDeleteAgentChange, useDownloadAgentCsv, type AgentChange, type AgentFeedbackData, type ChangeKind, type CsvType } from "@/hooks/use-agents";

const PATHS: Record<string, string> = {
  "phone-system": "Small office phone system",
  "backup-connection": "Backup connection",
  "data-protection": "Data protection",
  chat: "Live chat",
};
// Name of an agent from its id (falls back to the id for an agent that is no longer listed).
const useAgentName = () => { const { agents } = useAgentCatalog(); return (id: string) => agents.find((a) => a.id === id)?.name ?? id; };
const pathName = (p: string) => PATHS[p] ?? (p || "General");
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

const Stars = ({ n }: { n: number }) => (
  <span className="inline-flex text-amber-500" aria-label={`${n} out of 5`}>
    {[1, 2, 3, 4, 5].map((i) => <Star key={i} className="size-3.5" fill={i <= Math.round(n) ? "currentColor" : "none"} />)}
  </span>
);

/* Ratings left at the end of agent conversations. Only people with the agents permission, admins and super
   admins can open this. Low averages are flagged in red so it is clear when an agent needs checking. */
const monthLabel = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString(undefined, { month: "short", year: "numeric", timeZone: "UTC" });

/* Progress over time: the average rating per agent and conversation, month by month (numbers only).
   A diamond marks a month in which that agent was changed (see the change log). */
function Progress({ data, changes }: { data: AgentFeedbackData; changes: AgentChange[] }) {
  const agentName = useAgentName();
  const history = data.history ?? [];
  const months = [...new Set(history.map((h) => h.month))].sort().slice(-6);
  if (months.length === 0) return null;
  const rows = [...new Map(history.map((h) => [`${h.agentId}|${h.path}`, h] as const)).values()]
    .sort((a, b) => (a.agentId + a.path).localeCompare(b.agentId + b.path));
  return (
    <section className="space-y-2">
      <div>
        <h3 className="font-semibold">Progress over time</h3>
        <p className="text-xs text-muted-foreground">Average rating per month (and how many ratings). A ◆ marks a month with a change to that agent. Monthly numbers are kept (no names, no comments) so improvement can be measured.</p>
      </div>
      <div className="overflow-x-auto rounded-lg border bg-card">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left text-xs text-muted-foreground">
              <th className="px-3 py-2 font-medium">Agent and conversation</th>
              {months.map((m) => <th key={m} className="px-3 py-2 text-right font-medium">{monthLabel(m)}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={`${r.agentId}${r.path}`} className="border-b last:border-0">
                <td className="px-3 py-2">{agentName(r.agentId)}, {pathName(r.path)}</td>
                {months.map((m) => {
                  const c = history.find((h) => h.month === m && h.agentId === r.agentId && h.path === r.path);
                  const low = !!c && c.avg < data.lowAverage;
                  const changed = changes.filter((x) => x.changedAt.slice(0, 7) === m && x.agentId === r.agentId && (!x.path || x.path === r.path));
                  return (
                    <td key={m} className={`px-3 py-2 text-right tabular-nums ${low ? "bg-rose-100 font-semibold text-rose-900 dark:bg-rose-950/40 dark:text-rose-200" : !c ? "text-muted-foreground" : ""}`}>
                      {changed.length > 0 && <span className="mr-1 text-primary" title={`Changed: ${changed.map((x) => x.title).join("; ")}`} aria-label="The agent was changed this month">◆</span>}
                      {c ? <>{c.avg} <span className="text-xs font-normal text-muted-foreground">({c.count})</span></> : "·"}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

const KINDS: Record<ChangeKind, string> = { wording: "Wording", flow: "Questions or flow", products: "Products suggested", look: "Look and feel", knowledge: "Knowledge", other: "Other" };
// The conversations an agent has (only Archie has sample conversations so far).
const AGENT_PATHS: Record<string, string[]> = { archie: ["phone-system", "backup-connection", "data-protection"], wheeler: ["chat"] };
const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
const today = () => new Date().toISOString().slice(0, 10);

function CompareChip({ c }: { c: AgentChange["compare"] }) {
  if (!c.before.count || !c.after.count) {
    return <span className="text-xs text-muted-foreground">Not enough ratings yet to compare ({c.before.count} before, {c.after.count} after)</span>;
  }
  const diff = (c.after.avg ?? 0) - (c.before.avg ?? 0);
  const tone = diff >= 0.3 ? "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200"
    : diff <= -0.3 ? "border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/30 dark:text-rose-200" : "bg-muted text-foreground";
  return (
    <Badge variant="outline" className={`gap-1.5 font-normal ${tone}`}>
      Before {c.before.avg} ({c.before.count}) <ArrowRight className="size-3" /> after {c.after.avg} ({c.after.count})
      {!c.afterIsComplete && <span className="text-xs opacity-70">still collecting</span>}
    </Badge>
  );
}

/* The change log: what was changed on an agent and when. Next to each change, the average rating in the 30 days
   before and after it shows whether it helped. Kept permanently. */
function ChangeLog({ changes, defaultAgent }: { changes: AgentChange[]; defaultAgent?: string }) {
  const add = useAddAgentChange();
  const del = useDeleteAgentChange();
  const agentName = useAgentName();
  const { agents } = useAgentCatalog();
  const [open, setOpen] = useState(false);
  const [pickedAgent, setAgentId] = useState("");
  const agentId = pickedAgent || defaultAgent || agents[0]?.id || "";
  const [path, setPath] = useState("");
  const [kind, setKind] = useState<ChangeKind>("wording");
  const [title, setTitle] = useState("");
  const [details, setDetails] = useState("");
  const [date, setDate] = useState(today());
  const paths = AGENT_PATHS[agentId] ?? [];

  const save = () => {
    if (!title.trim()) { toast.error("Say what was changed."); return; }
    add.mutate({ agentId, path: path || undefined, kind, title: title.trim(), details: details.trim() || undefined, changedAt: new Date(`${date}T12:00:00`).toISOString() }, {
      onSuccess: () => { toast.success("Change recorded"); setTitle(""); setDetails(""); setPath(""); setDate(today()); setOpen(false); },
      onError: (e: any) => toast.error(e?.response?.data?.message || "Could not save the change."),
    });
  };

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold">Change log</h3>
          <p className="text-xs text-muted-foreground">Record every change to an agent. The average rating 30 days before and after shows whether it helped. This log is kept permanently.</p>
        </div>
        <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setOpen((v) => !v)}><Plus className="size-4" />Add a change</Button>
      </div>

      {open && (
        <div className="grid gap-3 rounded-lg border bg-card p-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <Label className="text-sm font-medium">Agent</Label>
            <Select value={agentId} onValueChange={(v) => { setAgentId(v); setPath(""); }}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>{agents.map((a) => <SelectItem key={a.id} value={a.id}>{a.name}, {a.role}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-sm font-medium">Conversation</Label>
            <Select value={path || "all"} onValueChange={(v) => setPath(v === "all" ? "" : v)}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Whole agent</SelectItem>
                {paths.map((p) => <SelectItem key={p} value={p}>{pathName(p)}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-sm font-medium">Type of change</Label>
            <Select value={kind} onValueChange={(v) => setKind(v as ChangeKind)}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>{(Object.keys(KINDS) as ChangeKind[]).map((k) => <SelectItem key={k} value={k}>{KINDS[k]}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-sm font-medium">Date of the change</Label>
            <Input type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="space-y-1.5 md:col-span-2">
            <Label className="text-sm font-medium">What was changed</Label>
            <Input value={title} maxLength={120} placeholder="e.g. Made the first question clearer" onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="space-y-1.5 md:col-span-2">
            <Label className="text-sm font-medium">Details and why (optional)</Label>
            <Textarea rows={3} value={details} maxLength={1000} placeholder="e.g. Reps said the internet question was confusing" onChange={(e) => setDetails(e.target.value)} />
          </div>
          <div className="flex justify-end md:col-span-2">
            <Button onClick={save} disabled={add.isPending}>{add.isPending ? "Saving…" : "Save change"}</Button>
          </div>
        </div>
      )}

      {changes.length === 0 ? (
        <p className="text-sm text-muted-foreground">No changes recorded yet.</p>
      ) : (
        <ul className="divide-y rounded-lg border bg-card text-sm">
          {changes.map((c) => (
            <li key={c.id} className="space-y-1.5 px-3 py-2.5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-medium">{c.title}</span>
                <Badge variant="outline" className="font-normal">{KINDS[c.kind]}</Badge>
                <span className="text-muted-foreground">{agentName(c.agentId)}{c.path ? `, ${pathName(c.path)}` : ""}</span>
                <span className="text-muted-foreground">by {c.by || "unknown"}</span>
                <span className="ml-auto text-xs text-muted-foreground">{day(c.changedAt)}</span>
                <Button variant="ghost" size="icon" className="size-7 text-red-600" aria-label={`Delete change: ${c.title}`}
                  onClick={() => { if (window.confirm(`Delete “${c.title}” from the change log?`)) del.mutate(c.id, { onSuccess: () => toast.success("Change deleted") }); }}><Trash2 className="size-4" /></Button>
              </div>
              {c.details && <p className="whitespace-pre-line text-muted-foreground">{c.details}</p>}
              <CompareChip c={c.compare} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const CSV_LABEL: Record<CsvType, string> = { ratings: "Ratings and comments", summary: "Monthly summary", changes: "Change log" };

/* Download the data as CSV files (open in Excel). Only AI Agent creators, admins and super admins reach this; the
   server checks it too. Every download is recorded below. */
function Downloads({ data }: { data: AgentFeedbackData }) {
  const dl = useDownloadAgentCsv();
  const run = (t: CsvType) => dl.mutate(t, { onError: () => toast.error("Could not download the file. Please try again.") });
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0 flex-1 space-y-1 text-xs text-muted-foreground">
        <p>Downloads are for AI Agent creators only. The ratings file contains names and comments, so every download is recorded:</p>
        {data.exports.length === 0 ? <p>No downloads yet.</p> : (
          <ul className="space-y-0.5">
            {data.exports.slice(0, 5).map((x) => <li key={x.id}>{CSV_LABEL[x.type]} by {x.by || "unknown"}, {when(x.at)}</li>)}
          </ul>
        )}
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" className="gap-1.5" disabled={dl.isPending}><Download className="size-4" />{dl.isPending ? "Preparing…" : "Download CSV"}</Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-72">
          <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">Opens in Excel</DropdownMenuLabel>
          <DropdownMenuItem onClick={() => run("ratings")} className="flex-col items-start gap-0.5">
            <span>Ratings and comments</span><span className="text-xs text-muted-foreground">Names and comments, last 12 months</span>
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => run("summary")} className="flex-col items-start gap-0.5">
            <span>Monthly summary</span><span className="text-xs text-muted-foreground">Numbers only, kept for good</span>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => run("changes")} className="flex-col items-start gap-0.5">
            <span>Change log</span><span className="text-xs text-muted-foreground">With ratings before and after each change</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

// With agentId set, only that agent's ratings, progress, comments and changes are shown.
export function FeedbackPanel({ data: everything, agentId }: { data: AgentFeedbackData; agentId?: string }) {
  const agentName = useAgentName();
  const changesQuery = useAgentChangesQuery(true);
  const data: AgentFeedbackData = agentId
    ? { ...everything, byAgent: everything.byAgent.filter((x) => x.agentId === agentId), byPath: everything.byPath.filter((x) => x.agentId === agentId),
        history: everything.history.filter((x) => x.agentId === agentId), entries: everything.entries.filter((x) => x.agentId === agentId) }
    : everything;
  const changes = (changesQuery.data?.changes ?? []).filter((c) => !agentId || c.agentId === agentId);
  const flagged = data.byPath.filter((p) => p.flagged);
  return (
    <div className="space-y-6 rounded-xl border bg-background p-4 md:p-6">
      <div className="flex items-start gap-2.5 rounded-lg border bg-muted/30 p-3 text-sm text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0" />
        <p>
          Ratings tell us when an agent needs checking or changing. A conversation rated {data.lowAverage} or lower on average by at least {data.minRatings} people
          in the last {data.windowDays} days is flagged. Each rating and comment is deleted 12 months after it is left; the monthly numbers below are kept.
        </p>
      </div>

      <Downloads data={data} />

      {flagged.length > 0 ? (
        <div className="space-y-2 rounded-lg border-2 border-rose-300 bg-rose-50 p-4 text-rose-900 dark:border-rose-800 dark:bg-rose-950/30 dark:text-rose-200">
          <p className="flex items-center gap-2 font-semibold"><AlertTriangle className="size-4" />Check or change</p>
          <ul className="space-y-1 text-sm">
            {flagged.map((p) => (
              <li key={`${p.agentId}${p.path}`}><span className="font-medium">{agentName(p.agentId)}, {pathName(p.path)}</span>: average {p.avg} from {p.count} ratings</li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="rounded-lg border bg-muted/30 p-3 text-sm text-muted-foreground">Nothing to flag. No conversation is rated low by {data.minRatings} or more people.</p>
      )}

      {data.byAgent.length > 0 && (
        <section className="space-y-2">
          <h3 className="font-semibold">Average rating, last {data.windowDays} days</h3>
          <ul className="divide-y rounded-lg border bg-card text-sm">
            {data.byAgent.map((a) => (
              <li key={a.agentId} className="space-y-1 px-3 py-2.5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="flex-1 font-medium">{agentName(a.agentId)}</span>
                  <Stars n={a.avg} /><span className="tabular-nums">{a.avg}</span>
                  <span className="text-muted-foreground">{a.count} {a.count === 1 ? "rating" : "ratings"}</span>
                </div>
                <ul className="space-y-0.5 pl-3 text-xs text-muted-foreground">
                  {data.byPath.filter((p) => p.agentId === a.agentId).map((p) => (
                    <li key={p.path} className="flex flex-wrap items-center gap-2">
                      <span>{pathName(p.path)}: {p.avg} from {p.count}</span>
                      {p.flagged && <Badge variant="outline" className="gap-1 border-rose-300 bg-rose-100 text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200"><AlertTriangle className="size-3" />Check or change</Badge>}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Progress data={data} changes={changes} />

      <ChangeLog changes={changes} defaultAgent={agentId} />

      <section className="space-y-2">
        <h3 className="font-semibold">Latest ratings and comments</h3>
        {data.entries.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nobody has rated an agent yet.</p>
        ) : (
          <ul className="divide-y rounded-lg border bg-card text-sm">
            {data.entries.map((e) => (
              <li key={e.id} className="space-y-1 px-3 py-2.5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <Stars n={e.rating} />
                  <span className="font-medium">{agentName(e.agentId)}</span>
                  <span className="text-muted-foreground">{pathName(e.path)}</span>
                  <span className="text-muted-foreground">by {e.by || "unknown"}</span>
                  {e.source === "sample" && <Badge variant="outline" className="border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-800 dark:bg-sky-950/30 dark:text-sky-200">Sample conversation</Badge>}
                  <span className="ml-auto text-xs text-muted-foreground">{when(e.at)}</span>
                </div>
                {e.comment && <p className="whitespace-pre-line">{e.comment}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
