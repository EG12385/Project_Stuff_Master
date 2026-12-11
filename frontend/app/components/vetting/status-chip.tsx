import { cn } from "@/lib/utils";
import type { VettingStatus } from "@/hooks/use-vetting";

export const STATUS_LABEL: Record<VettingStatus, string> = {
  draft: "Draft",
  in_vetting: "Vetting in progress",
  more_info: "More information needed",
  approved: "Approved",
  declined: "Declined",
  cancelled: "Cancelled",
};

const STYLE: Record<VettingStatus, string> = {
  draft: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
  in_vetting: "bg-amber-100 text-amber-900 dark:bg-amber-950/40 dark:text-amber-300",
  more_info: "bg-orange-100 text-orange-800 dark:bg-orange-950/40 dark:text-orange-300",
  approved: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300",
  declined: "bg-red-100 text-red-800 dark:bg-red-950/40 dark:text-red-300",
  cancelled: "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400",
};

export function StatusChip({ status, className }: { status: VettingStatus; className?: string }) {
  return <span className={cn("inline-block whitespace-nowrap rounded px-2 py-0.5 t-small font-semibold", STYLE[status], className)}>{STATUS_LABEL[status]}</span>;
}
