"use client";

import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";

const publicPaths = new Set([
  "/",
  "/login",
  "/forgot-password",
  "/resetpassword",
]);
const dashboardSections = new Set([
  "account",
  "admin",
  "crm",
  "ledger",
  "procurement",
  "tasks",
  "unauthorized",
]);

function getReportedRoute(pathname: string) {
  if (publicPaths.has(pathname)) return pathname;

  const [, area, section] = pathname.split("/");
  if (area === "dashboard") {
    return dashboardSections.has(section)
      ? `/dashboard/${section}`
      : "/dashboard";
  }
  if (area === "statements" && (section === "ledger" || section === "staff")) {
    return `/statements/${section}`;
  }

  return "/other";
}

function getReportedLocation(value: string) {
  const url = new URL(value, window.location.origin);
  const route = getReportedRoute(url.pathname);

  return {
    route,
    url: new URL(route, window.location.origin).href,
  };
}

export function AdminTelemetry() {
  return (
    <>
      <Analytics
        beforeSend={(event) => ({
          ...event,
          url: getReportedLocation(event.url).url,
        })}
      />
      <SpeedInsights
        beforeSend={(event) => ({
          ...event,
          url: getReportedLocation(event.url).url,
        })}
      />
    </>
  );
}
