import "server-only";

import { getTraceData } from "@sentry/nextjs";

export function applyDjangoTraceContext(
  headers: Headers,
  destination: URL,
  djangoUrl: string,
) {
  if (
    !process.env.SENTRY_DSN ||
    destination.origin !== new URL(djangoUrl).origin
  )
    return;
  const trace = getTraceData();
  if (trace["sentry-trace"]) headers.set("sentry-trace", trace["sentry-trace"]);
  if (trace.baggage) headers.set("baggage", trace.baggage);
}
