import { Link } from "react-router";
import { ShieldAlert } from "lucide-react";

// What a division page shows when its figures did not load: a plain "no access" when the server refused (the person's profile does not
// include this division), otherwise the usual "try again" message.
export function DivisionError({ error, what }: { error: unknown; what: string }) {
  const forbidden = (error as { response?: { status?: number } } | null)?.response?.status === 403;
  if (forbidden) {
    return (
      <div className="space-y-2 py-10 text-center">
        <ShieldAlert className="mx-auto size-8 text-muted-foreground" aria-hidden="true" />
        <p className="text-lg font-semibold">You do not have access to this division</p>
        <p className="mx-auto max-w-md text-sm text-muted-foreground">Your profile does not include {what}. Ask an administrator if you need it.</p>
        <Link to="/performance" className="text-sm underline">Back to Performance</Link>
      </div>
    );
  }
  return <div className="space-y-2 py-10 text-center"><p className="text-lg font-semibold">The {what} figures could not be loaded right now.</p><p className="text-sm text-muted-foreground">Please try again in a moment.</p></div>;
}
