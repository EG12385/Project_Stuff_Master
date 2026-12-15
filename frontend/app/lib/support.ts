// Shapes returned by GET /performance/support/:key and /performance/support/:key/staff/:name (see backend/libs/support.js).
import type { Meta, TicketData } from "@/lib/finance";

/** One open ticket of the division's desks (Metabase question 556). */
export interface SupportTicket {
  ticket: number | string; url?: string; subject?: string; division: string; desk?: string; is_vip?: boolean; kind?: string; status?: string; priority?: string;
  agent?: string; unassigned?: boolean; client?: string; created_on?: string; age_days?: number; hours_since_update?: number;
  sla_response_state?: string; sla_resolve_state?: string; sla_type?: string; escalated?: boolean; is_pending?: boolean; actionable?: boolean; staff_replied?: boolean; with_vendor?: boolean; tags?: string;
  belongsElsewhere?: boolean;
}
/** One open task (question 559). */
export interface SupportTask {
  task: number | string; url?: string; title?: string; division: string; agent?: string; project?: string; stage?: string; is_vendor?: boolean; overdue?: boolean;
  assigned_on?: string; age_days?: number; ticket_id?: number | null; ticket_url?: string | null;
}
/** A ticket a staff member holds in a desk that is not a Support desk (question 557). */
export interface HeldTicket { ticket: number | string; url?: string; subject?: string; division: string; agent?: string; desk?: string; status?: string; client?: string; created_on?: string; age_days?: number }
export interface SupportClosed { ticket: number | string; url?: string; subject?: string; desk?: string; division?: string; client?: string; agent?: string; status?: string; created_on?: string; closed_on?: string; closed_at?: string; days_to_close?: number }

export interface GridCard { key: string; label: string; value: number; tone: "red" | "amber" | "blue" | "orange" }
export interface GridRow { period: string; label: string; opened: number; resolved: number; tasksCreated: number; tasksCompleted: number }
export interface SupportStaff {
  uid: number; name: string; section: string; role: string; roleLabel: string; lead: boolean; note: string; reportsTo: string; inRace: boolean;
  open: number; openOtherDivision: number; pending: number; held: number; tasks: number; tasksOverdue: number;
  closedPeriod: number; closedToday: number; closedLast: number; avgDaysToClose: number | null;
}

export interface SupportData extends Meta {
  key: string; division: "Channel" | "Direct"; name: string; period: string;
  grid: { left: GridCard[]; middle: GridRow[]; right: GridCard[] };
  alerts: { tone: "bad" | "warn"; text: string; target: string }[];
  kpis: { open: number; pending: number; noReply: number; outSla: number };
  open: { total: number; rows: SupportTicket[] };
  held: { total: number; rows: HeldTicket[] };
  tasks: { total: number; rows: SupportTask[] };
  tickets: TicketData;
  sla: { target: number; responsePct: number | null; resolvePct: number | null; slaTickets: number; outNow: number; dueSoon: number };
  queues: { desk: string; open: number; pending: number; actionable: number; unassigned: number; outSla: number; vendor: number }[];
  byPriority: { agent: string; p1: number; p2: number; p3: number; none: number }[];
  handoffs: { tickets: number; avgReassigns: number; neverReassigned: number; resolvedByFirst: number; medianFirstReplyHours: number; replyWithin1h: number } | null;
  controllers: { name: string; movedOn: number; tickets: number; openNow: number }[];
  managers: { name: string; movedOn: number }[];
  moved: { name: string; movedOn: number }[];
  daily: { day: string; created: number; resolved: number }[];
  hotspots: { client: string; tickets_30d: number; open_now: number; top_reseller?: string; top_tag?: string }[];
  staffDivision: Record<string, string>;
  staff: SupportStaff[]; sections: string[]; roles: Record<string, string>;
  registerNote: string;
  canExport: boolean; canSummarise: boolean; viewableStaff: string[];
}

export interface SupportStaffData extends Meta {
  me: SupportStaff; division: string; name: string; section: string; team: string[]; rank: number; teamSize: number; period: string;
  tickets: SupportTicket[]; tasks: SupportTask[]; held: HeldTicket[]; closedTickets: SupportClosed[];
}

export const SUPPORT_PERIODS: [string, string][] = [["Today", "today"], ["Yesterday", "yesterday"], ["Last 7 days", "7d"], ["Last 30 days", "30d"], ["This month", "mtd"]];
