import { useState } from "react";
import { CheckCircle2, Circle, Clock3, ListChecks, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  useExcoTasksQuery, useCreateExcoTask, useUpdateExcoTask, useDeleteExcoTask,
  type ExcoTask, type ExcoTaskInput,
} from "@/hooks/use-exco";
import { useGetUsersQuery } from "@/hooks/use-user";
import { useAuth } from "@/provider/auth-context";

// Unified 9-division taxonomy (matches the EXCO division cards / KPIs) with the
// agreed per-division hex colours.
const DIVISIONS = [
  { key: "executive", label: "Executive", color: "#D46D25" },
  { key: "finance", label: "Finance", color: "#92003A" },
  { key: "operations", label: "Operations", color: "#91008D" },
  { key: "commercial_north", label: "Commercial [North]", color: "#266210" },
  { key: "commercial_south", label: "Commercial [South]", color: "#266210" },
  { key: "enterprise", label: "Enterprise", color: "#499A13" },
  { key: "support_resellers", label: "Support [Resellers]", color: "#1B4EF5" },
  { key: "support_service_edge", label: "Support [Service Edge]", color: "#1B4EF5" },
  { key: "projects", label: "Projects", color: "#C13383" },
];
const DIV_COLOR: Record<string, string> = Object.fromEntries(DIVISIONS.map((d) => [d.key, d.color]));
const DIV_LABEL: Record<string, string> = Object.fromEntries(DIVISIONS.map((d) => [d.key, d.label]));
const STATUS_BADGE: Record<string, string> = {
  Open: "bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200",
  "In Progress": "bg-amber-100 text-amber-900 dark:bg-amber-950/40 dark:text-amber-300",
  Done: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300",
};
const NEXT: Record<string, "Open" | "In Progress" | "Done"> = {
  Open: "In Progress", "In Progress": "Done", Done: "Open",
};
const ALL = "__all__";

const fmtDue = (iso?: string) => {
  if (!iso) return null;
  try { return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" }); }
  catch { return null; }
};

export const ExcoTaskBoard = () => {
  const { user } = useAuth();
  const { data, isLoading } = useExcoTasksQuery();
  const [filter, setFilter] = useState<string>(ALL);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<ExcoTask | null>(null);
  const update = useUpdateExcoTask();
  const del = useDeleteExcoTask();

  const tasks = data?.tasks ?? [];
  const canManage = data?.permissions?.canManage ?? false;
  // Completed actions leave the board and live under "Completed Actions to Date".
  const active = tasks.filter((t) => t.status !== "Done");
  const open = active.length;
  const shown = filter === ALL ? active : active.filter((t) => t.division === filter);

  const canEdit = (t: ExcoTask) => canManage || (!!t.assignee && t.assignee._id === user?._id);
  const cycle = (t: ExcoTask) =>
    update.mutate(
      { id: t._id, data: { status: NEXT[t.status] } },
      { onError: () => toast.error("Failed to update") }
    );

  return (
    <Card className="shadow-md">
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle className="text-lg font-semibold flex items-center gap-2">
          <ListChecks className="size-5 text-blue-600" /> EXCO Action Items
          <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 dark:bg-blue-950/40 dark:text-blue-300">
            {open} open
          </span>
        </CardTitle>
        {canManage && (
          <Button variant="outline" size="sm" onClick={() => setCreating(true)}>
            <Plus className="size-4 mr-1" /> Add
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        <Select value={filter} onValueChange={setFilter}>
          <SelectTrigger className="w-full h-8"><SelectValue placeholder="All divisions" /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All divisions</SelectItem>
            {DIVISIONS.map((d) => <SelectItem key={d.key} value={d.key}>{d.label}</SelectItem>)}
          </SelectContent>
        </Select>

        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading tasks…</p>
        ) : shown.length === 0 ? (
          <p className="text-sm text-muted-foreground italic py-2">
            {tasks.length === 0
              ? "No action items yet."
              : active.length === 0
              ? "All action items completed."
              : "No action items in this division."}
          </p>
        ) : (
          <ul className="space-y-2">
            {shown.map((t) => {
              const due = fmtDue(t.dueDate);
              return (
                <li key={t._id} className="rounded-lg border p-2.5">
                  <div className="flex items-start gap-2">
                    <button
                      onClick={() => canEdit(t) && cycle(t)}
                      title={canEdit(t) ? "Advance status" : t.status}
                      className={`mt-0.5 shrink-0 ${canEdit(t) ? "hover:opacity-80" : "cursor-default"}`}
                    >
                      {t.status === "Done"
                        ? <CheckCircle2 className="size-5 text-emerald-600" />
                        : <Circle className="size-5 text-muted-foreground" />}
                    </button>
                    <div className="flex-1 min-w-0">
                      <p className={`text-base font-semibold ${t.status === "Done" ? "line-through text-foreground/60" : "text-foreground"}`}>
                        {t.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1">
                        {t.division && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-foreground">
                            <span className="size-2 rounded-full" style={{ backgroundColor: DIV_COLOR[t.division] ?? "#94a3b8" }} /> {DIV_LABEL[t.division] ?? t.division}
                          </span>
                        )}
                        {t.assignee && <span className="text-xs text-foreground/70">· {t.assignee.name}</span>}
                        {due && (
                          <span className="text-xs text-foreground/70 inline-flex items-center gap-0.5">
                            · <Clock3 className="size-3" /> {due}
                          </span>
                        )}
                        <span className={`text-[11px] font-semibold px-1.5 py-0.5 rounded ${STATUS_BADGE[t.status]}`}>{t.status}</span>
                      </div>
                    </div>
                    {canManage && (
                      <button onClick={() => setDeleting(t)} title="Delete" className="text-muted-foreground hover:text-destructive p-0.5 shrink-0">
                        <Trash2 className="size-4" />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>

      {creating && <TaskForm onClose={() => setCreating(false)} />}

      <Dialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <DialogContent className="sm:max-w-[400px] bg-card">
          <DialogHeader><DialogTitle className="text-xl">Delete task?</DialogTitle></DialogHeader>
          <p className="text-sm text-foreground/80">Remove <strong>{deleting?.title}</strong>?</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleting(null)}>Cancel</Button>
            <Button variant="destructive" onClick={() =>
              deleting && del.mutate(deleting._id, {
                onSuccess: () => { toast.success("Task deleted"); setDeleting(null); },
                onError: () => toast.error("Failed to delete"),
              })
            }>Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
};

/* ------------------------------------------------------------------ */
const TaskForm = ({ onClose }: { onClose: () => void }) => {
  const [form, setForm] = useState<ExcoTaskInput>({ title: "", division: "", assignee: "", dueDate: "", status: "Open" });
  const create = useCreateExcoTask();
  const { data: users } = useGetUsersQuery();
  const set = (k: keyof ExcoTaskInput, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const save = () => {
    if (!form.title?.trim()) { toast.error("Title is required"); return; }
    create.mutate(form, {
      onSuccess: () => { toast.success("Task added"); onClose(); },
      onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to add"),
    });
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[480px] bg-card">
        <DialogHeader><DialogTitle className="text-2xl">Add EXCO Task</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1">
            <label className="text-sm font-medium">Title *</label>
            <Input value={form.title ?? ""} onChange={(e) => set("title", e.target.value)} placeholder="Task title" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-sm font-medium">Division</label>
              <Select value={form.division || ""} onValueChange={(v) => set("division", v)}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Select…" /></SelectTrigger>
                <SelectContent>{DIVISIONS.map((d) => <SelectItem key={d.key} value={d.key}>{d.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Assign to</label>
              <Select value={form.assignee || "none"} onValueChange={(v) => set("assignee", v === "none" ? "" : v)}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Unassigned" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Unassigned</SelectItem>
                  {(users ?? []).map((u: any) => <SelectItem key={u._id} value={u._id}>{u.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium">Due date</label>
            <Input type="date" value={form.dueDate ?? ""} onChange={(e) => set("dueDate", e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={create.isPending}>{create.isPending ? "Saving..." : "Add Task"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
