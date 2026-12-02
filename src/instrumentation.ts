import * as Sentry from "@sentry/nextjs";

import { dataCollection, scrubEvent, scrubSpan } from "@/lib/telemetry";

export function register() {
  const dsn = process.env.SENTRY_DSN;
  if (dsn) {
    Sentry.init({
      dsn,
      environment: process.env.SENTRY_ENVIRONMENT ?? "production",
      tracesSampleRate: 0.2,
      tracePropagationTargets: [],
      dataCollection,
      beforeSend: scrubEvent,
      beforeSendSpan: scrubSpan,
    });
  }
}

export const onRequestError = Sentry.captureRequestError;
