import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  useTwoFactorDisable,
  useTwoFactorEnable,
  useTwoFactorRecovery,
  useTwoFactorSetup,
  useTwoFactorStatus,
} from "@/hooks/use-two-factor";
import { AlertCircle, Copy, Download, Loader2, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

const msg = (e: any) => e?.response?.data?.message || "Something went wrong. Please try again.";
const clean = (v: string) => v.replace(/[^0-9a-fA-F-]/g, "").slice(0, 11);

// Recovery codes are shown once. The person must save them before closing.
const RecoveryCodes = ({ codes, onDone }: { codes: string[]; onDone: () => void }) => {
  const text = codes.join("\n");
  const download = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([`SLiM recovery codes\nEach code works once.\n\n${text}\n`], { type: "text/plain" }));
    a.download = "SLiM-recovery-codes.txt";
    a.click();
  };
  return (
    <div className="space-y-3">
      <Alert>
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>
          Save these recovery codes now. They are shown only once. Each one works one time if you lose your phone.
        </AlertDescription>
      </Alert>
      <div className="grid grid-cols-2 gap-2 rounded-md border bg-muted/40 p-3 font-mono t-small">
        {codes.map((c) => <span key={c}>{c}</span>)}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => { navigator.clipboard?.writeText(text); toast.success("Copied"); }}>
          <Copy className="mr-2 h-4 w-4" />Copy
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={download}>
          <Download className="mr-2 h-4 w-4" />Download
        </Button>
        <Button type="button" size="sm" onClick={onDone}>I have saved them</Button>
      </div>
    </div>
  );
};

export const TwoFactorCard = () => {
  const { data: st, isLoading } = useTwoFactorStatus();
  const setup = useTwoFactorSetup();
  const enable = useTwoFactorEnable();
  const disable = useTwoFactorDisable();
  const recovery = useTwoFactorRecovery();

  const [pending, setPending] = useState<{ secret: string; qr: string } | null>(null);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"" | "disable" | "recovery">("");
  const [codes, setCodes] = useState<string[] | null>(null);

  const reset = () => { setPending(null); setCode(""); setPassword(""); setMode(""); };

  const start = () => setup.mutate(undefined, { onSuccess: (d) => setPending({ secret: d.secret, qr: d.qr }), onError: (e) => toast.error(msg(e)) });
  const confirm = () => enable.mutate(code.trim(), {
    onSuccess: (d) => { setCodes(d.recoveryCodes); reset(); toast.success("Two-factor authentication is on"); },
    onError: (e) => toast.error(msg(e)),
  });
  const turnOff = () => disable.mutate({ code: code.trim(), password }, {
    onSuccess: () => { reset(); toast.success("Two-factor authentication is off"); },
    onError: (e) => toast.error(msg(e)),
  });
  const newCodes = () => recovery.mutate(code.trim(), {
    onSuccess: (d) => { setCodes(d.recoveryCodes); reset(); },
    onError: (e) => toast.error(msg(e)),
  });

  return (
    <Card id="two-factor">
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2"><ShieldCheck className="h-5 w-5" />Two-factor authentication</CardTitle>
          {st && <Badge variant={st.enabled ? "default" : "outline"}>{st.enabled ? "On" : "Off"}</Badge>}
        </div>
        <CardDescription>
          Adds a second step when you sign in: a 6-digit code from an authenticator app on your phone, such as Microsoft Authenticator, Google Authenticator or Authy.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}

        {st?.required && !st.enabled && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>Two-factor authentication is required for your role. Set it up below to continue using SLiM.</AlertDescription>
          </Alert>
        )}

        {codes && <RecoveryCodes codes={codes} onDone={() => setCodes(null)} />}

        {st && !st.enabled && !pending && !codes && (
          <Button type="button" onClick={start} disabled={setup.isPending}>
            {setup.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Set up
          </Button>
        )}

        {pending && (
          <div className="space-y-4">
            <ol className="list-decimal space-y-1 pl-5 t-small text-muted-foreground">
              <li>Open your authenticator app and choose to add an account.</li>
              <li>Scan this QR code, or type the key in by hand.</li>
              <li>Type the 6-digit code the app shows, then press Turn on.</li>
            </ol>
            <div className="flex flex-wrap items-center gap-4">
              <img src={pending.qr} alt="QR code for your authenticator app" className="h-[180px] w-[180px] rounded-md border bg-white p-1" />
              <div className="t-small">
                <p className="text-muted-foreground">Key to type in by hand</p>
                <p className="select-all break-all font-mono">{pending.secret.replace(/(.{4})/g, "$1 ").trim()}</p>
              </div>
            </div>
            <div className="grid max-w-xs gap-2">
              <Label htmlFor="tf-code">6-digit code</Label>
              <Input id="tf-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="123456" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
            </div>
            <div className="flex gap-2">
              <Button type="button" onClick={confirm} disabled={code.length !== 6 || enable.isPending}>
                {enable.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Turn on
              </Button>
              <Button type="button" variant="outline" onClick={reset}>Cancel</Button>
            </div>
          </div>
        )}

        {st?.enabled && !codes && (
          <div className="space-y-4">
            <p className="t-small text-muted-foreground">
              Turned on{st.enabledAt ? ` on ${new Date(st.enabledAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}` : ""}.
              {" "}You have {st.recoveryLeft} recovery code{st.recoveryLeft === 1 ? "" : "s"} left.
            </p>

            {mode === "" && (
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" onClick={() => setMode("recovery")}>New recovery codes</Button>
                {!st.required && <Button type="button" variant="outline" onClick={() => setMode("disable")}>Turn off</Button>}
              </div>
            )}

            {mode !== "" && (
              <div className="grid max-w-xs gap-3">
                {mode === "disable" && (
                  <div className="grid gap-2">
                    <Label htmlFor="tf-pw">Your password</Label>
                    <Input id="tf-pw" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
                  </div>
                )}
                <div className="grid gap-2">
                  <Label htmlFor="tf-code2">Code from your app</Label>
                  <Input id="tf-code2" inputMode="numeric" autoComplete="one-time-code" maxLength={11} placeholder="123456" value={code} onChange={(e) => setCode(clean(e.target.value))} />
                </div>
                <div className="flex gap-2">
                  {mode === "disable" ? (
                    <Button type="button" variant="destructive" onClick={turnOff} disabled={!code || !password || disable.isPending}>
                      {disable.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Turn off
                    </Button>
                  ) : (
                    <Button type="button" onClick={newCodes} disabled={!code || recovery.isPending}>
                      {recovery.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Get new codes
                    </Button>
                  )}
                  <Button type="button" variant="outline" onClick={reset}>Cancel</Button>
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
};
