import * as Sentry from "@sentry/nextjs";

import { dataCollection, scrubEvent, scrubSpan } from "@/lib/telemetry";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT ?? "production",
    tracesSampleRate: 0.2,
    dataCollection,
    beforeSend: scrubEvent,
    beforeSendSpan: scrubSpan,
  });
}

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
