import { useMemo, useState } from "react";
import { useParams } from "react-router";
import { Pencil, Plus, ShieldAlert, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Loader } from "@/components/loader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
  useRisksQuery,
  useCreateRisk,
  useUpdateRisk,
  useDeleteRisk,
  type Risk,
  type RiskInput,
} from "@/hooks/use-risk";
import { UseProjectQuery } from "@/hooks/use-project";
import { useAuth } from "@/provider/auth-context";

type MemberOption = { _id: string; name: string };

const LEVELS = ["Low", "Medium", "High"] as const;
const STRATEGIES = ["Avoidance", "Mitigation", "Transference", "Acceptance", "Contingency"] as const;
const STATUSES = ["Open", "In Progress", "Mitigated", "Closed"] as const;
const PHASES = [
  "General",
  "Phase 1: Initiation",
  "Phase 2: Planning",
  "Phase 3: Execution",
  "Phase 4: Monitoring & Onboarding",
  "Phase 5: Project Closure",
];

const LEVEL_N: Record<string, number> = { Low: 1, Medium: 2, High: 3 };
const deriveSeverity = (l: string, i: string) => {
  const s = (LEVEL_N[l] || 2) * (LEVEL_N[i] || 2);
  if (s >= 9) return "Critical";
  if (s >= 5) return "High";
  if (s >= 3) return "Medium";
  return "Low";
};

const SEV_STYLE: Record<string, string> = {
  Critical: "bg-red-600 text-white",
  High: "bg-orange-500 text-white",
  Medium: "bg-amber-400 text-amber-950",
  Low: "bg-emerald-500 text-white",
};
const SEV_CELL: Record<string, string> = {
  Critical: "bg-red-600/85 text-white",
  High: "bg-orange-500/85 text-white",
  Medium: "bg-amber-400/85 text-amber-950",
  Low: "bg-emerald-500/85 text-white",
};
const STATUS_STYLE: Record<string, string> = {
  Open: "bg-slate-200 text-slate-800",
  "In Progress": "bg-blue-100 text-blue-800",
  Mitigated: "bg-amber-100 text-amber-800",
  Closed: "bg-emerald-100 text-emerald-800",
};

const RiskRegister = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const { user } = useAuth();
  const { data, isLoading, isError } = useRisksQuery(projectId!);
  const { data: projectData } = UseProjectQuery(projectId!);
  const [editing, setEditing] = useState<Risk | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<Risk | null>(null);
  const deleteRisk = useDeleteRisk(projectId!);

  const risks = data?.risks ?? [];
  const canManage = data?.permissions?.canManage ?? false;

  // Project members for the Owner dropdown (raw populated members.user).
  const members: MemberOption[] = (
    (projectData?.project?.members as any[]) ?? []
  )
    .map((m) => m?.user)
    .filter((u) => u && u._id)
    .map((u) => ({ _id: u._id, name: u.name }));

  const isOwner = (r: Risk) => !!r.owner && r.owner._id === user?._id;
  // A row is actionable if you can manage the project, or you own that risk.
  const showActions = canManage || risks.some(isOwner);

  const summary = useMemo(() => {
    const s: Record<string, number> = { Critical: 0, High: 0, Medium: 0, Low: 0 };
    risks.forEach((r) => {
      if (r.status !== "Closed") s[r.severity]++;
    });
    return s;
  }, [risks]);

  if (isLoading) return <Loader />;
  if (isError) return <div className="text-muted-foreground">Unable to load risks</div>;

  const openRisks = risks.filter((r) => r.status !== "Closed");
  const cellCount = (l: string, i: string) =>
    openRisks.filter((r) => r.likelihood === l && r.impact === i).length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <ShieldAlert className="size-6 text-primary" /> Risk Register
        </h1>
        {canManage && (
          <Button onClick={() => setCreating(true)}>
            <Plus className="size-4 mr-2" /> Add Risk
          </Button>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {(["Critical", "High", "Medium", "Low"] as const).map((sev) => (
          <Card key={sev} className="shadow-md">
            <CardContent className="pt-6">
              <p className="text-sm font-medium text-foreground/70">{sev}</p>
              <p className="text-3xl font-bold text-foreground">{summary[sev]}</p>
              <span className={`inline-block mt-2 text-xs font-semibold px-2 py-0.5 rounded ${SEV_STYLE[sev]}`}>
                open
              </span>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        <Card className="shadow-md">
          <CardHeader>
            <CardTitle className="text-lg font-semibold">Risk Matrix</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex gap-2">
              <div className="flex items-center">
                <span className="text-lg font-bold -rotate-90 whitespace-nowrap text-foreground">
                  Likelihood
                </span>
              </div>
              <div className="flex-1">
                {/* Each row = one likelihood level (High→Low) with a left label. */}
                {(["High", "Medium", "Low"] as const).map((l) => (
                  <div key={l} className="flex items-center gap-1 mb-1">
                    <span className="w-16 shrink-0 pr-1 text-right text-xs font-medium text-muted-foreground">
                      {l}
                    </span>
                    <div className="grid grid-cols-3 gap-1 flex-1">
                      {LEVELS.map((i) => {
                        const sev = deriveSeverity(l, i);
                        const n = cellCount(l, i);
                        return (
                          <div
                            key={`${l}-${i}`}
                            className={`aspect-[3/2] rounded flex flex-col items-center justify-center ${SEV_CELL[sev]}`}
                          >
                            <span className="text-xl font-bold tabular-nums">{n}</span>
                            <span className="text-[10px] font-medium opacity-90">{sev}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
                {/* Impact column labels, offset to align under the cells. */}
                <div className="flex items-center gap-1">
                  <span className="w-16 shrink-0" />
                  <div className="grid grid-cols-3 gap-1 flex-1 text-center text-xs font-medium text-muted-foreground">
                    {LEVELS.map((i) => (
                      <span key={i}>{i}</span>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-1 mt-1">
                  <span className="w-16 shrink-0" />
                  <p className="flex-1 text-center text-lg font-bold text-foreground">
                    Impact →
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-md">
          <CardHeader>
            <CardTitle className="text-lg font-semibold">Severity Legend</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {(["Critical", "High", "Medium", "Low"] as const).map((sev) => (
              <div key={sev} className="flex items-center gap-2 text-sm">
                <span className={`size-4 rounded ${SEV_STYLE[sev]}`} />
                <span className="text-foreground/80">
                  {sev} —{" "}
                  {sev === "Critical"
                    ? "immediate action"
                    : sev === "High"
                    ? "priority mitigation"
                    : sev === "Medium"
                    ? "monitor & plan"
                    : "acceptable"}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card className="shadow-md">
        <CardHeader>
          <CardTitle className="text-lg font-semibold">
            Risk Register ({risks.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-[15px] min-w-[820px]">
            <thead>
              <tr className="text-left text-foreground border-b">
                <th className="py-2 text-base font-semibold">Risk &amp; Mitigation</th>
                <th className="py-2 text-base font-semibold">Phase</th>
                <th className="py-2 text-base font-semibold">Severity</th>
                <th className="py-2 text-base font-semibold">Strategy</th>
                <th className="py-2 text-base font-semibold">Owner</th>
                <th className="py-2 text-base font-semibold">Status</th>
                {showActions && (
                  <th className="py-2 text-base font-semibold text-center">Actions</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y">
              {risks.length === 0 && (
                <tr>
                  <td colSpan={showActions ? 7 : 6} className="py-6 text-center text-muted-foreground">
                    No risks logged yet.
                  </td>
                </tr>
              )}
              {risks.map((r) => (
                <tr key={r._id} className="hover:bg-muted/40 align-top">
                  <td className="py-3 pr-3">
                    <p className="font-medium text-foreground">{r.description}</p>
                    {r.mitigatingAction && (
                      <p className="text-sm text-muted-foreground mt-0.5">
                        Mitigation: {r.mitigatingAction}
                      </p>
                    )}
                  </td>
                  <td className="py-3 text-foreground/80">{r.phase}</td>
                  <td className="py-3">
                    <Badge className={SEV_STYLE[r.severity]}>{r.severity}</Badge>
                  </td>
                  <td className="py-3 text-foreground/80">{r.strategy}</td>
                  <td className="py-3 text-foreground/80">{r.owner?.name || "—"}</td>
                  <td className="py-3">
                    <span className={`text-xs font-semibold px-2 py-1 rounded ${STATUS_STYLE[r.status]}`}>
                      {r.status}
                    </span>
                  </td>
                  {showActions && (
                    <td className="py-3 text-center whitespace-nowrap">
                      {(canManage || isOwner(r)) && (
                        <button
                          onClick={() => setEditing(r)}
                          title={canManage ? "Edit risk" : "Edit notes & status"}
                          className="text-muted-foreground hover:text-primary p-1"
                        >
                          <Pencil className="size-4 inline" />
                        </button>
                      )}
                      {canManage && (
                        <button onClick={() => setDeleting(r)} title="Delete risk" className="text-muted-foreground hover:text-destructive p-1">
                          <Trash2 className="size-4 inline" />
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {(creating || editing) && (
        <RiskEditor
          projectId={projectId!}
          risk={editing}
          canManage={canManage}
          members={members}
          onClose={() => {
            setCreating(false);
            setEditing(null);
          }}
        />
      )}

      <Dialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <DialogContent className="sm:max-w-[420px] bg-card">
          <DialogHeader>
            <DialogTitle className="text-2xl">Delete risk?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-foreground/80">
            This removes <strong>{deleting?.description}</strong> from the register.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleting(null)}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={() =>
                deleting &&
                deleteRisk.mutate(deleting._id, {
                  onSuccess: () => {
                    toast.success("Risk deleted");
                    setDeleting(null);
                  },
                  onError: () => toast.error("Failed to delete risk"),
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

export default RiskRegister;

/* ------------------------------------------------------------------ */
const RiskEditor = ({
  projectId,
  risk,
  canManage,
  members,
  onClose,
}: {
  projectId: string;
  risk: Risk | null;
  canManage: boolean;
  members: MemberOption[];
  onClose: () => void;
}) => {
  // Non-managers reach this only for a risk they OWN → notes + status only.
  const ownerMode = !canManage;

  const [form, setForm] = useState<RiskInput>({
    description: risk?.description ?? "",
    likelihood: risk?.likelihood ?? "Medium",
    impact: risk?.impact ?? "Medium",
    strategy: risk?.strategy ?? "Mitigation",
    phase: risk?.phase ?? "General",
    owner: risk?.owner?._id ?? "",
    mitigatingAction: risk?.mitigatingAction ?? "",
    notes: risk?.notes ?? "",
    status: risk?.status ?? "Open",
  });
  const create = useCreateRisk(projectId);
  const update = useUpdateRisk(projectId);
  const isPending = create.isPending || update.isPending;

  const previewSeverity = deriveSeverity(form.likelihood!, form.impact!);
  const set = (k: keyof RiskInput, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const save = () => {
    if (!ownerMode && !form.description?.trim()) {
      toast.error("Description is required");
      return;
    }
    const onDone = {
      onSuccess: () => {
        toast.success(risk ? "Risk updated" : "Risk added");
        onClose();
      },
      onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to save risk"),
    };
    // Owners send only the fields they may change.
    const payload: RiskInput = ownerMode
      ? { notes: form.notes, status: form.status }
      : form;
    if (risk) update.mutate({ riskId: risk._id, data: payload }, onDone);
    else create.mutate(form, onDone);
  };

  const SelectField = ({
    label,
    k,
    options,
  }: {
    label: string;
    k: keyof RiskInput;
    options: readonly string[];
  }) => (
    <div className="space-y-1">
      <label className="text-sm font-medium">{label}</label>
      <Select value={form[k] as string} onValueChange={(v) => set(k, v)}>
        <SelectTrigger className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o} value={o}>
              {o}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[600px] max-h-[85vh] overflow-y-auto bg-card">
        <DialogHeader>
          <DialogTitle className="text-2xl">
            {ownerMode ? "Update Risk (Owner)" : risk ? "Edit Risk" : "Add Risk"}
          </DialogTitle>
        </DialogHeader>

        {ownerMode ? (
          /* Owner: read-only summary + editable Notes & Status only. */
          <div className="space-y-4">
            <div className="rounded-md border p-3 space-y-1 bg-muted/40">
              <p className="text-sm font-semibold text-foreground">{risk?.description}</p>
              <p className="text-xs text-muted-foreground">
                Severity {risk?.severity} · {risk?.strategy} · Phase: {risk?.phase}
              </p>
            </div>
            <SelectField label="Status" k="status" options={STATUSES} />
            <div className="space-y-1">
              <label className="text-sm font-medium">Notes</label>
              <Textarea
                rows={4}
                value={form.notes ?? ""}
                onChange={(e) => set("notes", e.target.value)}
                placeholder="Add progress notes on this risk"
              />
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-1">
              <label className="text-sm font-medium">Risk Description</label>
              <Textarea
                rows={2}
                value={form.description ?? ""}
                onChange={(e) => set("description", e.target.value)}
                placeholder="Describe the risk"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <SelectField label="Likelihood" k="likelihood" options={LEVELS} />
              <SelectField label="Impact" k="impact" options={LEVELS} />
            </div>
            <div className="flex items-center gap-2 text-sm">
              <span className="font-medium">Computed severity:</span>
              <Badge className={SEV_STYLE[previewSeverity]}>{previewSeverity}</Badge>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <SelectField label="Strategy" k="strategy" options={STRATEGIES} />
              <SelectField label="Phase" k="phase" options={PHASES} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-sm font-medium">Owner</label>
                <Select
                  value={form.owner || "none"}
                  onValueChange={(v) => set("owner", v === "none" ? "" : v)}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select owner" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Unassigned</SelectItem>
                    {members.map((m) => (
                      <SelectItem key={m._id} value={m._id}>
                        {m.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <SelectField label="Status" k="status" options={STATUSES} />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Mitigating Action</label>
              <Textarea rows={2} value={form.mitigatingAction ?? ""} onChange={(e) => set("mitigatingAction", e.target.value)} placeholder="How will this be mitigated?" />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Notes</label>
              <Textarea rows={2} value={form.notes ?? ""} onChange={(e) => set("notes", e.target.value)} placeholder="Optional notes" />
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={isPending}>
            {isPending ? "Saving..." : risk ? "Save Changes" : "Add Risk"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
