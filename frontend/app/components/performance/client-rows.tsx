import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import type { ClientRow } from "@/hooks/use-performance";

// Shared by the division page's client lists: which tab a row belongs to, and the action for a vetting row.
export const isActive = (c: ClientRow) => (c.kind === "onboarding" || c.kind === "billing") && c.status === "Active";
export const isStopped = (c: ClientRow) => (c.kind === "onboarding" && (c.status === "Suspended" || c.status === "Inactive")) || (c.kind === "billing" && c.status === "Stopped");
export const isVetting = (c: ClientRow) => c.kind === "vetting";
export const isNew = (c: ClientRow) => c.kind === "onboarding" && c.status === "New";

export const SERVICES = ["Connectivity", "Voice", "Cloud", "Software", "Hardware", "Support"];

export function vettingLabel(c: Extract<ClientRow, { kind: "vetting" }>, isOfficer: boolean) {
  return isOfficer && (c.stage === "pending" || c.stage === "in_progress" || c.stage === "director") ? "Review" : c.stage === "not_submitted" ? "Add documents" : c.stage === "awaiting_info" ? "Upload missing" : "View";
}

export function ClientAction({ c, isOfficer }: { c: Extract<ClientRow, { kind: "vetting" }>; isOfficer: boolean }) {
  if (c.outcome === "approved") return <span className="text-xs text-muted-foreground">Ready to onboard</span>;
  return <Button asChild size="sm" variant="outline"><Link to={`/vetting/${c.id}`}>{vettingLabel(c, isOfficer)}</Link></Button>;
}
