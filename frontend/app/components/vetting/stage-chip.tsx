import { cn } from "@/lib/utils";
import type { VettingStage } from "@/hooks/use-vetting";

// The vetting stage as the vetting officer, the sales rep and the Performance client lists see it.
export const STAGE_LABEL: Record<VettingStage, string> = {
  not_submitted: "Not submitted",
  pending: "Pending",
  in_progress: "In progress",
  director: "Awaiting director approval",
  awaiting_info: "Awaiting information",
  complete: "Complete",
};

// A sales rep sees one status after submitting, "Vetting in progress", until the vetting team has decided.
export const stageLabel = (stage: VettingStage, officer: boolean) =>
  !officer && (stage === "pending" || stage === "in_progress") ? "Vetting in progress" : stage === "not_submitted" && !officer ? "Draft" : STAGE_LABEL[stage];

export const STAGE_STYLE: Record<VettingStage, string> = {
  not_submitted: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
  pending: "bg-amber-100 text-amber-900 dark:bg-amber-950/40 dark:text-amber-300",
  in_progress: "bg-blue-100 text-blue-800 dark:bg-blue-950/40 dark:text-blue-300",
  director: "bg-violet-100 text-violet-800 dark:bg-violet-950/40 dark:text-violet-300",
  awaiting_info: "bg-orange-100 text-orange-800 dark:bg-orange-950/40 dark:text-orange-300",
  complete: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300",
};

export function Chip({ className, children }: { className?: string; children: React.ReactNode }) {
  return <span className={cn("inline-block whitespace-nowrap rounded px-2 py-0.5 t-small font-semibold", className)}>{children}</span>;
}

export function StageChip({ stage }: { stage: VettingStage }) {
  return <Chip className={STAGE_STYLE[stage]}>{STAGE_LABEL[stage]}</Chip>;
}
