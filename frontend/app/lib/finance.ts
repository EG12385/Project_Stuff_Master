// Shapes returned by GET /performance/finance and /performance/finance/staff/:name (see backend/libs/finance.js and libs/tickets.js).
// The ticket shapes are shared: Support will use the same ones.

export interface TicketRow {
  ticket: number | string;
  url?: string;
  subject?: string;
  queue_group?: string;
  team?: string;
  status?: string;
  rep?: string;
  priority?: string;
  health?: string;
  health_code?: string;
  with_whom?: string;
  why?: string;
  wd_since_progress?: number;
  age_band?: string;
  next_action?: string;
  mgmt?: boolean;
  stagnant?: boolean;
  unanswered?: boolean;
  overdue_promise?: boolean;
  no_next_action?: boolean;
  unassigned?: boolean;
  aluxium_escalated?: boolean;
  escalation?: string;
  score?: number;
  amount_outstanding?: number | null;
  // The rest of the register question's columns (shown under "All columns" in the Escalations list).
  reseller?: string; reseller_inferred?: boolean; ticket_type?: string; ball?: string; ball_why?: string; why_all?: string;
  wd_since_logged?: number; blocker?: string; responsible?: string; escalation_all?: string;
  last_meaningful?: string; last_reseller?: string; last_internal?: string;
  customer_sla?: string; first_response_sla?: string; first_response_detail?: string; resolution_sla?: string; resolution_detail?: string; sla_deadline_at?: string;
  unans_wd?: number; repeat_fu?: boolean; reseller_msgs_since_reply?: number; pending_overdue?: boolean; quote_stuck?: boolean; closure_due?: boolean;
  no_reply?: boolean; no_follow_up?: boolean; busy_no_progress?: boolean;
  reseller_msgs?: number; replies?: number; notes?: number; internal_emails?: number;
}

export interface TicketTally {
  open: number; red: number; amber: number; green: number; grey: number;
  withUs: number; withThem: number; stagnant: number; overdue: number; mgmt: number; unanswered: number; noNext: number; unassigned: number;
}

export interface TicketTiles extends TicketTally { newIn: number | null; closed: number | null; periodLabel: string | null }

export interface TicketGroup extends TicketTally { group: string; bands: Record<string, number>; newIn: number | null; closed: number | null }

export interface TicketData {
  tiles: TicketTiles;
  groups: TicketGroup[];
  bands: Record<string, number>;
  byAgent: (TicketTally & { agent: string })[];
  escalations: TicketRow[];
  register: { total: number; rows: TicketRow[] };
}

export interface FinanceStaff extends TicketTally {
  name: string; team: string;
  /** false = left out of the race and leader board (they do not work the tickets themselves) */
  inRace?: boolean;
  closedPeriod: number; closedToday: number; closedLast: number; avgDaysToClose: number | null;
}

export interface ControlRow { pipeline: string; stage: string; orders: number; red: number; amber: number; noTask: number; carried: number; mrc: number; oldest: number }
export interface ControlOrder {
  order_id: number | string; url?: string; customer?: string; subject?: string; team?: string; unit?: string; stage?: string; salesperson?: string;
  task_status?: string; assignee?: string; health_code?: string; health?: string; why?: string; wd_in_stage?: number; in_stage_since?: string;
  expected_closing?: string | null; carry?: boolean; mrc?: number; nrc?: number; last_note?: string; next_action?: string; owner_name?: string; score?: number;
}
/** A cancellation ticket or an AB removal (kind says which) from the Churn questions. */
export interface CancellationRow {
  kind: "cancellation" | "ab_outstanding" | "ab_removed"; order_ref: string; url?: string; unit: string; stage?: string; subject?: string;
  mrc?: number; last_billing_date?: string; ab_status?: string; responsible?: string; removed_by?: string; removed_in_period_on?: string;
  category?: string; age_days?: number; task_deadline?: string; reconciliation?: string; churn_or_migration?: string; ack_sent?: boolean | string | null;
}
export interface BillingUnit { unit: string; period?: string; billed?: number; to_be_billed?: number; to_bill_over_10_days?: number }
export interface ToBillRow { order_ref: string; url?: string; sof?: string; unit?: string; fa?: string; task_status?: string; completed_on?: string; age_days?: number; age_bucket?: string; mrc?: number; nrc?: number; annuity_type?: string; subject?: string }
export interface AbRow { category?: string; order_ref: string; url?: string; unit?: string; stage?: string; last_billing_date?: string; mrc?: number; ab_status?: string; ab_removed_on?: string | null; alignment?: string; reconciliation?: string; responsible?: string; churn_or_migration?: string; subject?: string; task_deadline?: string; age_days?: number }

export interface ClosedTicket { ticket: number | string; url?: string; subject?: string; pipeline?: string; queue_group?: string; reseller?: string; agent?: string; status?: string; created_on?: string; closed_on?: string; closed_at?: string; days_to_close?: number }

// The period choices of the Finance pages: what the person sees, and the code the server's period setting understands.
export const FINANCE_PERIODS: [string, string][] = [["Today", "today"], ["Yesterday", "yesterday"], ["Last 7 days", "7d"], ["Last 30 days", "30d"], ["This month", "mtd"]];

export interface Meta { live: boolean; demo: boolean; updatedAt: string | null; stale: boolean; missing: number }

export interface FinanceData extends Meta {
  period: string;
  teams: string[];
  tickets: TicketData;
  staff: FinanceStaff[];
  billing: {
    all: BillingUnit | null;
    units: BillingUnit[];
    toBill: { total: number; bands: Record<string, number>; rows: ToBillRow[] };
    abRemovals: { total: number; rows: AbRow[] };
    cancellations: { all: Record<string, any> | null; counts: { cancellation: number; ab_outstanding: number; ab_removed: number }; rows: CancellationRow[] };
    control: ControlRow[];
    orders: { total: number; rows: ControlOrder[] };
  };
  canExport: boolean;
  canSummarise: boolean;
  viewableStaff: string[];
}

export interface FinanceStaffData extends Meta {
  me: FinanceStaff;
  team: string;
  rank: number;
  teamSize: number;
  period: string;
  tickets: TicketRow[];
  tiles: TicketTiles;
  closedTickets: ClosedTicket[];
}
