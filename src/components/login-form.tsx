"use client";

import type React from "react";

import { useState, useSyncExternalStore } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useRouter } from "next/navigation";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Eye, EyeOff, KeyRound, Mail, Smartphone } from "lucide-react";
import Image from "next/image";
import { Alert, AlertDescription } from "./ui/alert";
import { toast } from "sonner";
import { getLoginRedirect } from "@/lib/login-redirect";

// Zod validation schema
const loginSchema = z.object({
  email: z.email("Please enter a valid email address"),
  password: z.string().min(2, "Password must be at least 2 characters"),
  // .regex(/[A-Z]/, "Password must contain at least one capital letter")
  // .regex(/[0-9]/, "Password must contain at least one number"),
});

type LoginFormData = z.infer<typeof loginSchema>;

function subscribeToLocation() {
  return () => undefined;
}

function readAuthError() {
  return new URLSearchParams(window.location.search).get("auth_error");
}

function authErrorMessage(reason: string | null) {
  if (reason === "session_risk_detected") {
    return "Your session was revoked because of a material browser, device or location change. Please sign in again.";
  }
  if (reason === "session_expired") {
    return "Your session expired or was revoked. Please sign in again.";
  }
  if (reason === "authentication_failed") {
    return "Your session could not be verified. Please sign in again.";
  }
  return null;
}

function base64ToBytes(value: string): ArrayBuffer {
  const normalized = value
    .replace(/-/g, "+")
    .replace(/_/g, "/")
    .padEnd(Math.ceil(value.length / 4) * 4, "=");
  const binary = window.atob(normalized);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0)).buffer;
}

function bytesToBase64(value: ArrayBuffer): string {
  const bytes = new Uint8Array(value);
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return window
    .btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

export function LoginForm() {
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [challenge, setChallenge] = useState<{
    id: string;
    emailHint: string;
    method: "email" | "totp" | "passkey";
    methods: string[];
    expired: boolean;
    passkeyOptions?: PublicKeyCredentialRequestOptions;
  } | null>(null);
  const [otp, setOtp] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [redirecting, setRedirecting] = useState(false);
  const [authErrorDismissed, setAuthErrorDismissed] = useState(false);
  const router = useRouter();

  const authError = useSyncExternalStore(
    subscribeToLocation,
    readAuthError,
    () => null,
  );
  const visibleError =
    error ?? (authErrorDismissed ? null : authErrorMessage(authError));

  const form = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const finishSignIn = () => {
    const searchParams = new URLSearchParams(window.location.search);
    setRedirecting(true);
    router.replace(getLoginRedirect(searchParams.get("redirect")));
  };

  const loggingIn = form.formState.isSubmitting || redirecting;
  const signingInWithCode = verifying || redirecting;

  const verifyPasskey = async (
    options: PublicKeyCredentialRequestOptions,
    challengeId: string,
  ) => {
    if (!window.PublicKeyCredential) {
      setError("Passkeys are not supported by this browser.");
      return;
    }
    setVerifying(true);
    try {
      const credential = (await navigator.credentials.get({
        publicKey: {
          ...options,
          challenge:
            typeof options.challenge === "string"
              ? base64ToBytes(options.challenge)
              : options.challenge,
          allowCredentials: options.allowCredentials?.map((item) => ({
            ...item,
            id: typeof item.id === "string" ? base64ToBytes(item.id) : item.id,
          })),
        },
      })) as PublicKeyCredential | null;
      if (!credential) return;
      const response = credential.response as AuthenticatorAssertionResponse;
      const result = await fetch("/api/auth/mfa/passkey/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          challenge_id: challengeId,
          credential: {
            id: credential.id,
            rawId: bytesToBase64(credential.rawId),
            type: credential.type,
            response: {
              clientDataJSON: bytesToBase64(response.clientDataJSON),
              authenticatorData: bytesToBase64(response.authenticatorData),
              signature: bytesToBase64(response.signature),
              userHandle: response.userHandle
                ? bytesToBase64(response.userHandle)
                : null,
            },
          },
        }),
      });
      const data = await result.json();
      if (!result.ok || !data.success) {
        setError(data?.error ?? "The passkey could not be verified.");
        return;
      }
      finishSignIn();
    } catch {
      setError("The passkey could not be verified.");
    } finally {
      setVerifying(false);
    }
  };

  const handleSubmit = async (data: LoginFormData) => {
    if (redirecting) return;

    try {
      setAuthErrorDismissed(true);
      setError(null);

      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });

      const result = await response.json();

      if (response.ok && result.mfa_required && result.challenge_id) {
        setChallenge({
          id: result.challenge_id,
          emailHint: result.email_hint ?? data.email,
          method: result.default_mfa_method ?? "email",
          methods: result.mfa_methods ?? ["email"],
          expired: Boolean(result.remembered_browser_expired),
          passkeyOptions: result.passkey_options,
        });
        if (result.default_mfa_method === "passkey" && result.passkey_options) {
          void verifyPasskey(result.passkey_options, result.challenge_id);
        }
        setOtp("");
        return;
      }

      if (result?.error?.reset_required) {
        toast.warning(
          result.error.detail ||
            "Password change required. Please check your email.",
        );

        setError(
          result.error.code ||
            "Password change required. Please check your email.",
        );

        return;
      }

      if (response.ok && result.success) {
        finishSignIn();
      } else {
        const errorMessage =
          typeof result.error === "string"
            ? result.error
            : result.error?.detail
              ? "Your account is inactive, or the email/password you entered is incorrect."
              : "Login failed. Please try again.";
        setError(errorMessage);
      }
    } catch {
      console.error("Network error during login.");
      setError("Network error. Please check your connection.");
    }
  };

  const verifyOtp = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (signingInWithCode || resending) return;

    if (!challenge || !/^\d{6}$/.test(otp)) {
      setError(
        challenge?.method === "totp"
          ? "Enter the six-digit code from your authenticator app."
          : "Enter the six-digit code sent to your email.",
      );
      return;
    }
    setVerifying(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/mfa/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challenge_id: challenge.id, code: otp }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        setError(
          typeof result.error === "string"
            ? result.error
            : "The sign-in code is invalid or expired.",
        );
        return;
      }
      finishSignIn();
    } catch {
      setError("Network error. Please check your connection.");
    } finally {
      setVerifying(false);
    }
  };

  return (
    <Card className="w-full max-w-md mx-auto border-0 shadow-none bg-transparent">
      <CardContent className="p-6 space-y-6">
        {/* Logo */}
        {/* <div className="text-left">
          <h1 className="text-2xl font-semibold text-foreground italic">Air</h1>
        </div> */}

        {/* Icon and Welcome Message */}
        <div className="text-center space-y-4">
          <div className="flex justify-center">
            <div className="relative">
              <Image
                src="/HolanSL_logo.png"
                width={150}
                height={150}
                alt="logo"
              />
            </div>
          </div>
          <h2 className="text-2xl font-semibold text-foreground">
            Welcome back!
          </h2>
          {visibleError && (
            <Alert variant="destructive">
              <AlertDescription>{visibleError}</AlertDescription>
            </Alert>
          )}
        </div>

        {challenge ? (
          <form
            onSubmit={verifyOtp}
            aria-busy={signingInWithCode}
            className="space-y-4"
          >
            <p className="text-center text-sm text-muted-foreground">
              {challenge.expired && (
                <span className="mb-2 block text-amber-700">
                  Your 48-hour remembered-browser window ended. Complete MFA to
                  open another 48-hour window.
                </span>
              )}
              {challenge.method === "totp"
                ? "Enter the six-digit code from your authenticator app."
                : `Enter the six-digit code sent to ${challenge.emailHint}.`}
            </p>
            {challenge.methods.length > 1 && (
              <div className="flex items-center justify-center gap-3">
                {challenge.methods.map((method) => (
                  <Button
                    key={method}
                    type="button"
                    variant={
                      challenge.method === method ? "default" : "outline"
                    }
                    size="icon"
                    className="size-16 flex-col gap-1 rounded-lg"
                    aria-label={`Use ${method === "email" ? "email verification" : method === "totp" ? "authenticator app" : "passkey"}`}
                    aria-pressed={challenge.method === method}
                    title={
                      method === "email"
                        ? "Email verification"
                        : method === "totp"
                          ? "Authenticator app"
                          : "Passkey"
                    }
                    disabled={signingInWithCode || resending}
                    onClick={async () => {
                      if (method === challenge.method) return;
                      const response = await fetch("/api/auth/mfa/select", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          challenge_id: challenge.id,
                          method,
                        }),
                      });
                      const result = await response.json();
                      if (response.ok) {
                        setChallenge({
                          ...challenge,
                          id: result.challenge_id,
                          method: method as "email" | "totp" | "passkey",
                          passkeyOptions: result.passkey_options,
                        });
                        setOtp("");
                        if (method === "passkey" && result.passkey_options) {
                          void verifyPasskey(
                            result.passkey_options,
                            result.challenge_id,
                          );
                        }
                      } else
                        setError(
                          result?.detail ??
                            "That sign-in method is unavailable.",
                        );
                    }}
                  >
                    {method === "email" ? (
                      <Mail className="size-5" />
                    ) : method === "totp" ? (
                      <Smartphone className="size-5" />
                    ) : (
                      <KeyRound className="size-5" />
                    )}
                    <span className="text-[10px] leading-none">
                      {method === "email"
                        ? "Email"
                        : method === "totp"
                          ? "App"
                          : "Passkey"}
                    </span>
                  </Button>
                ))}
              </div>
            )}
            <div className="space-y-2">
              <label htmlFor="login-otp" className="text-sm font-medium">
                Sign-in code
              </label>
              <Input
                id="login-otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                disabled={signingInWithCode}
                value={otp}
                onChange={(event) =>
                  setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))
                }
                className="text-center text-xl tracking-[0.4em]"
                autoFocus
              />
            </div>
            <Button
              type="submit"
              disabled={signingInWithCode || resending || otp.length !== 6}
              className="w-full bg-brand-navy text-brand-white hover:bg-brand-navy/90"
            >
              {signingInWithCode ? "Verifying..." : "Verify and sign in"}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={signingInWithCode || resending}
              onClick={async () => {
                setResending(true);
                setError(null);
                try {
                  const response = await fetch("/api/auth/mfa/resend", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ challenge_id: challenge.id }),
                  });
                  if (response.ok) {
                    toast.success("A new sign-in code has been sent.");
                    setOtp("");
                  } else {
                    setError("A new code cannot be sent yet. Please wait.");
                  }
                } catch {
                  setError("Network error. Please check your connection.");
                } finally {
                  setResending(false);
                }
              }}
            >
              {resending ? "Sending..." : "Send a new code"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="w-full"
              disabled={signingInWithCode || resending}
              onClick={() => {
                setChallenge(null);
                setOtp("");
                setError(null);
              }}
            >
              Use a different email
            </Button>
          </form>
        ) : (
          <Form {...form}>
            <form
              method="post"
              action="/api/auth/login"
              onSubmit={form.handleSubmit(handleSubmit)}
              aria-busy={loggingIn}
              className="space-y-4"
            >
              {/* Email Field */}
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-sm font-medium text-muted-foreground">
                      Email
                    </FormLabel>
                    <FormControl>
                      <Input
                        type="email"
                        className="w-full px-3 py-2 border border-border rounded-md focus:ring-2 focus:ring-accent focus:border-transparent"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Password Field */}
              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <div className="flex justify-between items-center">
                      <FormLabel className="text-sm font-medium text-muted-foreground">
                        Password
                      </FormLabel>
                      {/* <button
                      type="button"
                      className="text-sm text-accent hover:text-accent/80 transition-colors"
                    >
                      Forgot password?
                    </button> */}
                      <div className="flex justify-end">
                        <Link
                          href="/forgot-password"
                          className="text-sm font-medium text-[#0B4F8A] hover:underline"
                        >
                          Forgot password?
                        </Link>
                      </div>
                    </div>
                    <FormControl>
                      <div className="relative">
                        <Input
                          type={showPassword ? "text" : "password"}
                          className="w-full px-3 py-2 pr-10 border border-border rounded-md focus:ring-2 focus:ring-accent focus:border-transparent"
                          {...field}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                        >
                          {showPassword ? (
                            <EyeOff size={16} />
                          ) : (
                            <Eye size={16} />
                          )}
                        </button>
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Button
                type="submit"
                disabled={loggingIn}
                className="mt-6 w-full rounded-md bg-brand-navy px-4 py-2 font-medium text-brand-white hover:bg-brand-navy/90"
              >
                {loggingIn ? "Logging in..." : "Log in"}
              </Button>
            </form>
          </Form>
        )}
      </CardContent>
    </Card>
  );
}
