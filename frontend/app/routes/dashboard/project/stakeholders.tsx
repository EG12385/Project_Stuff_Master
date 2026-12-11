import { useState } from "react";
import { useParams } from "react-router";
import { Grid3x3, Pencil, Plus, Trash2, Users } from "lucide-react";
import { toast } from "sonner";

import { Loader } from "@/components/loader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  useStakeholdersQuery,
  useCreateStakeholder,
  useUpdateStakeholder,
  useDeleteStakeholder,
  strategyOf,
  type Stakeholder,
  type StakeholderInput,
  type EngagementStrategy,
  type Influence,
  type Interest,
} from "@/hooks/use-stakeholder";

const INFLUENCE_LEVELS: Influence[] = ["Low", "High"];
const INTEREST_LEVELS: Interest[] = ["Low", "Medium", "High"];

const STRATEGY_META: Record<
  EngagementStrategy,
  { legend: string; box: string; head: string; dot: string }
> = {
  "Keep Satisfied": {
    legend: "Keep Satisfied",
    box: "bg-amber-50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/60",
    head: "text-amber-600 dark:text-amber-400",
    dot: "bg-amber-400",
  },
  "Key Players": {
    legend: "Key Players — Manage Closely",
    box: "bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-900/60",
    head: "text-red-600 dark:text-red-400",
    dot: "bg-red-400",
  },
  Monitor: {
    legend: "Monitor",
    box: "bg-blue-50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-900/60",
    head: "text-blue-600 dark:text-blue-400",
    dot: "bg-blue-400",
  },
  "Keep Informed": {
    legend: "Keep Informed",
    box: "bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/60",
    head: "text-emerald-600 dark:text-emerald-400",
    dot: "bg-emerald-400",
  },
};

// Quadrant layout in Power/Interest positions (row-major, High influence on top).
const QUADRANTS: { strategy: EngagementStrategy }[][] = [
  [{ strategy: "Keep Satisfied" }, { strategy: "Key Players" }],
  [{ strategy: "Monitor" }, { strategy: "Keep Informed" }],
];

const INFLUENCE_TEXT: Record<Influence, string> = {
  High: "text-red-600 dark:text-red-400 font-semibold",
  Low: "text-blue-600 dark:text-blue-400 font-semibold",
};
const INTEREST_TEXT: Record<Interest, string> = {
  High: "text-red-600 dark:text-red-400 font-semibold",
  Medium: "text-orange-500 dark:text-orange-400 font-semibold",
  Low: "text-blue-600 dark:text-blue-400 font-semibold",
};

const Stakeholders = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const { data, isLoading, isError } = useStakeholdersQuery(projectId!);
  const [editing, setEditing] = useState<Stakeholder | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<Stakeholder | null>(null);
  const deleteStakeholder = useDeleteStakeholder(projectId!);

  const stakeholders = data?.stakeholders ?? [];
  const canManage = data?.permissions?.canManage ?? false;

  if (isLoading) return <Loader />;
  if (isError)
    return (
      <div className="text-muted-foreground">Unable to load stakeholders</div>
    );

  const inQuadrant = (strategy: EngagementStrategy) =>
    stakeholders.filter((s) => strategyOf(s.influence, s.interest) === strategy);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Users className="size-6 text-primary" /> Stakeholder Analysis
        </h1>
        {canManage && (
          <Button onClick={() => setCreating(true)}>
            <Plus className="size-4 mr-2" /> Add Stakeholder
          </Button>
        )}
      </div>

      {/* Power / Interest grid + engagement legend */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
        <Card className="shadow-md lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-lg font-semibold flex items-center gap-2">
              <Grid3x3 className="size-5 text-muted-foreground" /> Stakeholder
              Matrix
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-center text-xs font-semibold text-muted-foreground mb-1">
              ← INTEREST →
            </p>
            <div className="flex">
              {/* Y-axis label */}
              <div className="flex items-center pr-2">
                <span className="text-xs font-semibold -rotate-90 whitespace-nowrap text-muted-foreground">
                  INFLUENCE
                </span>
              </div>
              <div className="flex-1 min-w-0">
                {/* Column headers */}
                <div className="grid grid-cols-[1.5rem_minmax(0,1fr)_minmax(0,1fr)] sm:grid-cols-[2rem_minmax(0,1fr)_minmax(0,1fr)] text-xs font-medium text-muted-foreground mb-1">
                  <span />
                  <span className="text-center">Low</span>
                  <span className="text-center">High</span>
                </div>
                {QUADRANTS.map((row, r) => (
                  <div
                    key={r}
                    className="grid grid-cols-[1.5rem_minmax(0,1fr)_minmax(0,1fr)] sm:grid-cols-[2rem_minmax(0,1fr)_minmax(0,1fr)] gap-2 mb-2 last:mb-0"
                  >
                    <span className="flex items-center justify-center text-xs font-medium text-muted-foreground">
                      {r === 0 ? "High" : "Low"}
                    </span>
                    {row.map(({ strategy }) => {
                      const meta = STRATEGY_META[strategy];
                      const members = inQuadrant(strategy);
                      return (
                        <div
                          key={strategy}
                          className={`min-h-28 min-w-0 rounded-md border p-2 sm:p-3 ${meta.box}`}
                        >
                          <p
                            className={`text-center text-[11px] font-bold uppercase tracking-wide mb-2 ${meta.head}`}
                          >
                            {strategy}
                          </p>
                          <div className="flex flex-wrap gap-1.5 justify-center">
                            {members.length === 0 ? (
                              <span className="text-muted-foreground">—</span>
                            ) : (
                              members.map((s) => (
                                <span
                                  key={s._id}
                                  className="bg-background/70 border text-foreground text-xs font-medium px-2 py-1 rounded"
                                >
                                  {s.name}
                                </span>
                              ))
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-md">
          <CardHeader>
            <CardTitle className="text-lg font-semibold">
              Engagement Strategy
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {(
              [
                "Keep Satisfied",
                "Key Players",
                "Monitor",
                "Keep Informed",
              ] as EngagementStrategy[]
            ).map((s) => (
              <div key={s} className="flex items-center gap-2 text-sm">
                <span className={`size-4 rounded ${STRATEGY_META[s].dot}`} />
                <span className="text-foreground/80">
                  {STRATEGY_META[s].legend}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Detail table */}
      <Card className="shadow-md">
        <CardHeader>
          <CardTitle className="text-lg font-semibold">
            Stakeholders ({stakeholders.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-[15px] min-w-[820px]">
            <thead>
              <tr className="text-left text-foreground border-b">
                <th className="py-2 text-base font-semibold">Name</th>
                <th className="py-2 text-base font-semibold">Role</th>
                <th className="py-2 text-base font-semibold">Organization</th>
                <th className="py-2 text-base font-semibold">Influence</th>
                <th className="py-2 text-base font-semibold">Interest</th>
                <th className="py-2 text-base font-semibold">Notes</th>
                {canManage && (
                  <th className="py-2 text-base font-semibold text-center">
                    Actions
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y">
              {stakeholders.length === 0 && (
                <tr>
                  <td
                    colSpan={canManage ? 7 : 6}
                    className="py-6 text-center text-muted-foreground"
                  >
                    No stakeholders logged yet.
                  </td>
                </tr>
              )}
              {stakeholders.map((s) => (
                <tr key={s._id} className="hover:bg-muted/40 align-top">
                  <td className="py-3 pr-3 font-medium text-foreground">
                    {s.name}
                  </td>
                  <td className="py-3 pr-3 text-foreground/80">
                    {s.role || "—"}
                  </td>
                  <td className="py-3 pr-3 text-foreground/80">
                    {s.organization || "—"}
                  </td>
                  <td className={`py-3 pr-3 ${INFLUENCE_TEXT[s.influence]}`}>
                    {s.influence}
                  </td>
                  <td className={`py-3 pr-3 ${INTEREST_TEXT[s.interest]}`}>
                    {s.interest}
                  </td>
                  <td className="py-3 pr-3 text-foreground/80 max-w-[420px]">
                    {s.notes || "—"}
                  </td>
                  {canManage && (
                    <td className="py-3 text-center whitespace-nowrap">
                      <button
                        onClick={() => setEditing(s)}
                        title="Edit stakeholder"
                        className="text-muted-foreground hover:text-primary p-1"
                      >
                        <Pencil className="size-4 inline" />
                      </button>
                      <button
                        onClick={() => setDeleting(s)}
                        title="Delete stakeholder"
                        className="text-muted-foreground hover:text-destructive p-1"
                      >
                        <Trash2 className="size-4 inline" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {(creating || editing) && (
        <StakeholderEditor
          projectId={projectId!}
          stakeholder={editing}
          onClose={() => {
            setCreating(false);
            setEditing(null);
          }}
        />
      )}

      <Dialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <DialogContent className="sm:max-w-[420px] bg-card">
          <DialogHeader>
            <DialogTitle className="text-2xl">Delete stakeholder?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-foreground/80">
            This removes <strong>{deleting?.name}</strong> from the analysis.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleting(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() =>
                deleting &&
                deleteStakeholder.mutate(deleting._id, {
                  onSuccess: () => {
                    toast.success("Stakeholder deleted");
                    setDeleting(null);
                  },
                  onError: () => toast.error("Failed to delete stakeholder"),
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

export default Stakeholders;

/* ------------------------------------------------------------------ */
const StakeholderEditor = ({
  projectId,
  stakeholder,
  onClose,
}: {
  projectId: string;
  stakeholder: Stakeholder | null;
  onClose: () => void;
}) => {
  const [form, setForm] = useState<StakeholderInput>({
    name: stakeholder?.name ?? "",
    role: stakeholder?.role ?? "",
    organization: stakeholder?.organization ?? "",
    influence: stakeholder?.influence ?? "Low",
    interest: stakeholder?.interest ?? "Medium",
    notes: stakeholder?.notes ?? "",
  });
  const create = useCreateStakeholder(projectId);
  const update = useUpdateStakeholder(projectId);
  const isPending = create.isPending || update.isPending;

  const set = (k: keyof StakeholderInput, v: string) =>
    setForm((f) => ({ ...f, [k]: v }));

  const previewStrategy = strategyOf(
    form.influence as Influence,
    form.interest as Interest
  );

  const save = () => {
    if (!form.name?.trim()) {
      toast.error("Name is required");
      return;
    }
    const onDone = {
      onSuccess: () => {
        toast.success(stakeholder ? "Stakeholder updated" : "Stakeholder added");
        onClose();
      },
      onError: (e: any) =>
        toast.error(e?.response?.data?.message || "Failed to save stakeholder"),
    };
    if (stakeholder)
      update.mutate({ stakeholderId: stakeholder._id, data: form }, onDone);
    else create.mutate(form, onDone);
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[560px] max-h-[85vh] overflow-y-auto bg-card">
        <DialogHeader>
          <DialogTitle className="text-2xl">
            {stakeholder ? "Edit Stakeholder" : "Add Stakeholder"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1">
            <label className="text-sm font-medium">Name</label>
            <Input
              value={form.name ?? ""}
              onChange={(e) => set("name", e.target.value)}
              placeholder="Stakeholder name"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-sm font-medium">Role</label>
              <Input
                value={form.role ?? ""}
                onChange={(e) => set("role", e.target.value)}
                placeholder="e.g. Access Control"
              />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Organization</label>
              <Input
                value={form.organization ?? ""}
                onChange={(e) => set("organization", e.target.value)}
                placeholder="e.g. External / ICTGlobe"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-sm font-medium">Influence</label>
              <Select
                value={form.influence}
                onValueChange={(v) => set("influence", v)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {INFLUENCE_LEVELS.map((o) => (
                    <SelectItem key={o} value={o}>
                      {o}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Interest</label>
              <Select
                value={form.interest}
                onValueChange={(v) => set("interest", v)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {INTEREST_LEVELS.map((o) => (
                    <SelectItem key={o} value={o}>
                      {o}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <span className="font-medium">Engagement strategy:</span>
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2 py-1 rounded ${STRATEGY_META[previewStrategy].box} ${STRATEGY_META[previewStrategy].head}`}
            >
              <span
                className={`size-2 rounded-full ${STRATEGY_META[previewStrategy].dot}`}
              />
              {previewStrategy}
            </span>
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium">Notes</label>
            <Textarea
              rows={3}
              value={form.notes ?? ""}
              onChange={(e) => set("notes", e.target.value)}
              placeholder="Context, concerns, how to engage…"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={isPending}>
            {isPending
              ? "Saving..."
              : stakeholder
              ? "Save Changes"
              : "Add Stakeholder"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
