import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useLoginMutation } from "@/hooks/use-auths";
import { useTwoFactorVerify } from "@/hooks/use-two-factor";
import { useState } from "react";
//import { useLoginMutation } from "@/hooks/use-auth";
import { signInSchema } from "@/lib/schema";
import { useAuth } from "@/provider/auth-context";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router";
import { toast } from "sonner";
import { z } from "zod";

type SigninFormData = z.infer<typeof signInSchema>;

const SignIn = () => {
  const navigate = useNavigate();
  const { login } = useAuth();

  const form = useForm<SigninFormData>({
    resolver: zodResolver(signInSchema),
    defaultValues: {
      email: "",
      password: "",
      rememberMe: false,
    },
  });
  const { mutate, isPending } = useLoginMutation();
  const verify = useTwoFactorVerify();
  // Set when the password was right and the account uses two-factor authentication.
  const [challenge, setChallenge] = useState<string | null>(null);
  const [code, setCode] = useState("");

  const finish = (data: any) => {
    login(data);
    toast.success("Login successful");

    // Route by role. Users stored before roles existed default to "user".
    const role = data?.user?.role ?? "user";
    if (role === "client") {
      // Clients only see the project registry (their own projects).
      navigate("/workspaces");
    } else {
      navigate("/dashboard");
    }
  };

  const handleCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!challenge) return;
    verify.mutate({ challengeToken: challenge, code: code.trim() }, {
      onSuccess: (data) => {
        if (data.usedRecoveryCode) toast.message(`Recovery code used. ${data.recoveryLeft ?? 0} left. Set up new codes in your profile.`);
        finish(data);
      },
      onError: (error: any) => {
        toast.error(error.response?.data?.message || "An error occurred");
        // The sign-in timed out: start again from the password.
        if (error.response?.status === 401) { setChallenge(null); setCode(""); }
      },
    });
  };

  const handleOnSubmit = (values: SigninFormData) => {
    mutate(values, {
      onSuccess: (data) => {
        if (data.twoFactorRequired && data.challengeToken) {
          setChallenge(data.challengeToken);
          return;
        }
        finish(data);
      },
      onError: (error: any) => {
        const errorMessage =
          error.response?.data?.message || "An error occurred";
        console.log(error);
        toast.error(errorMessage);
      },
    });
  };


return<div
className="min-h-screen flex flex-col items-center justify-center bg-muted/40 ml-80 mr-80"
>
 
  <Card className="max-w-md w-md shadow-2xs">
    <CardHeader  className="text-center mb-5">
      <CardTitle className='text-2xl font-bold'>ICTGlobe Projects</CardTitle>
      <CardTitle className="text-s font-bold">
      Welcome Back
      </CardTitle>
      <CardTitle className="text-sm">
      Sign into your account to continue
      </CardTitle>
    {/*<CardDescription className="text-sm text-muted-foreground">Sign into your account to continue</CardDescription>*/}
    </CardHeader>
    <CardContent>
      {challenge ? (
        <form onSubmit={handleCode} className="space-y-6">
          <div className="space-y-2">
            <p className="text-sm font-medium">Enter the 6-digit code from your authenticator app</p>
            <Input
              autoFocus
              inputMode="text"
              autoComplete="one-time-code"
              placeholder="123456"
              maxLength={11}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/[^0-9a-fA-F-]/g, ""))}
            />
            <p className="text-xs text-muted-foreground">Lost your phone? Type one of your recovery codes instead.</p>
          </div>
          <Button type="submit" className="w-full" disabled={verify.isPending || code.length < 6}>
            {verify.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin"/> : "Verify and sign in"}
          </Button>
          <button type="button" className="w-full text-sm text-blue-600" onClick={() => { setChallenge(null); setCode(""); }}>
            Back to sign in
          </button>
        </form>
      ) : (
      <Form {...form}>
        <form 
        onSubmit={form.handleSubmit(handleOnSubmit)}
        className="space-y-6">
          <FormField
            control={form.control}
            name="email"
            render={({field}) => (
              <FormItem>
                <FormLabel>User Email</FormLabel>
                <FormControl>            
                  <Input 
                  type="email" 
                  placeholder='example@email.com' 
                  {...field} 
                  />         
                </FormControl>
                <FormMessage/>
              </FormItem>
              
            )}
           />
            <FormField
            control={form.control}
            name="password"
            render={({field}) => (
              <FormItem>
                <div className="flex items-center justify-between">
                <FormLabel>Confirm Your Password</FormLabel>
                <Link
                to="/forgot-password"
                className="text-sm text-blue-600"
                >
                  Forgot Password?
                </Link>
                </div>
                <FormControl>
                  <Input 
                  type="password" 
                  placeholder='*********' 
                  {...field} 
                  />
                </FormControl>
                <FormMessage/>
              </FormItem>             
            )}
           />

           <FormField
            control={form.control}
            name="rememberMe"
            render={({field}) => (
              <FormItem className="flex flex-row items-center gap-2 space-y-0">
                <FormControl>
                  <input
                    type="checkbox"
                    className="size-4 accent-primary"
                    checked={!!field.value}
                    onChange={(e) => field.onChange(e.target.checked)}
                  />
                </FormControl>
                <FormLabel className="font-normal cursor-pointer">Keep me signed in for 30 days</FormLabel>
              </FormItem>
            )}
           />

           <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? <Loader2 className="w-4 h-4 mr-2"/> : "Sign In"}
           </Button>
        </form>

      </Form>
      )}
      <CardFooter className="flex items-center justify-center mt-6">
      <div className="flex items-center justify-center">
              <p className="text-sm text-muted-foreground">
                Access is invite-only. Contact your administrator if you need an account.
              </p>
            </div>
      </CardFooter>
    </CardContent>

  </Card>
</div> 

}

export default SignIn;