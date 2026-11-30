export type ScenarioStatus = "under_review" | "approved";

export interface ProductRef { productId: string; why: string }

export interface Scenario {
  id: string;
  title: string;
  customerType: string;
  situation: string;
  profile: string;
  needChips: string[];
  questionsToAsk: string[];
  core: ProductRef[];
  optional: ProductRef[];
  checkBeforeQuoting: string[];
  talkingPoints: string[];
  watchOuts: string[];
  confirmWithProfessionalServices: string[];
  status: ScenarioStatus;
  expertAdvice: string;
  updatedAt?: string;
  updatedBy?: string | null;
}

/** What the form sends (the server adds id, dates and who changed it). */
export type ScenarioInput = Omit<Scenario, "id" | "updatedAt" | "updatedBy">;

export interface ScenarioData {
  scenarios: Scenario[];
  lastUpdated: { at: string; by: string | null } | null;
  permissions: { canEdit: boolean };
}

export const STATUS_LABEL: Record<ScenarioStatus, string> = {
  under_review: "Under review",
  approved: "Approved",
};

export interface RequestEntry {
  id: string;
  scenarioId: string;
  scenarioTitle: string;
  type: "ask" | "download";
  question: string;
  askedBy: string;
  at: string;
  /** a demonstration entry, not a real question */
  demo?: boolean;
}

export interface RequestSummary {
  scenarioId: string;
  title: string;
  asks: number;
  people: number;
  lastAskedAt: string;
  /** asked about often enough that training may help */
  flagged: boolean;
}

export interface SimilarTopic {
  terms: string[];
  count: number;
  people: number;
  scenarios: string[];
  examples: string[];
  lastAt: string;
}

/** One month of counts for one scenario (scenarioId "__all__" = the month's totals). No names or questions. */
export interface HistoryRow {
  month: string; // "2026-11"
  scenarioId: string;
  title: string;
  asks: number;
  downloads: number;
  people: number;
}

export interface RequestsData {
  windowDays: number;
  threshold: number;
  retentionMonths: number;
  /** questions that keep coming up (same words, different people) in the last 30 days */
  similar: SimilarTopic[];
  history: HistoryRow[];
  entries: RequestEntry[];
  summary: RequestSummary[];
}
