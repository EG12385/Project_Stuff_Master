// The Billing monitor: every CRM's new MRC by month, quarter and year, against their own 3-month average and their monthly target.
export type MonitorStatus = "attention" | "watch" | "ok" | "nodata";
export type MonitorRep = {
  rep: string; division: string; divisionName: string; manager: string; managerId: string; targetSource: "SLiM" | "Metabase" | "none";
  months: { month: string; label: string; newMrc: number; partial: boolean }[]; lastMonth: string; lastMonthLabel: string;
  month: { value: number; average3: number; vsAverage: number | null; target: number; vsTarget: number | null };
  quarter: { value: number; previous: number; change: number | null; target: number; vsTarget: number | null; label: string };
  year: { value: number; average: number; target: number; vsTarget: number | null; label: string };
  thisMonth: number; totalMrc: number; trend: "up" | "down" | "flat"; status: MonitorStatus; reasons: string[];
};
export type MonitorData = {
  reps: MonitorRep[]; tiles: { reps: number; attention: number; watch: number; ok: number; nodata: number; noManager: number };
  lastMonth: string; lastMonthLabel: string; thresholds: { average: number; target: number }; missing: number; demo: boolean; live: boolean;
  canSend: boolean; testMode: boolean; auto: boolean; runDay: number;
  lastRun: { month: string; at: string; mode: "auto" | "manual"; test: boolean; flagged: number; byName: string } | null;
};
export type SendResult = { ok: boolean; message?: string; month?: string; flagged?: number; test?: boolean; notified?: { rep: string; manager: string; sentTo: string; reasons: string[] }[] };
