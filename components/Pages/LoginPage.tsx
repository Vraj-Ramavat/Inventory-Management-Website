"use client";

import { useState, useEffect, useLayoutEffect, useRef } from "react";
import { useAuth } from "@/contexts";
import { useRouter, useSearchParams } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import Link from "next/link";
import { useToast } from "@/hooks/use-toast";
import Image from "next/image";
import { Shield, Loader2, Store, ShoppingBag } from "lucide-react";

/**
 * Test account credentials for quick login
 * Each account has its own password that can be changed independently
 */
const testAccounts = {
  "guest-user": {
    email: "gkv.admin@admin.com",
    password: "gkvadmin12345678",
  },
  "guest-supplier": {
    email: "gkc.site@site.com",
    password: "gkvsite@12345678",
  },
  "guest-finance": {
    email: "test@finance.com",
    password: "finance12345678",
  },
};

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [selectedRole, setSelectedRole] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);
  const [isNavigatingToHome, setIsNavigatingToHome] = useState(false);
  const [selectMounted, setSelectMounted] = useState(false);
  const { login, isLoggedIn, user, isCheckingAuth } = useAuth();
  
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const navigatingFromSubmitRef = useRef(false);

  useLayoutEffect(() => {
    setSelectMounted(true);
  }, []);

  useEffect(() => {
    if (isLoggedIn && !navigatingFromSubmitRef.current && !isCheckingAuth) {
      const dest =
        user?.role === "supplier"
          ? "/supplier"
          : user?.role === "finance"
            ? "/finance"
            : "/";
      window.location.href = dest;
    }
  }, [isLoggedIn, user, isCheckingAuth]);

  useEffect(() => {
    const error = searchParams.get("error");
    if (error) {
      let errorMessage = "An error occurred during Google sign-in.";
      if (error === "oauth_not_configured") {
        errorMessage =
          "Google OAuth is not configured. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to .env.local.";
      } else if (error === "oauth_failed") {
        errorMessage = "Google sign-in was cancelled or failed.";
      } else if (error === "token_exchange_failed") {
        errorMessage =
          "Google token exchange failed. Check authorized redirect URI in Google Cloud console.";
      } else if (error === "invalid_state") {
        errorMessage =
          "Google sign-in state validation failed. Please try again.";
      }
      
      toast({
        title: "Sign-In Failed",
        description: errorMessage,
        variant: "destructive",
      });
      router.replace("/login");
    }
  }, [searchParams, router, toast]);

  const handleRoleSelect = (value: string) => {
    if (value === "clear") {
      setSelectedRole("");
      setEmail("");
      setPassword("");
    } else {
      setSelectedRole(value);
      const account = testAccounts[value as keyof typeof testAccounts];
      if (account) {
        setEmail(account.email);
        setPassword(account.password);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const userData = await login(email, password);
      navigatingFromSubmitRef.current = true;
      setIsNavigatingToHome(true);
      toast({ title: `Welcome back! 👋` });
      window.location.href =
        userData.role === "supplier"
          ? "/supplier"
          : userData.role === "finance"
            ? "/finance"
            : "/";
    } catch (error: any) {
      toast({
        title: "Login Failed",
        description: error?.response?.data?.error || "Invalid credentials",
        variant: "destructive",
      });
      setIsLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_top,_rgba(59,130,246,0.15),transparent_55%),radial-gradient(circle_at_bottom,_rgba(236,72,153,0.12),transparent_65%)]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,_rgba(255,255,255,0.3),transparent_60%)] dark:bg-[radial-gradient(circle_at_center,_rgba(255,255,255,0.05),transparent_60%)]"></div>

      <div className="relative z-10 w-full">
        <div className="flex flex-col lg:flex-row min-h-screen">
          <div className="hidden lg:flex lg:w-1/2 relative items-center justify-center p-8">
            <div className="absolute inset-0 opacity-25">
              <Image src="/stock_inventory.svg" alt="Illustration" fill className="object-contain" priority />
            </div>
            <div className="relative z-10 max-w-2xl text-center">
              <div className="rounded-[28px] border bg-white/40 dark:bg-white/5 backdrop-blur-sm p-6 sm:p-8 shadow-xl">
                <h1 className="text-xl sm:text-2xl lg:text-3xl font-semibold mb-3 sm:mb-4">GKV Inventory Management</h1>
                <p className="text-muted-foreground text-sm sm:text-base">Manage your products, orders, and sites in one place.</p>
              </div>
            </div>
          </div>

          <div className="w-full lg:w-1/2 flex items-center justify-center p-3 sm:p-6">
            <div className="w-full max-w-md rounded-[28px] border bg-white/60 dark:bg-white/5 backdrop-blur-sm p-4 sm:p-8 shadow-2xl">
              <div className="text-center mb-6 sm:mb-8">
                <h2 className="text-xl sm:text-2xl font-bold">Welcome Back</h2>
                <p className="text-muted-foreground text-sm sm:text-base">Sign in to your account</p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-3 sm:space-y-4 mb-4 sm:mb-6">
                {/* Quick Access selector removed per request. Preserved original block below for reference.
                <div className="space-y-2">
                  <label className="text-sm font-medium">Quick Access</label>
                  {!selectMounted ? (
                    <div className="h-11 w-full rounded-md border px-3 py-2 text-sm">Loading...</div>
                  ) : (
                    <Select value={selectedRole} onValueChange={handleRoleSelect}>
                      <SelectTrigger className="w-full bg-white/10">
                        <SelectValue placeholder="Select demo account" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="guest-user">Admin</SelectItem>
                        {selectedRole && <SelectItem value="clear">Clear</SelectItem>}
                      </SelectContent>
                    </Select>
                  )}
                </div>
                */}

                <div className="space-y-2">
                  <label htmlFor="email" className="text-sm font-medium">Email</label>
                  <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" required className="bg-white/10" />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor="password" className="text-sm font-medium">Password</label>
                    <Link href="/forgot-password" className="text-xs text-primary hover:underline transition-all">
                      Forgot password?
                    </Link>
                  </div>
                  <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required className="bg-white/10" />
                </div>

                <Button type="submit" className="w-full rounded-xl" disabled={isLoading || isNavigatingToHome}>
                  {isLoading || isNavigatingToHome ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : "Sign In"}
                </Button>
              </form>

              <div className="text-center text-sm">
                <p className="text-muted-foreground">Don't have an account? <Link href="/register" className="text-primary font-medium hover:underline">Sign up</Link></p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
