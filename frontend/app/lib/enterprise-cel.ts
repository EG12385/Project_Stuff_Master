// The Enterprise CEL section (Performance → Enterprise): the orders of the Enterprise Orders team in Aluxium, counted by billing period.
export type EntOrder = { ref: string; url?: string; subject: string; sof: string; stage: string; cel: string; annuity: string; received: string; daysInStage: number; target: string; completedOn: string; flags: string[]; period?: string };
export type EntPeriod = { key: string; start: string; end: string; label: string; completed: number; current: boolean };
export type EnterpriseCelData = {
  team: { manager?: string; crm?: string; cel?: string };
  cel: string; available: boolean; live: boolean; demo: boolean; updatedAt: string | null; stale: boolean;
  period: { key: string; start: string; end: string; label: string };
  periods: EntPeriod[];
  tiles: { open: number; completedThis: number; completedLast: number; average: number; attention: number; oldestDays: number; activeTotal: number; ownedByCel: number };
  owners: { name: string; orders: number }[];
  open: EntOrder[];
  completed: EntOrder[];
};
