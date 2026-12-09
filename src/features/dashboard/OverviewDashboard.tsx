"use client";

import {
  Bell,
  CheckCheck,
  ClipboardList,
  FileCheck2,
  PackageCheck,
  Plus,
  RefreshCw,
  Send,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  XAxis,
  YAxis,
} from "recharts";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { Skeleton } from "@/components/ui/skeleton";
import { hasPermission } from "@/lib/permissions";
import { useUser } from "@/components/UserProvider";
import {
  getDepartmentLabel,
  getPrimaryRole,
  getUserDisplayName,
} from "@/types/auth";
import type {
  AnalyticsRange,
  AnalyticsResponse,
} from "@/features/procurement/analytics-types";

type OverviewResponse = {
  analytics?: AnalyticsResponse;
  cards: {
    tasks?: number;
    notifications: number;
    approvals?: number;
  };
};

const ranges: Array<{ value: AnalyticsRange; label: string }> = [
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
  { value: "quarter", label: "Quarter" },
  { value: "year", label: "Year" },
];

const trendConfig = {
  delivered: { label: "Deliveries", color: "var(--chart-2)" },
  received: { label: "Items received", color: "var(--chart-1)" },
  quotations_issued: { label: "Quotes issued", color: "var(--chart-3)" },
  rejected: { label: "Items rejected", color: "var(--destructive)" },
} satisfies ChartConfig;

const comparisonConfig = {
  received: { label: "Items received", color: "var(--chart-1)" },
  delivered: { label: "Items delivered", color: "var(--chart-2)" },
} satisfies ChartConfig;

const demandConfig = {
  count: { label: "Requested items", color: "var(--chart-3)" },
} satisfies ChartConfig;

export function OverviewDashboard() {
  const user = useUser();
  const [range, setRange] = useState<AnalyticsRange>("month");
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/dashboard/overview?range=${range}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok)
          throw new Error("Overview data is temporarily unavailable.");
        return (await response.json()) as OverviewResponse;
      })
      .then(setData)
      .catch((requestError: unknown) => {
        if (!controller.signal.aborted) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Overview data is temporarily unavailable.",
          );
        }
      })
      .finally(() => !controller.signal.aborted && setLoading(false));
    return () => controller.abort();
  }, [range, retryKey]);

  const dateLabel = useMemo(
    () =>
      new Intl.DateTimeFormat("en-NG", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(new Date()),
    [],
  );
  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const departmentLabel = getDepartmentLabel(user.profile);
  const canViewProcurement = hasPermission(
    user,
    "procurement.itemtracker.view",
  );
  const canApprove = hasPermission(user, "procurement.invoicerequest.approve");
  const snapshot = data?.analytics?.procurement_snapshot;

  function changeRange(nextRange: AnalyticsRange) {
    setLoading(true);
    setError("");
    setData(null);
    setRange(nextRange);
  }

  function retry() {
    setLoading(true);
    setError("");
    setData(null);
    setRetryKey((value) => value + 1);
  }

  const actionCards = [
    {
      label: "Tasks",
      value: data?.cards.tasks ?? 0,
      detail: "Active assignments",
      href: "/dashboard/tasks",
      icon: ClipboardList,
      visible: !data || data.cards.tasks !== undefined,
    },
    {
      label: "Notifications",
      value: data?.cards.notifications ?? 0,
      detail: "Unread updates",
      href: "/dashboard/notifications",
      icon: Bell,
      visible: true,
    },
    {
      label: "Approvals",
      value: data?.cards.approvals ?? 0,
      detail: "Queued invoice requests",
      href: "/dashboard/ledger/ledgers/sales/queued-requests",
      icon: CheckCheck,
      visible: canApprove && (!data || data.cards.approvals !== undefined),
    },
    {
      label: "Deliveries",
      value: snapshot?.delivered_items ?? 0,
      detail: `In the selected ${range}`,
      href: "/dashboard/procurement/purchasing/waybills",
      icon: PackageCheck,
      visible: canViewProcurement && (!data || data.analytics !== undefined),
    },
    {
      label: "Open items",
      value: data?.analytics?.cards.active ?? 0,
      detail: `${snapshot?.aged_open_items ?? 0} older than 30 days`,
      href: "/dashboard/procurement/requesttracks/items?status=OPEN",
      icon: FileCheck2,
      visible: canViewProcurement && (!data || data.analytics !== undefined),
    },
  ].filter((card) => card.visible);

  const quickActions = [
    { label: "My tasks", href: "/dashboard/tasks", icon: ClipboardList },
    { label: "Notifications", href: "/dashboard/notifications", icon: Bell },
    {
      label: "New item request",
      href: "/dashboard/procurement/requesttracks/requests",
      icon: Plus,
      permission: "procurement.itemrequest.create",
    },
    {
      label: "Item trackers",
      href: "/dashboard/procurement/requesttracks/items",
      icon: PackageCheck,
      permission: "procurement.itemtracker.view",
    },
    {
      label: "Client quotations",
      href: "/dashboard/procurement/quotations",
      icon: FileCheck2,
      permission: "procurement.clientquotation.view",
    },
    {
      label: "Supplier quotes",
      href: "/dashboard/procurement/supplier-quotations",
      icon: Send,
      permission: "procurement.supplierquote.view",
    },
    {
      label: "Record cash entry",
      href: "/dashboard/ledger/cashbook/entry",
      icon: Plus,
      permission: "ledger.cashbookentry.create",
    },
    {
      label: "CRM clients",
      href: "/dashboard/crm/clients",
      icon: Users,
      permission: "crm.party.view",
    },
  ].filter(
    (action) => !action.permission || hasPermission(user, action.permission),
  );

  return (
    <main className="space-y-6 p-4 md:p-6 lg:p-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-primary">Overview</p>
          <h1 className="font-heading text-3xl font-bold">
            {greeting}, {getUserDisplayName(user).split(" ")[0]}
          </h1>
          <p className="mt-2 text-muted-foreground">
            Here is what needs your attention and how Procurement is moving.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Badge variant="secondary">{getPrimaryRole(user)}</Badge>
            {departmentLabel && (
              <Badge variant="outline">{departmentLabel}</Badge>
            )}
            <Badge variant="outline">{dateLabel}</Badge>
            {data?.analytics?.cache?.cached_at && (
              <Badge variant="outline">Operational data</Badge>
            )}
          </div>
        </div>
        {canViewProcurement && (
          <div
            className="flex flex-wrap gap-2"
            aria-label="Overview reporting period"
          >
            {ranges.map((option) => (
              <Button
                key={option.value}
                size="sm"
                variant={range === option.value ? "default" : "outline"}
                onClick={() => changeRange(option.value)}
              >
                {option.label}
              </Button>
            ))}
          </div>
        )}
      </header>

      <section
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5"
        aria-label="Action summary"
      >
        {actionCards.map((card) => (
          <Link
            key={card.label}
            href={card.href}
            className="group rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Card className="h-full gap-3 p-4 transition-colors group-hover:border-primary/50 group-hover:bg-accent/30">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-muted-foreground">
                  {card.label}
                </p>
                <card.icon className="size-5 text-primary" aria-hidden="true" />
              </div>
              <p className="font-heading text-3xl font-bold tabular-nums">
                {loading ? "—" : card.value.toLocaleString("en-NG")}
              </p>
              <p className="text-sm text-muted-foreground">{card.detail}</p>
            </Card>
          </Link>
        ))}
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Quick actions</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {quickActions.map((action) => (
            <Button key={action.label} asChild variant="outline" size="sm">
              <Link href={action.href}>
                <action.icon className="size-4" />
                {action.label}
              </Link>
            </Button>
          ))}
        </CardContent>
      </Card>

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-96 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : error || !data ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-wrap items-center justify-between gap-4 py-8">
            <p className="text-muted-foreground">{error}</p>
            <Button variant="outline" onClick={retry}>
              <RefreshCw className="size-4" />
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : data.analytics ? (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Procurement activity trend</CardTitle>
              <p className="text-sm text-muted-foreground">
                Items and quotation activity for the selected {range}
              </p>
            </CardHeader>
            <CardContent>
              <ChartContainer config={trendConfig} className="h-[360px] w-full">
                <LineChart
                  data={data.analytics.operational_trend}
                  accessibilityLayer
                  margin={{ left: 8, right: 12 }}
                >
                  <CartesianGrid vertical={false} />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    minTickGap={24}
                  />
                  <YAxis
                    allowDecimals={false}
                    tickLine={false}
                    axisLine={false}
                  />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <ChartLegend />
                  <Line
                    dataKey="delivered"
                    type="linear"
                    stroke="var(--color-delivered)"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                  <Line
                    dataKey="received"
                    type="linear"
                    stroke="var(--color-received)"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                  <Line
                    dataKey="quotations_issued"
                    type="linear"
                    stroke="var(--color-quotations_issued)"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                  <Line
                    dataKey="rejected"
                    type="linear"
                    stroke="var(--color-rejected)"
                    strokeWidth={2.5}
                    strokeDasharray="5 4"
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ChartContainer>
            </CardContent>
          </Card>

          <section className="space-y-4">
            <div>
              <h2 className="font-heading text-2xl font-bold">
                Procurement snapshot
              </h2>
              <p className="text-muted-foreground">
                Current demand, ageing and delivery movement.
              </p>
            </div>
            <div className="grid gap-3 md:grid-cols-3">
              <SnapshotCard
                label="New requests this week"
                value={snapshot?.new_requests_this_week ?? 0}
              />
              <SnapshotCard
                label="Open longer than 30 days"
                value={snapshot?.aged_open_items ?? 0}
              />
              <SnapshotCard
                label="Request-to-delivery ratio"
                value={`${snapshot?.delivery_ratio_percent ?? 0}%`}
                detail={`${snapshot?.delivered_items ?? 0} of ${snapshot?.received_items ?? 0} items`}
              />
            </div>
            <div className="grid gap-6 xl:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Requests versus deliveries</CardTitle>
                </CardHeader>
                <CardContent>
                  <ChartContainer
                    config={comparisonConfig}
                    className="h-72 w-full"
                  >
                    <BarChart
                      data={[
                        {
                          label: ranges.find((item) => item.value === range)
                            ?.label,
                          received: snapshot?.received_items ?? 0,
                          delivered: snapshot?.delivered_items ?? 0,
                        },
                      ]}
                      accessibilityLayer
                    >
                      <CartesianGrid vertical={false} />
                      <XAxis
                        dataKey="label"
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        tickLine={false}
                        axisLine={false}
                      />
                      <ChartTooltip content={<ChartTooltipContent />} />
                      <ChartLegend />
                      <Bar
                        dataKey="received"
                        fill="var(--color-received)"
                        radius={[5, 5, 0, 0]}
                      />
                      <Bar
                        dataKey="delivered"
                        fill="var(--color-delivered)"
                        radius={[5, 5, 0, 0]}
                      />
                    </BarChart>
                  </ChartContainer>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>Client demand</CardTitle>
                  <p className="text-sm text-muted-foreground">
                    Top clients by requested items
                  </p>
                </CardHeader>
                <CardContent>
                  <ChartContainer config={demandConfig} className="h-72 w-full">
                    <BarChart
                      data={data.analytics.received_by_client.slice(0, 6)}
                      layout="vertical"
                      accessibilityLayer
                      margin={{ left: 12 }}
                    >
                      <CartesianGrid horizontal={false} />
                      <XAxis type="number" allowDecimals={false} hide />
                      <YAxis
                        type="category"
                        dataKey="client_name"
                        width={120}
                        tickLine={false}
                        axisLine={false}
                      />
                      <ChartTooltip content={<ChartTooltipContent />} />
                      <Bar
                        dataKey="count"
                        fill="var(--color-count)"
                        radius={[0, 5, 5, 0]}
                      />
                    </BarChart>
                  </ChartContainer>
                </CardContent>
              </Card>
            </div>
          </section>
        </>
      ) : null}
    </main>
  );
}

function SnapshotCard({
  label,
  value,
  detail,
}: {
  label: string;
  value: number | string;
  detail?: string;
}) {
  return (
    <Card className="gap-2 p-4 sm:p-5">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="font-heading text-3xl font-bold tabular-nums">
        {typeof value === "number" ? value.toLocaleString("en-NG") : value}
      </p>
      {detail && <p className="text-sm text-muted-foreground">{detail}</p>}
    </Card>
  );
}
