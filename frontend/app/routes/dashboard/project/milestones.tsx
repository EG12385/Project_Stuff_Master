import { useMemo, useState } from "react";
import { useParams } from "react-router";
import { Calendar, Check, Flag, Pencil, Plus, Target, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Loader } from "@/components/loader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  useMilestonesQuery,
  useCreateMilestone,
  useUpdateMilestone,
  useDeleteMilestone,
  type Milestone,
  type MilestoneInput,
} from "@/hooks/use-milestone";

const fmtDate = (iso?: string) => {
  if (!iso) return null;
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return null;
  }
};

const toDateInput = (iso?: string) => {
  if (!iso) return "";
  try {
    return new Date(iso).toISOString().slice(0, 10);
  } catch {
    return "";
  }
};

// Emerald = achieved · Red = overdue & pending · Amber = pending/upcoming.
const dotClass = (m: Milestone) => {
  if (m.achieved) return "bg-emerald-500";
  if (m.targetDate && new Date(m.targetDate).getTime() < Date.now())
    return "bg-red-500";
  return "bg-amber-400";
};

const Milestones = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const { data, isLoading, isError } = useMilestonesQuery(projectId!);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Milestone | null>(null);
  const [deleting, setDeleting] = useState<Milestone | null>(null);
  const update = useUpdateMilestone(projectId!);
  const deleteMilestone = useDeleteMilestone(projectId!);

  const milestones = data?.milestones ?? [];
  const canManage = data?.permissions?.canManage ?? false;

  const { achieved, pct } = useMemo(() => {
    const done = milestones.filter((m) => m.achieved).length;
    return {
      achieved: done,
      pct: milestones.length ? Math.round((done / milestones.length) * 100) : 0,
    };
  }, [milestones]);

  if (isLoading) return <Loader />;
  if (isError)
    return <div className="text-muted-foreground">Unable to load milestones</div>;

  const toggleAchieved = (m: Milestone) =>
    update.mutate(
      { milestoneId: m._id, data: { achieved: !m.achieved } },
      {
        onError: () => toast.error("Failed to update milestone"),
      }
    );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Target className="size-6 text-primary" /> Milestones
        </h1>
        {canManage && (
          <Button onClick={() => setCreating(true)}>
            <Plus className="size-4 mr-2" /> Add Milestone
          </Button>
        )}
      </div>

      {/* Progress summary */}
      <Card className="shadow-md">
        <CardHeader>
          <CardTitle className="text-lg font-semibold">Progress</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <Progress value={pct} />
          <p className="text-base font-semibold text-foreground">
            {achieved} of {milestones.length} milestone
            {milestones.length === 1 ? "" : "s"} achieved ({pct}%)
          </p>
        </CardContent>
      </Card>

      {/* Milestone list */}
      <Card className="shadow-md">
        <CardHeader>
          <CardTitle className="text-lg font-semibold">
            Project Milestones ({milestones.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {milestones.length === 0 ? (
            <p className="text-base text-muted-foreground italic py-4">
              No milestones defined yet.
            </p>
          ) : (
            <ul className="space-y-3">
              {milestones.map((m) => {
                const overdue =
                  !m.achieved &&
                  m.targetDate &&
                  new Date(m.targetDate).getTime() < Date.now();
                return (
                  <li
                    key={m._id}
                    className="flex items-start gap-3 border-b last:border-b-0 pb-3 last:pb-0"
                  >
                    <span
                      className={`mt-1.5 size-3 rounded-full shrink-0 ${dotClass(m)}`}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p
                          className={`text-base font-semibold ${
                            m.achieved
                              ? "text-muted-foreground line-through"
                              : "text-foreground"
                          }`}
                        >
                          {m.title}
                        </p>
                        {m.achieved ? (
                          <span className="text-xs font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                            Achieved
                          </span>
                        ) : overdue ? (
                          <span className="text-xs font-semibold px-2 py-0.5 rounded bg-red-100 text-red-800 dark:bg-red-950/40 dark:text-red-300">
                            Overdue
                          </span>
                        ) : null}
                      </div>
                      {m.targetDate && (
                        <p className="text-sm text-foreground/70 flex items-center gap-1 mt-0.5">
                          <Calendar className="size-3.5" /> Target:{" "}
                          {fmtDate(m.targetDate)}
                        </p>
                      )}
                      {m.description && (
                        <p className="text-sm text-foreground/70 mt-1 whitespace-pre-wrap">
                          {m.description}
                        </p>
                      )}
                    </div>
                    {canManage && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => toggleAchieved(m)}
                          title={m.achieved ? "Mark as pending" : "Mark achieved"}
                          className={`p-1 rounded ${
                            m.achieved
                              ? "text-emerald-600 hover:text-emerald-700"
                              : "text-muted-foreground hover:text-emerald-600"
                          }`}
                        >
                          <Check className="size-4" />
                        </button>
                        <button
                          onClick={() => setEditing(m)}
                          title="Edit milestone"
                          className="text-muted-foreground hover:text-primary p-1"
                        >
                          <Pencil className="size-4" />
                        </button>
                        <button
                          onClick={() => setDeleting(m)}
                          title="Delete milestone"
                          className="text-muted-foreground hover:text-destructive p-1"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      {(creating || editing) && (
        <MilestoneEditor
          projectId={projectId!}
          milestone={editing}
          onClose={() => {
            setCreating(false);
            setEditing(null);
          }}
        />
      )}

      <Dialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <DialogContent className="sm:max-w-[420px] bg-card">
          <DialogHeader>
            <DialogTitle className="text-2xl">Delete milestone?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-foreground/80">
            This removes <strong>{deleting?.title}</strong> from the project.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleting(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() =>
                deleting &&
                deleteMilestone.mutate(deleting._id, {
                  onSuccess: () => {
                    toast.success("Milestone deleted");
                    setDeleting(null);
                  },
                  onError: () => toast.error("Failed to delete milestone"),
                })
              }
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Milestones;

/* ------------------------------------------------------------------ */
const MilestoneEditor = ({
  projectId,
  milestone,
  onClose,
}: {
  projectId: string;
  milestone: Milestone | null;
  onClose: () => void;
}) => {
  const [form, setForm] = useState<MilestoneInput>({
    title: milestone?.title ?? "",
    description: milestone?.description ?? "",
    targetDate: toDateInput(milestone?.targetDate),
    achieved: milestone?.achieved ?? false,
  });
  const create = useCreateMilestone(projectId);
  const update = useUpdateMilestone(projectId);
  const isPending = create.isPending || update.isPending;

  const save = () => {
    if (!form.title?.trim()) {
      toast.error("Title is required");
      return;
    }
    const onDone = {
      onSuccess: () => {
        toast.success(milestone ? "Milestone updated" : "Milestone added");
        onClose();
      },
      onError: (e: any) =>
        toast.error(e?.response?.data?.message || "Failed to save milestone"),
    };
    if (milestone)
      update.mutate({ milestoneId: milestone._id, data: form }, onDone);
    else create.mutate(form, onDone);
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[520px] max-h-[85vh] overflow-y-auto bg-card">
        <DialogHeader>
          <DialogTitle className="text-2xl flex items-center gap-2">
            <Flag className="size-5 text-primary" />
            {milestone ? "Edit Milestone" : "Add Milestone"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1">
            <label className="text-sm font-medium">Title</label>
            <Input
              value={form.title ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="e.g. Phase 1 sign-off"
            />
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium">Target date</label>
            <Input
              type="date"
              value={form.targetDate ?? ""}
              onChange={(e) =>
                setForm((f) => ({ ...f, targetDate: e.target.value }))
              }
            />
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium">Description</label>
            <Textarea
              rows={3}
              value={form.description ?? ""}
              onChange={(e) =>
                setForm((f) => ({ ...f, description: e.target.value }))
              }
              placeholder="What marks this milestone as reached?"
            />
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              className="size-4"
              checked={!!form.achieved}
              onChange={(e) =>
                setForm((f) => ({ ...f, achieved: e.target.checked }))
              }
            />
            <span className="text-sm font-medium">Already achieved</span>
          </label>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={isPending}>
            {isPending ? "Saving..." : milestone ? "Save Changes" : "Add Milestone"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
