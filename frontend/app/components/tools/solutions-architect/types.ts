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
