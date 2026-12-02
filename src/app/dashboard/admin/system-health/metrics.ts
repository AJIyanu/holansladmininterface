import "server-only";

export type ApplicationMetrics = {
  traces: number | null;
  errors: number | null;
  p95: number | null;
  routes: { name: string; count: number; p95: number }[];
  explore: string;
};

const fields = ["count()", "p95(span.duration)"];

export async function getApplicationMetrics(
  project: string | undefined,
): Promise<ApplicationMetrics | null> {
  const org = process.env.SENTRY_ORG;
  const token = process.env.SYSTEM_HEALTH_SENTRY_TOKEN;
  if (!org || !token || !project || !/^[a-z0-9-]+$/.test(org)) return null;
  const region = process.env.SENTRY_REGION ?? "us";
  const base =
    region === "de" ? "https://de.sentry.io" : "https://us.sentry.io";
  const projectId = project;
  const explore = `https://${org}.sentry.io/explore/traces/?${new URLSearchParams(
    {
      project,
      statsPeriod: "24h",
    },
  )}`;

  async function query(dataset: "spans" | "errors", group = false) {
    const url = new URL(`/api/0/organizations/${org}/events/`, base);
    url.searchParams.set("dataset", dataset);
    url.searchParams.set("project", projectId);
    url.searchParams.set("statsPeriod", "24h");
    url.searchParams.set(
      "environment",
      process.env.SENTRY_ENVIRONMENT ?? "production",
    );
    url.searchParams.append("field", fields[0]);
    if (dataset === "spans") {
      url.searchParams.set("query", "is_transaction:true");
      url.searchParams.append("field", fields[1]);
    }
    if (group) {
      url.searchParams.append("field", "transaction");
      url.searchParams.set("sort", `-${fields[1]}`);
      url.searchParams.set("per_page", "5");
    }
    try {
      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(4000),
      });
      if (!response.ok) return null;
      const result: { data?: Record<string, unknown>[] } =
        await response.json();
      return Array.isArray(result.data) ? result.data : null;
    } catch {
      return null;
    }
  }

  const [spans, errors, routes] = await Promise.all([
    query("spans"),
    query("errors"),
    query("spans", true),
  ]);
  const count = number(spans?.[0]?.[fields[0]]);
  return {
    traces: spans === null ? null : (count ?? 0),
    errors: errors === null ? null : (number(errors[0]?.[fields[0]]) ?? 0),
    p95: count ? number(spans?.[0]?.[fields[1]]) : null,
    routes: (routes ?? []).flatMap((row) => {
      const count = number(row[fields[0]]);
      const p95 = number(row[fields[1]]);
      return typeof row.transaction === "string" && count && p95 !== null
        ? [{ name: row.transaction, count, p95 }]
        : [];
    }),
    explore,
  };
}

function number(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}
