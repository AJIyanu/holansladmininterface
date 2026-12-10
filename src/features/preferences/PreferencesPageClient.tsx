"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Loader2, RotateCcw, Settings2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";

interface NotificationPreference {
  id?: string;
  category: string;
  notification_type: string;
  dashboard_enabled: boolean;
  email_enabled: boolean;
  whatsapp_enabled: boolean;
  quiet_hours_start: string | null;
  quiet_hours_end: string | null;
  timezone_name: string;
  created_at?: string;
  updated_at?: string;
}

const defaultPreference = (): NotificationPreference => ({
  category: "",
  notification_type: "",
  dashboard_enabled: true,
  email_enabled: true,
  whatsapp_enabled: false,
  quiet_hours_start: null,
  quiet_hours_end: null,
  timezone_name: "UTC",
});

function preferenceScope(preference: NotificationPreference) {
  if (!preference.category && !preference.notification_type)
    return "All notifications";
  if (preference.category && !preference.notification_type) {
    return `${preference.category} notifications`;
  }
  return preference.notification_type;
}

function normalizeTime(value: string | null) {
  return value?.slice(0, 5) ?? "";
}

export default function PreferencesPageClient() {
  const [saved, setSaved] = useState<NotificationPreference[]>([]);
  const [draft, setDraft] = useState<NotificationPreference[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/dashboard/preferences", {
        cache: "no-store",
      });
      const body = await response.json();
      if (!response.ok)
        throw new Error(body.detail ?? "Preferences could not be loaded.");
      const values = Array.isArray(body) ? body : (body.results ?? []);
      const preferences = values as NotificationPreference[];
      const global = preferences.find(
        (item) => !item.category && !item.notification_type,
      );
      const categoryOverrides = preferences.filter(
        (item) => item.category || item.notification_type,
      );
      const next = [global ?? defaultPreference(), ...categoryOverrides];
      setSaved(next);
      setDraft(next);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Preferences could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const hasChanges = useMemo(
    () => JSON.stringify(saved) !== JSON.stringify(draft),
    [draft, saved],
  );

  function updatePreference(
    index: number,
    changes: Partial<NotificationPreference>,
  ) {
    setDraft((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...changes } : item,
      ),
    );
    setNotice("");
  }

  async function save() {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      for (const preference of draft) {
        const payload = {
          category: preference.category,
          notification_type: preference.notification_type,
          dashboard_enabled: preference.dashboard_enabled,
          email_enabled: preference.email_enabled,
          whatsapp_enabled: preference.whatsapp_enabled,
          quiet_hours_start: preference.quiet_hours_start || null,
          quiet_hours_end: preference.quiet_hours_end || null,
          timezone_name: preference.timezone_name || "UTC",
        };
        const response = await fetch(
          preference.id
            ? `/api/dashboard/preferences/${encodeURIComponent(preference.id)}`
            : "/api/dashboard/preferences",
          {
            method: preference.id ? "PATCH" : "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          },
        );
        const body = await response.json();
        if (!response.ok)
          throw new Error(body.detail ?? "Preferences could not be saved.");
      }
      await load();
      setNotice("Preferences saved.");
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Preferences could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  }

  function reset() {
    setDraft(saved);
    setNotice("");
    setError("");
  }

  if (loading) {
    return (
      <main className="mx-auto w-full max-w-5xl p-4 md:p-8">
        <div className="space-y-3">
          <div className="h-8 w-52 animate-pulse rounded bg-muted" />
          <div className="h-4 w-96 max-w-full animate-pulse rounded bg-muted" />
          <div className="mt-8 h-72 animate-pulse rounded-xl bg-muted" />
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 p-4 md:p-8">
      <header>
        <p className="text-sm text-muted-foreground">Account</p>
        <h1 className="text-2xl font-semibold tracking-tight">Preferences</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Choose how HolanSL sends your non-mandatory notifications. Security
          and administrator-required messages may still be delivered.
        </p>
      </header>

      {error ? (
        <p
          role="alert"
          className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      ) : null}
      {notice ? (
        <p
          role="status"
          className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-700"
        >
          {notice}
        </p>
      ) : null}

      <section className="rounded-xl border bg-card shadow-sm">
        <div className="border-b p-5">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-full bg-primary/10">
              <Settings2 className="size-5 text-primary" />
            </div>
            <div>
              <h2 className="font-semibold">Delivery channels</h2>
              <p className="text-sm text-muted-foreground">
                Set your default delivery choices for all notifications.
              </p>
            </div>
          </div>
        </div>
        <div className="divide-y">
          {draft.map((preference, index) => (
            <div
              key={preference.id ?? "all-notifications"}
              className="space-y-5 p-5"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="font-medium">{preferenceScope(preference)}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {index === 0
                      ? "These defaults apply when no more specific preference exists."
                      : "This is a saved category or notification-type override."}
                  </p>
                </div>
                {index === 0 ? (
                  <Badge variant="secondary">Default</Badge>
                ) : (
                  <Badge variant="outline">Override</Badge>
                )}
              </div>
              <div className="grid gap-4 md:grid-cols-3">
                <PreferenceSwitch
                  id={`dashboard-${index}`}
                  label="Dashboard"
                  description="Show in your notification inbox"
                  checked={preference.dashboard_enabled}
                  disabled={saving}
                  onCheckedChange={(checked) =>
                    updatePreference(index, { dashboard_enabled: checked })
                  }
                />
                <PreferenceSwitch
                  id={`email-${index}`}
                  label="Email"
                  description="Send to your work email"
                  checked={preference.email_enabled}
                  disabled={saving}
                  onCheckedChange={(checked) =>
                    updatePreference(index, { email_enabled: checked })
                  }
                />
                <PreferenceSwitch
                  id={`whatsapp-${index}`}
                  label="WhatsApp"
                  description="Available when configured"
                  checked={preference.whatsapp_enabled}
                  disabled={saving}
                  onCheckedChange={(checked) =>
                    updatePreference(index, { whatsapp_enabled: checked })
                  }
                />
              </div>
              {index === 0 ? (
                <div className="grid gap-4 border-t pt-4 md:grid-cols-3">
                  <div>
                    <label
                      htmlFor="quiet-start"
                      className="text-sm font-medium"
                    >
                      Quiet hours start
                    </label>
                    <Input
                      id="quiet-start"
                      type="time"
                      value={normalizeTime(preference.quiet_hours_start)}
                      onChange={(event) =>
                        updatePreference(index, {
                          quiet_hours_start: event.target.value || null,
                        })
                      }
                      disabled={saving}
                      className="mt-2"
                    />
                  </div>
                  <div>
                    <label htmlFor="quiet-end" className="text-sm font-medium">
                      Quiet hours end
                    </label>
                    <Input
                      id="quiet-end"
                      type="time"
                      value={normalizeTime(preference.quiet_hours_end)}
                      onChange={(event) =>
                        updatePreference(index, {
                          quiet_hours_end: event.target.value || null,
                        })
                      }
                      disabled={saving}
                      className="mt-2"
                    />
                  </div>
                  <div>
                    <label htmlFor="timezone" className="text-sm font-medium">
                      Timezone
                    </label>
                    <Input
                      id="timezone"
                      value={preference.timezone_name}
                      onChange={(event) =>
                        updatePreference(index, {
                          timezone_name: event.target.value,
                        })
                      }
                      disabled={saving}
                      className="mt-2"
                      placeholder="Africa/Lagos"
                    />
                    <p className="mt-1 text-xs text-muted-foreground">
                      Use an IANA timezone, such as Africa/Lagos.
                    </p>
                  </div>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </section>

      {draft.length === 1 ? (
        <div className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
          Category-specific preferences will appear here when they are
          configured for your account.
        </div>
      ) : null}
      <div className="flex flex-wrap justify-end gap-2">
        <Button
          variant="outline"
          onClick={reset}
          disabled={!hasChanges || saving}
        >
          <RotateCcw className="mr-2 size-4" />
          Reset
        </Button>
        <Button onClick={() => void save()} disabled={!hasChanges || saving}>
          {saving ? (
            <Loader2 className="mr-2 size-4 animate-spin" />
          ) : (
            <Check className="mr-2 size-4" />
          )}
          Save preferences
        </Button>
      </div>
    </main>
  );
}

function PreferenceSwitch({
  id,
  label,
  description,
  checked,
  disabled,
  onCheckedChange,
}: {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  disabled: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
      <div className="min-w-0">
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      <Switch
        id={id}
        checked={checked}
        disabled={disabled}
        aria-label={`${label} notifications`}
        onCheckedChange={onCheckedChange}
      />
    </div>
  );
}
