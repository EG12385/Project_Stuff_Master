// The live Commercial pages (Commercial North, Commercial South, Enterprise): the shape of what the server sends
// (backend/libs/commercial.js). Figures are shown as Metabase answered them.
export interface CommercialRep {
  rank: number; rep: string; branch: string; target: number; new_mrc: number; new_mrc_sof: number; new_mrc_ninja: number;
  upgrade_mrc: number; renewal_mrc: number; total_mrc: number; total_nrc: number; sofs: number; ninja_orders: number;
  pct_target: number; pct_pace: number; status: "OVER" | "NEAR" | "UNDER" | "NO TARGET"; gap_to_target: number;
  /** "slim" when the target was set in SLiM by the manager; absent when it is the one Metabase holds */
  target_source?: "slim";
}
export interface CommercialQuote {
  reference: string; rep: string; branch: string; company: string; account: string; issued_on: string; age_days: number; age_band: string; mrc: number; new_mrc: number; nrc: number;
  /** the quote's order number in Aluxium ("OR#150959") and the link to its record; missing when Aluxium has no lead for the quote */
  order_ref?: string; url?: string;
}
export interface CommercialOverview {
  target: number; newMrc: number; totalMrc: number; pctTarget: number; pctPace: number; status: "OVER" | "NEAR" | "UNDER" | "NONE";
  reps: number; repsOver: number; repsUnder: number; openQuotes: number; openQuotesMrc: number; quotesOver30: number; nrc: number; sofs: number;
}
export interface CommercialData {
  division: string; branch: string; pipeline: string; period: string; name: string;
  /** 0 = this month; 1 to 3 = that many months back */
  back?: number;
  overview: CommercialOverview;
  race: CommercialRep[];
  /** new MRC per month for the last 14 months: the branch total, and by rep (lower case name) */
  monthly: { month: string; new_mrc: number }[]; repMonthly: Record<string, { month: string; new_mrc: number }[]>;
  /** the reps whose monthly target this person may set (their manager and admins) */
  editableReps: string[];
  /** quarterly new MRC targets set in SLiM for the division, by "financial year-quarter" (2026-3), and whether this person may change them */
  quarterTargets: Record<string, number>; canEditQuarterTargets: boolean;
  charts: { daily: any[]; monthly: any[]; churn: any[] };
  quotes: { total: number; bands: Record<string, number>; rows: CommercialQuote[]; byRep: any[] };
  pipelineRows: any[];
  canExport: boolean; canSummarise: boolean; viewableReps: string[];
  live: boolean; demo: boolean; updatedAt: string | null; stale: boolean; missing: number;
}
export interface CommercialTicket { ticket: number; url: string; subject: string; reseller: string; status: string; priority: string; health_code: string; health: string; ball: string; why: string; age: number; wd_since_progress: number; next_action: string; responsible: string; age_band: string; overdue_promise: boolean; no_next_action: boolean }
export interface CommercialRepData {
  division: string; branch: string; period: string; me: CommercialRep; rank: number; teamSize: number; team: CommercialOverview;
  quotes: CommercialQuote[]; quoteStats: any | null; monthly: { month: string; new_mrc: number }[];
  quarterTargets: Record<string, number>; canEditQuarterTargets: boolean;
  /** the rep's open reseller tickets, each with its Aluxium link */
  tickets: CommercialTicket[];
  canEditTarget: boolean; targetSetting: { newMrc: number; nrcGp: number; updatedByName?: string; updatedAt?: string } | null; accountability: any | null; charts: CommercialData["charts"];
  live: boolean; demo: boolean; updatedAt: string | null;
}
