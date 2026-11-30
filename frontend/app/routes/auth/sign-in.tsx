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

  const handleOnSubmit = (values: SigninFormData) => {
    mutate(values, {
      onSuccess: (data) => {
        login(data);
        console.log(data);
        toast.success("Login successful");

        // Route by role. Users stored before roles existed default to "user".
        const role = data?.user?.role ?? "user";
        if (role === "client") {
          // Phase 2 will send clients to the projects view only.
          // For now, clients land on the dashboard like everyone else.
          navigate("/dashboard");
        } else {
          navigate("/dashboard");
        }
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