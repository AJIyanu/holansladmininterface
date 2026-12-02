import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { getCurrentUser } from "@/lib/auth-server";
import { ServerFetchError, serverFetch } from "@/lib/server-fetch";

import { getApplicationMetrics, type ApplicationMetrics } from "./metrics";

type Table = { table: string; total_bytes: number; index_bytes: number };
type Snapshot = { collected_at: string; size_bytes: number; tables: Table[] };
type Query = {
  id: string;
  calls: number;
  total_ms: number;
  average_ms: number;
};
type Health = {
  status:
    | "available"
    | "stale"
    | "unconfigured"
    | "awaiting_collection"
    | "unavailable";
  history: Snapshot[];
  database:
    | (Snapshot & {
        connections: number;
        connection_limit: number;
        waiting_locks: number;
        queries_since: string | null;
        queries: { by_total: Query[]; by_average: Query[] } | null;
      })
    | null;
};

function bytes(value: number) {
  if (Math.abs(value) < 1024) return `${value} B`;
  const power = Math.min(
    4,
    Math.floor(Math.log(Math.abs(value)) / Math.log(1024)),
  );
  return `${(value / 1024 ** power).toFixed(1)} ${["B", "KiB", "MiB", "GiB", "TiB"][power]}`;
}

function date(value: string) {
  return new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Lagos",
  }).format(new Date(value));
}

function TableView({
  columns,
  rows,
}: {
  columns: string[];
  rows: ReactNode[][];
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column} scope="col" className="p-2">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([key, ...values]) => (
            <tr key={String(key)} className="border-t">
              <th scope="row" className="p-2 font-medium">
                {key}
              </th>
              {values.map((value, index) => (
                <td key={columns[index + 1]} className="p-2 tabular-nums">
                  {value}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Application({
  title,
  metrics,
}: {
  title: string;
  metrics: ApplicationMetrics | null;
}) {
  return (
    <section className="space-y-3 rounded-lg border bg-card p-4">
      <h3 className="font-semibold">{title}</h3>
      {metrics ? (
        <>
          <dl className="grid grid-cols-3 gap-3 text-sm">
            <div>
              <dt>Sampled traces</dt>
              <dd>{metrics.traces ?? "Unavailable"}</dd>
            </div>
            <div>
              <dt>Error events</dt>
              <dd>{metrics.errors ?? "Unavailable"}</dd>
            </div>
            <div>
              <dt>p95 latency</dt>
              <dd>
                {metrics.p95 === null ? "—" : `${Math.round(metrics.p95)} ms`}
              </dd>
            </div>
          </dl>
          {metrics.routes.length > 0 && (
            <TableView
              columns={["Slowest routes", "Samples", "p95"]}
              rows={metrics.routes.map((route) => [
                route.name,
                route.count,
                `${Math.round(route.p95)} ms`,
              ])}
            />
          )}
          <a
            className="text-sm underline underline-offset-4"
            href={metrics.explore}
          >
            Explore traces in Sentry
          </a>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">
          Sentry metrics are awaiting configuration.
        </p>
      )}
    </section>
  );
}

export default async function SystemHealthPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!user.can_view_system_health) {
    redirect("/dashboard/unauthorized");
  }

  let health: Health;
  try {
    health = await serverFetch<Health>("/account/system-health/");
  } catch (error) {
    if (error instanceof ServerFetchError) {
      if (error.status === 401) redirect("/login");
      if (error.status === 403) redirect("/dashboard/unauthorized");
    }
    throw error;
  }

  const [browser, next, django] = await Promise.all([
    getApplicationMetrics(process.env.SYSTEM_HEALTH_SENTRY_BROWSER_PROJECT),
    getApplicationMetrics(process.env.SYSTEM_HEALTH_SENTRY_NEXT_PROJECT),
    getApplicationMetrics(process.env.SYSTEM_HEALTH_SENTRY_DJANGO_PROJECT),
  ]);
  const database = health.database;
  const oldest = health.history[0];
  const oldestTables = new Map(
    oldest?.tables.map((table) => [table.table, table.total_bytes]),
  );
  const stale = health.status === "stale";
  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">System Health</h1>
        <p className="text-sm text-muted-foreground">
          Application performance over the past 24 hours and PostgreSQL growth.
        </p>
      </header>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Frontend</h2>
        <div className="grid gap-4 xl:grid-cols-2">
          <Application title="Browser" metrics={browser} />
          <Application title="Next.js server" metrics={next} />
        </div>
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Backend</h2>
        <Application title="Django" metrics={django} />
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Database</h2>
        {!database ? (
          <p className="text-sm text-muted-foreground">
            {health.status === "unavailable"
              ? "The monitoring store is temporarily unavailable."
              : health.status === "awaiting_collection"
                ? "Waiting for the first PostgreSQL snapshot."
                : "PostgreSQL monitoring is awaiting configuration."}
          </p>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              Collected {date(database.collected_at)} WAT
              {stale ? " · Snapshot is stale" : ""}
            </p>
            <dl className="grid gap-4 rounded-lg border bg-card p-4 text-sm sm:grid-cols-4">
              <div>
                <dt>Database size</dt>
                <dd>{bytes(database.size_bytes)}</dd>
              </div>
              <div>
                <dt>
                  Change since{" "}
                  {oldest ? date(oldest.collected_at) : "first snapshot"}
                </dt>
                <dd>
                  {oldest && oldest.collected_at !== database.collected_at
                    ? bytes(database.size_bytes - oldest.size_bytes)
                    : "—"}
                </dd>
              </div>
              <div>
                <dt>Open connections</dt>
                <dd>
                  {database.connections} / {database.connection_limit}
                </dd>
              </div>
              <div>
                <dt>Waiting relation locks</dt>
                <dd>{database.waiting_locks}</dd>
              </div>
            </dl>
            <TableView
              columns={[
                "Largest tables",
                "Total",
                "Indexes",
                "Change since baseline",
              ]}
              rows={database.tables.map((table) => {
                const baseline = oldestTables.get(table.table);
                return [
                  table.table,
                  bytes(table.total_bytes),
                  bytes(table.index_bytes),
                  baseline === undefined ||
                  oldest?.collected_at === database.collected_at
                    ? "—"
                    : bytes(table.total_bytes - baseline),
                ];
              })}
            />
            <details>
              <summary className="cursor-pointer text-sm font-medium">
                Daily storage history
              </summary>
              <TableView
                columns={["Snapshot (WAT)", "Size"]}
                rows={health.history.map((snapshot) => [
                  date(snapshot.collected_at),
                  bytes(snapshot.size_bytes),
                ])}
              />
            </details>
            {database.queries && database.queries_since ? (
              <>
                <p className="text-sm text-muted-foreground">
                  Query activity since {date(database.queries_since)} WAT. Query
                  IDs can be looked up in PostgreSQL.
                </p>
                {database.queries.by_total.length === 0 && (
                  <p className="text-sm text-muted-foreground">
                    No query activity in this interval.
                  </p>
                )}
                {database.queries.by_total.length > 0 &&
                  (
                    [
                      ["Highest total time", database.queries.by_total],
                      ["Highest average time", database.queries.by_average],
                    ] as const
                  ).map(([title, rows]) => (
                    <TableView
                      key={title}
                      columns={[title, "Calls", "Total ms", "Average ms"]}
                      rows={rows.map((query) => [
                        query.id,
                        query.calls,
                        query.total_ms,
                        query.average_ms,
                      ])}
                    />
                  ))}
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                Query rankings require two consecutive snapshots with
                pg_stat_statements access.
              </p>
            )}
          </>
        )}
      </section>
    </div>
  );
}
