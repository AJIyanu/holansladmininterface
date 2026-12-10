"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Archive,
  Bell,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Inbox,
  RefreshCw,
  RotateCcw,
  Search,
  X,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { getNotificationDestination } from "@/lib/notifications/notification-utils";
import type {
  DashboardNotification,
  DashboardNotificationsResponse,
} from "@/types/notifications";

type Tab = "all" | "unread" | "read" | "archived";

const tabLabels: Record<Tab, string> = {
  all: "All",
  unread: "Unread",
  read: "Read",
  archived: "Archived",
};

function relativeTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const minutes = Math.round((date.getTime() - Date.now()) / 60000);
  if (Math.abs(minutes) < 1) return "just now";
  if (Math.abs(minutes) < 60)
    return new Intl.RelativeTimeFormat("en", { numeric: "auto" }).format(
      minutes,
      "minute",
    );
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24)
    return new Intl.RelativeTimeFormat("en", { numeric: "auto" }).format(
      hours,
      "hour",
    );
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function severityClass(severity: string) {
  const value = severity.toLowerCase();
  if (value === "critical" || value === "error") return "text-destructive";
  if (value === "warning") return "text-amber-600";
  if (value === "success") return "text-emerald-600";
  return "text-muted-foreground";
}

function Icon({ notification }: { notification: DashboardNotification }) {
  return notification.severity.toLowerCase() === "error" ||
    notification.severity.toLowerCase() === "critical" ? (
    <CircleAlert className={`size-5 ${severityClass(notification.severity)}`} />
  ) : (
    <Bell className={`size-5 ${severityClass(notification.severity)}`} />
  );
}

export default function NotificationInboxPage() {
  const [tab, setTab] = useState<Tab>("all");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [severity, setSeverity] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<DashboardNotificationsResponse | null>(null);
  const [selected, setSelected] = useState<DashboardNotification | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [notice, setNotice] = useState("");

  const query = useMemo(() => {
    const params = new URLSearchParams({
      page: String(page),
      page_size: "20",
      ordering: "-created_at",
    });
    if (search.trim()) params.set("search", search.trim());
    if (category) params.set("category", category);
    if (severity) params.set("severity", severity);
    if (tab === "unread") params.set("read", "false");
    if (tab === "read") params.set("read", "true");
    if (tab === "archived") params.set("archived", "true");
    else params.set("archived", "false");
    return params.toString();
  }, [category, page, search, severity, tab]);

  const load = useCallback(
    async (showRefresh = false) => {
      setLoading(true);
      if (showRefresh) setRefreshing(true);
      setError("");
      try {
        const response = await fetch(`/api/dashboard/notifications?${query}`, {
          cache: "no-store",
        });
        const body = await response.json();
        if (!response.ok)
          throw new Error(body.detail ?? "Notifications could not be loaded.");
        setData(body);
      } catch (cause) {
        setError(
          cause instanceof Error
            ? cause.message
            : "Notifications could not be loaded.",
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [query],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [load]);

  const notifications = data?.results ?? [];
  const unreadCount = data?.unread_count ?? 0;

  async function action(id: string, actionName: string, message: string) {
    setPending(`${id}:${actionName}`);
    setNotice("");
    try {
      const response = await fetch(
        `/api/dashboard/notifications/${encodeURIComponent(id)}/${actionName}`,
        { method: "POST" },
      );
      const body = await response.json().catch(() => ({}));
      if (!response.ok)
        throw new Error(
          body.detail ?? "The notification could not be updated.",
        );
      setNotice(message);
      if (selected?.id === id && ["archive", "dismiss"].includes(actionName))
        setSelected(null);
      await load(true);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "The notification could not be updated.",
      );
    } finally {
      setPending(null);
    }
  }

  async function markAllRead() {
    setPending("all:read-all");
    try {
      const response = await fetch("/api/dashboard/notifications/read-all", {
        method: "POST",
      });
      if (!response.ok)
        throw new Error("Notifications could not be marked as read.");
      setNotice("All notifications marked as read.");
      await load(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The request failed.");
    } finally {
      setPending(null);
    }
  }

  async function archiveAllRead() {
    setPending("all:archive-all");
    try {
      const response = await fetch(
        "/api/dashboard/notifications/archive-all-read",
        { method: "POST" },
      );
      if (!response.ok)
        throw new Error("Read notifications could not be archived.");
      setNotice("Read notifications archived.");
      await load(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The request failed.");
    } finally {
      setPending(null);
    }
  }

  function openNotification(notification: DashboardNotification) {
    setSelected(notification);
    if (!notification.is_read)
      void action(notification.id, "read", "Notification marked as read.");
  }

  return (
    <main className="mx-auto w-full max-w-6xl space-y-6 p-4 md:p-8">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
        <div>
          <p className="text-sm text-muted-foreground">Inbox</p>
          <h1 className="text-2xl font-semibold tracking-tight">
            Notifications
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Stay up to date with activity that needs your attention.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void load(true)}
            disabled={refreshing}
          >
            <RefreshCw
              className={`mr-2 size-4 ${refreshing ? "animate-spin" : ""}`}
            />
            Refresh
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void markAllRead()}
            disabled={pending !== null || unreadCount === 0}
          >
            <CheckCheck className="mr-2 size-4" />
            Mark all read
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void archiveAllRead()}
            disabled={pending !== null}
          >
            <Archive className="mr-2 size-4" />
            Archive read
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-sm md:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Search notifications"
            className="pl-9"
          />
        </div>
        <Select
          value={category || "all"}
          onValueChange={(value) => {
            setCategory(value === "all" ? "" : value);
            setPage(1);
          }}
        >
          <SelectTrigger aria-label="Filter by category" className="md:w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            <SelectItem value="task">Tasks</SelectItem>
            <SelectItem value="system">System</SelectItem>
            <SelectItem value="security">Security</SelectItem>
          </SelectContent>
        </Select>
        <Select
          value={severity || "all"}
          onValueChange={(value) => {
            setSeverity(value === "all" ? "" : value);
            setPage(1);
          }}
        >
          <SelectTrigger aria-label="Filter by severity" className="md:w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All severity</SelectItem>
            <SelectItem value="info">Info</SelectItem>
            <SelectItem value="success">Success</SelectItem>
            <SelectItem value="warning">Warning</SelectItem>
            <SelectItem value="error">Error</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="flex items-center gap-1 border-b">
        {(Object.keys(tabLabels) as Tab[]).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              setTab(key);
              setPage(1);
            }}
            className={`border-b-2 px-4 py-3 text-sm font-medium ${tab === key ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
          >
            {tabLabels[key]}
            {key === "unread" && unreadCount > 0 ? (
              <span className="ml-2 rounded-full bg-primary/10 px-2 py-0.5 text-xs">
                {unreadCount}
              </span>
            ) : null}
          </button>
        ))}
      </div>

      {notice ? (
        <p className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
          {notice}
        </p>
      ) : null}
      {error ? (
        <div className="flex items-center justify-between rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          <span>{error}</span>
          <Button variant="ghost" size="sm" onClick={() => setError("")}>
            <X className="size-4" />
          </Button>
        </div>
      ) : null}

      <section className="overflow-hidden rounded-xl border bg-card shadow-sm">
        {loading ? (
          <div className="space-y-4 p-5">
            {[1, 2, 3].map((item) => (
              <div key={item} className="flex gap-3">
                <Skeleton className="size-10 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-1/3" />
                  <Skeleton className="h-4 w-4/5" />
                </div>
              </div>
            ))}
          </div>
        ) : notifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <Inbox className="mb-3 size-10 text-muted-foreground" />
            <h2 className="font-semibold">No notifications found</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Try changing your filters or check back later.
            </p>
          </div>
        ) : (
          <div>
            {notifications.map((notification) => (
              <article
                key={notification.id}
                className={`group flex gap-4 border-b p-5 last:border-b-0 ${!notification.is_read ? "bg-primary/[0.03]" : ""}`}
              >
                <button
                  type="button"
                  onClick={() => openNotification(notification)}
                  className="flex min-w-0 flex-1 gap-4 text-left"
                >
                  <div className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full border bg-background">
                    <Icon notification={notification} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2
                        className={`truncate text-sm ${notification.is_read ? "font-medium" : "font-semibold"}`}
                      >
                        {notification.title}
                      </h2>
                      {!notification.is_read ? (
                        <Badge variant="secondary">Unread</Badge>
                      ) : null}
                      <Badge variant="outline">{notification.category}</Badge>
                    </div>
                    <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                      {notification.message}
                    </p>
                    <p className="mt-2 text-xs text-muted-foreground">
                      {relativeTime(notification.created_at)}
                      {notification.actor?.username
                        ? ` · ${notification.actor.username}`
                        : ""}
                    </p>
                  </div>
                </button>
                <div className="flex shrink-0 items-start gap-1 opacity-100 md:opacity-0 md:group-hover:opacity-100">
                  <Button
                    variant="ghost"
                    size="icon"
                    title={notification.is_read ? "Mark unread" : "Mark read"}
                    onClick={() =>
                      void action(
                        notification.id,
                        notification.is_read ? "unread" : "read",
                        notification.is_read
                          ? "Notification marked as unread."
                          : "Notification marked as read.",
                      )
                    }
                    disabled={pending !== null}
                  >
                    <Check className="size-4" />
                  </Button>
                  {notification.is_archived ? (
                    <Button
                      variant="ghost"
                      size="icon"
                      title="Restore"
                      onClick={() =>
                        void action(
                          notification.id,
                          "restore",
                          "Notification restored.",
                        )
                      }
                      disabled={pending !== null}
                    >
                      <RotateCcw className="size-4" />
                    </Button>
                  ) : (
                    <Button
                      variant="ghost"
                      size="icon"
                      title="Archive"
                      onClick={() =>
                        void action(
                          notification.id,
                          "archive",
                          "Notification archived.",
                        )
                      }
                      disabled={pending !== null}
                    >
                      <Archive className="size-4" />
                    </Button>
                  )}
                  {!notification.is_archived ? (
                    <Button
                      variant="ghost"
                      size="icon"
                      title="Dismiss"
                      onClick={() =>
                        void action(
                          notification.id,
                          "dismiss",
                          "Notification dismissed.",
                        )
                      }
                      disabled={pending !== null}
                    >
                      <X className="size-4" />
                    </Button>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>
          {data?.count ?? 0} notification{data?.count === 1 ? "" : "s"}
        </span>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage((value) => Math.max(1, value - 1))}
            disabled={page === 1 || loading}
          >
            <ChevronLeft className="mr-1 size-4" />
            Previous
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage((value) => value + 1)}
            disabled={!data?.next || loading}
          >
            Next
            <ChevronRight className="ml-1 size-4" />
          </Button>
        </div>
      </div>

      <Dialog
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{selected?.title}</DialogTitle>
            <DialogDescription>
              {selected
                ? `${selected.category} · ${relativeTime(selected.created_at)}`
                : ""}
            </DialogDescription>
          </DialogHeader>
          {selected ? (
            <div className="space-y-5">
              <p className="whitespace-pre-wrap text-sm leading-6">
                {selected.message}
              </p>
              <div className="flex flex-wrap gap-2">
                <Badge variant="outline">{selected.severity}</Badge>
                <Badge variant="outline">{selected.notification_type}</Badge>
                {selected.actor?.username ? (
                  <Badge variant="outline">
                    From {selected.actor.username}
                  </Badge>
                ) : null}
              </div>
              <div className="flex flex-wrap gap-2">
                <Link href={getNotificationDestination(selected)}>
                  <Button onClick={() => setSelected(null)}>
                    {selected.action_label || "Open related item"}
                  </Button>
                </Link>
                {!selected.is_archived ? (
                  <Button
                    variant="outline"
                    onClick={() =>
                      void action(
                        selected.id,
                        "archive",
                        "Notification archived.",
                      )
                    }
                    disabled={pending !== null}
                  >
                    <Archive className="mr-2 size-4" />
                    Archive
                  </Button>
                ) : null}
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </main>
  );
}
