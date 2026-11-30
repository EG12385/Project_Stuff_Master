import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { toast } from "sonner";
import { CheckCircle2, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { postData } from "@/lib/fetch-util";

const AcceptInvite = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const navigate = useNavigate();

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async () => {
    if (!token) { toast.error("This invite link is missing its token."); return; }
    if (password.length < 6) { toast.error("Password must be at least 6 characters."); return; }
    if (password !== confirm) { toast.error("Passwords do not match."); return; }
    setPending(true);
    try {
      await postData("/auth/accept-invite", { token, password });
      setDone(true);
      toast.success("Account activated — you can now sign in.");
      setTimeout(() => navigate("/sign-in"), 1200);
    } catch (e: any) {
      toast.error(e?.response?.data?.message || "Couldn't activate the account.");
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="min-h-svh grid place-items-center p-4">
      <Card className="w-full max-w-md shadow-lg">
        <CardHeader>
          <CardTitle className="text-2xl">Set up your account</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {!token ? (
            <p className="text-sm text-destructive">This invite link is invalid. Please ask your administrator to resend it.</p>
          ) : done ? (
            <div className="flex items-center gap-2 text-emerald-600">
              <CheckCircle2 className="size-5" /> Account activated. Redirecting to sign in…
            </div>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">Choose a password to activate your SLiM account.</p>
              <div className="space-y-1">
                <label className="text-sm font-medium text-foreground">New password</label>
                <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" />
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium text-foreground">Confirm password</label>
                <Input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && submit()} placeholder="Re-enter password" />
              </div>
              <Button className="w-full" onClick={submit} disabled={pending}>
                {pending ? (<><Loader2 className="size-4 mr-2 animate-spin" /> Activating…</>) : "Activate account"}
              </Button>
              <p className="text-center text-sm text-muted-foreground">
                Already set up? <Link to="/sign-in" className="text-primary font-medium hover:underline">Sign in</Link>
              </p>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default AcceptInvite;
