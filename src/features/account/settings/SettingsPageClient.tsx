"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  KeyRound,
  Loader2,
  Info,
  Bell,
  UserRound,
  Laptop,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface MFASettings {
  email_enabled: boolean;
  totp_enabled: boolean;
  remember_browser_enabled: boolean;
  passkey_enabled: boolean;
  methods: string[];
  disable_expires_at: string | null;
}

interface PasskeyCredential {
  id: string;
  name: string;
  created_at: string;
  last_used_at: string | null;
  revoked_at: string | null;
}

interface LoginSession {
  id: string;
  user_agent: string;
  created_at: string;
  last_seen_at: string;
  expires_at: string;
  active: boolean;
  current: boolean;
}

function decode(value: string): ArrayBuffer {
  const normalized = value
    .replace(/-/g, "+")
    .replace(/_/g, "/")
    .padEnd(Math.ceil(value.length / 4) * 4, "=");
  const binary = window.atob(normalized);
  return Uint8Array.from(binary, (item) => item.charCodeAt(0)).buffer;
}

function encode(value: ArrayBuffer): string {
  let binary = "";
  new Uint8Array(value).forEach((item) => {
    binary += String.fromCharCode(item);
  });
  return window
    .btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

export default function SettingsPageClient() {
  const [settings, setSettings] = useState<MFASettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [totp, setTotp] = useState<{
    secret: string;
    otpauth_uri: string;
    qr_code_data_uri: string;
  } | null>(null);
  const [code, setCode] = useState("");
  const [passkeys, setPasskeys] = useState<PasskeyCredential[]>([]);
  const [sessions, setSessions] = useState<LoginSession[]>([]);
  const [revoking, setRevoking] = useState<string | null>(null);
  const [resettingPassword, setResettingPassword] = useState(false);
  const [accountEmail, setAccountEmail] = useState("");

  useEffect(() => {
    void Promise.all([
      fetch("/api/account/security/mfa", { cache: "no-store" }),
      fetch("/api/account/security/mfa/passkeys", { cache: "no-store" }),
      fetch("/api/account/sessions", { cache: "no-store" }),
      fetch("/api/auth/me", { cache: "no-store" }),
    ])
      .then(
        async ([
          settingsResponse,
          passkeysResponse,
          sessionsResponse,
          meResponse,
        ]) => {
          const settingsData = await settingsResponse.json();
          if (!settingsResponse.ok)
            throw new Error(
              settingsData.detail ?? "Settings could not be loaded.",
            );
          setSettings(settingsData);
          if (passkeysResponse.ok) {
            const data = await passkeysResponse.json();
            setPasskeys(Array.isArray(data) ? data : (data.results ?? []));
          }
          if (sessionsResponse.ok) {
            const data = await sessionsResponse.json();
            setSessions(
              (Array.isArray(data) ? data : (data.results ?? [])).slice(0, 3),
            );
          }
          if (meResponse.ok) {
            const data = await meResponse.json();
            setAccountEmail(data.user?.email ?? "");
          }
        },
      )
      .catch((cause) =>
        setError(
          cause instanceof Error
            ? cause.message
            : "Settings could not be loaded.",
        ),
      )
      .finally(() => setLoading(false));
  }, []);

  const update = async (
    field: "email_enabled" | "totp_enabled" | "remember_browser_enabled",
    value: boolean,
  ) => {
    if (!settings) return;
    if (
      !value &&
      !settings.totp_enabled &&
      field === "email_enabled" &&
      !settings.passkey_enabled
    ) {
      const confirmed = window.confirm(
        "Turning off your last MFA method temporarily reduces account protection. Email MFA will automatically turn on again after 48 hours and will be required at your next login. Continue?",
      );
      if (!confirmed) return;
    }
    if (
      !value &&
      !settings.email_enabled &&
      field === "totp_enabled" &&
      !settings.passkey_enabled
    ) {
      const confirmed = window.confirm(
        "Turning off your last MFA method temporarily reduces account protection. Email MFA will automatically turn on again after 48 hours and will be required at your next login. Continue?",
      );
      if (!confirmed) return;
    }
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/account/security/mfa", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [field]: value }),
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.detail ?? "Security settings could not be saved.");
      setSettings(data);
      setMessage("Security settings updated.");
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Security settings could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  };

  const beginTotp = async () => {
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/account/security/mfa/totp/setup", {
        method: "POST",
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.detail ?? "Authenticator setup unavailable.");
      setTotp(data);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Authenticator setup unavailable.",
      );
    } finally {
      setSaving(false);
    }
  };

  const verifyTotp = async () => {
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/account/security/mfa/totp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(
          data.code?.[0] ?? data.detail ?? "Authenticator code is invalid.",
        );
      setSettings(data);
      setTotp(null);
      setCode("");
      setMessage("Authenticator app enabled.");
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Authenticator verification failed.",
      );
    } finally {
      setSaving(false);
    }
  };

  const registerPasskey = async () => {
    if (!window.PublicKeyCredential) {
      setError("Passkeys are not supported by this browser.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const start = await fetch(
        "/api/account/security/mfa/passkey/register/options",
        { method: "POST" },
      );
      const started = await start.json();
      if (!start.ok)
        throw new Error(started.detail ?? "Passkey setup unavailable.");
      const options = started.options;
      const credential = (await navigator.credentials.create({
        publicKey: {
          ...options,
          challenge: decode(options.challenge),
          user: { ...options.user, id: decode(options.user.id) },
          excludeCredentials: options.excludeCredentials?.map(
            (item: { id: string }) => ({ ...item, id: decode(item.id) }),
          ),
        },
      })) as PublicKeyCredential | null;
      if (!credential) return;
      const response = credential.response as AuthenticatorAttestationResponse;
      const verify = await fetch(
        "/api/account/security/mfa/passkey/register/verify",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            challenge_id: started.challenge_id,
            name: "Browser passkey",
            credential: {
              id: credential.id,
              rawId: encode(credential.rawId),
              type: credential.type,
              response: {
                clientDataJSON: encode(response.clientDataJSON),
                attestationObject: encode(response.attestationObject),
              },
            },
          }),
        },
      );
      const data = await verify.json();
      if (!verify.ok)
        throw new Error(data.detail ?? "Passkey registration failed.");
      setSettings(data);
      await loadPasskeys();
      setMessage("Passkey added.");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Passkey registration failed.",
      );
    } finally {
      setSaving(false);
    }
  };

  const loadPasskeys = async () => {
    const response = await fetch("/api/account/security/mfa/passkeys", {
      cache: "no-store",
    });
    if (!response.ok) return;
    const data = await response.json();
    setPasskeys(Array.isArray(data) ? data : (data.results ?? []));
  };

  const revokeResource = async (kind: "passkeys" | "sessions", id: string) => {
    setRevoking(id);
    setError("");
    try {
      const response = await fetch(`/api/account/${kind}/${id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.detail ?? "The item could not be revoked.");
      }
      if (kind === "passkeys")
        setPasskeys((current) => current.filter((item) => item.id !== id));
      else setSessions((current) => current.filter((item) => item.id !== id));
      setMessage(kind === "passkeys" ? "Passkey revoked." : "Session revoked.");
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "The item could not be revoked.",
      );
    } finally {
      setRevoking(null);
    }
  };

  const requestPasswordReset = async () => {
    if (!accountEmail) {
      setError(
        "Your account email is not available. Open the recovery page to continue.",
      );
      return;
    }
    setResettingPassword(true);
    setError("");
    try {
      const response = await fetch("/api/auth/password-reset/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: accountEmail }),
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(
          data.detail ?? "The reset link could not be requested.",
        );
      setMessage(
        "If your account is eligible, a password reset link has been sent to your email.",
      );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "The reset link could not be requested.",
      );
    } finally {
      setResettingPassword(false);
    }
  };

  if (loading)
    return (
      <div className="p-8 text-sm text-muted-foreground">
        Loading security settings…
      </div>
    );
  if (!settings)
    return (
      <div className="p-8">
        <Alert variant="destructive">
          <AlertDescription>
            {error || "Settings could not be loaded."}
          </AlertDescription>
        </Alert>
      </div>
    );

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      <header>
        <div className="mb-2 flex items-center gap-2 text-sm font-medium text-primary">
          <ShieldCheck className="size-4" /> Account security
        </div>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          Settings
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Manage your personal sign-in protections. These settings affect only
          your account.
        </p>
      </header>
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {message && (
        <Alert>
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      )}
      <section className="rounded-lg border bg-card p-5 space-y-5">
        <div>
          <h2 className="font-semibold">Multi-factor authentication</h2>
        </div>
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="font-medium">Email verification</p>
            <p className="text-sm text-muted-foreground">
              Receive a one-time code by email. This is enabled by default.
            </p>
          </div>
          <Switch
            checked={settings.email_enabled}
            disabled={saving}
            onCheckedChange={(value) => void update("email_enabled", value)}
          />
        </div>
        <div className="space-y-3 rounded-md border p-4">
          <div>
            <p className="font-medium">Passkeys already added</p>
            <p className="text-sm text-muted-foreground">
              Revoke a passkey if you no longer control that browser or security
              key.
            </p>
          </div>
          {passkeys.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No passkeys added yet.
            </p>
          ) : (
            <div className="space-y-2">
              {passkeys.map((passkey) => (
                <div
                  key={passkey.id}
                  className="flex items-center justify-between gap-3 rounded-md bg-muted/50 p-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <KeyRound className="size-4 shrink-0 text-primary" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {passkey.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Added{" "}
                        {new Date(passkey.created_at).toLocaleDateString()}
                        {passkey.last_used_at
                          ? ` · Used ${new Date(passkey.last_used_at).toLocaleDateString()}`
                          : ""}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={revoking === String(passkey.id)}
                    onClick={() =>
                      void revokeResource("passkeys", String(passkey.id))
                    }
                  >
                    {revoking === String(passkey.id) ? (
                      <Loader2 className="mr-2 size-4 animate-spin" />
                    ) : (
                      <Trash2 className="mr-2 size-4" />
                    )}
                    Revoke
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <p className="font-medium">Remember this browser</p>
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Info
                      className="size-4 text-muted-foreground"
                      aria-label="Remembered browser information"
                    />
                  </TooltipTrigger>
                  <TooltipContent className="max-w-xs">
                    After successful MFA, this browser can skip MFA for 48
                    hours. The signed-in session still expires after 24 hours,
                    and MFA is required again when the window ends.
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
            <p className="text-sm text-muted-foreground">
              Allow this browser to be remembered for 48 hours.
            </p>
          </div>
          <Switch
            checked={settings.remember_browser_enabled}
            disabled={saving}
            onCheckedChange={(value) =>
              void update("remember_browser_enabled", value)
            }
          />
        </div>
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="font-medium">Authenticator app</p>
            <p className="text-sm text-muted-foreground">
              Use a rotating code from an authenticator app.
            </p>
          </div>
          <Switch
            checked={settings.totp_enabled}
            disabled={saving}
            onCheckedChange={(value) =>
              value ? void beginTotp() : void update("totp_enabled", false)
            }
          />
        </div>
        {totp && (
          <div className="rounded-md bg-muted p-4 space-y-3">
            <p className="text-sm">
              Scan this QR code with your authenticator app, then enter the
              six-digit code it generates.
            </p>
            <div className="flex justify-center rounded-md bg-white p-4">
              <img
                src={totp.qr_code_data_uri}
                alt="Authenticator app setup QR code"
                className="size-56"
              />
            </div>
            <p className="text-xs text-muted-foreground">
              If scanning is unavailable, enter this setup key manually:
            </p>
            <code className="block break-all text-xs">{totp.secret}</code>
            <Input
              value={code}
              onChange={(event) =>
                setCode(event.target.value.replace(/\D/g, "").slice(0, 6))
              }
              placeholder="6-digit code"
              inputMode="numeric"
            />
            <Button
              onClick={() => void verifyTotp()}
              disabled={saving || code.length !== 6}
            >
              {saving ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
              Verify authenticator
            </Button>
          </div>
        )}
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="font-medium">Passkey</p>
            <p className="text-sm text-muted-foreground">
              Use your browser, phone, or security key without an email code.
            </p>
          </div>
          <Button
            variant="outline"
            onClick={() => void registerPasskey()}
            disabled={saving}
          >
            <KeyRound className="mr-2 size-4" /> Add passkey
          </Button>
        </div>
        {settings.disable_expires_at && (
          <p className="text-sm text-amber-700">
            All MFA methods are temporarily off. Email MFA will automatically
            return at {new Date(settings.disable_expires_at).toLocaleString()}{" "}
            and will be required at your next login.
          </p>
        )}
      </section>
      <section className="space-y-4 rounded-lg border bg-card p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-semibold">Login activity</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              The three most recent browser sessions on your account.
            </p>
          </div>
          <Laptop className="size-5 text-primary" />
        </div>
        {sessions.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No recent sessions found.
          </p>
        ) : (
          <div className="space-y-2">
            {sessions.map((session) => (
              <div
                key={session.id}
                className="flex items-center justify-between gap-3 rounded-md border p-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    {session.user_agent || "Browser session"}
                    {session.current ? " · Current" : ""}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Logged in {new Date(session.created_at).toLocaleString()} ·
                    Last active{" "}
                    {new Date(session.last_seen_at).toLocaleString()}
                  </p>
                </div>
                {!session.current && session.active && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={revoking === session.id}
                    onClick={() => void revokeResource("sessions", session.id)}
                  >
                    {revoking === session.id ? (
                      <Loader2 className="mr-2 size-4 animate-spin" />
                    ) : null}
                    Revoke
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
        <Link
          href="/dashboard/account/security/sessions"
          className="inline-block text-sm font-medium text-primary hover:underline"
        >
          Manage all sessions and devices
        </Link>
      </section>
      <section className="space-y-4 rounded-lg border bg-card p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-semibold">Password and recovery</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Generate a secure password reset link without entering your
              current password.
            </p>
          </div>
          <KeyRound className="size-5 text-primary" />
        </div>
        <Button
          onClick={() => void requestPasswordReset()}
          disabled={resettingPassword}
        >
          {resettingPassword ? (
            <Loader2 className="mr-2 size-4 animate-spin" />
          ) : null}
          Email me a reset link
        </Button>
        <Link
          href="/forgot-password"
          className="ml-3 text-sm font-medium text-primary hover:underline"
        >
          Open recovery page
        </Link>
      </section>
      <section className="grid gap-4 md:grid-cols-2">
        <SettingsLinkCard
          icon={<UserRound className="size-5" />}
          title="Profile"
          description="Update the personal information you are allowed to change."
          href="/dashboard/account/profile"
        />
        <SettingsLinkCard
          icon={<Bell className="size-5" />}
          title="Notifications and delivery"
          description="Choose your personal dashboard, email and WhatsApp notification preferences."
          href="/dashboard/preferences"
        />
        <SettingsLinkCard
          icon={<Bell className="size-5" />}
          title="Notification inbox"
          description="Review and manage notifications sent to your account."
          href="/dashboard/notifications"
        />
      </section>
    </div>
  );
}

function SettingsLinkCard({
  icon,
  title,
  description,
  href,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="rounded-lg border bg-card p-5 transition-colors hover:bg-muted/50"
    >
      <div className="flex items-start gap-3">
        <span className="text-primary">{icon}</span>
        <div>
          <h2 className="font-semibold">{title}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        </div>
      </div>
    </Link>
  );
}
