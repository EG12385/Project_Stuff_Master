import { ShieldAlert } from "lucide-react";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";

// Shown instead of a page the signed-in person has no access to.
export function NoAccess({ what }: { what?: string }) {
  return (
    <div className="space-y-3 py-16 text-center">
      <ShieldAlert className="mx-auto size-8 text-muted-foreground" aria-hidden="true" />
      <p className="t-h3">You do not have access to {what ?? "this section"}</p>
      <p className="mx-auto max-w-md t-body text-muted-foreground">Not part of your profile. From your profile account, ask an administrator if you need access.</p>
      <Button asChild variant="outline"><Link to="/dashboard">Back to the dashboard</Link></Button>
    </div>
  );
}
