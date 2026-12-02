import type { Event, init } from "@sentry/nextjs";

type Options = Parameters<typeof init>[0];

export const dataCollection = {
  userInfo: false,
  cookies: false,
  httpHeaders: false,
  httpBodies: [],
  urlQueryParams: false,
} satisfies NonNullable<Options["dataCollection"]>;

export const scrubSpan: NonNullable<Options["beforeSendSpan"]> = (span) => {
  const attributes = span.attributes;
  const operation = attributes["sentry.op"];
  const source = attributes["sentry.segment.name.source"];
  const route =
    source === "route" && span.is_segment
      ? span.name.split(/[?#]/, 1)[0]
      : typeof operation === "string"
        ? operation
        : "Request";
  const safeAttributes = Object.fromEntries(
    Object.entries(attributes).filter(
      ([key, value]) =>
        (["http.response.status_code", "http.status_code"].includes(key) &&
          typeof value === "number") ||
        (["sentry.op", "sentry.origin", "sentry.segment.name.source"].includes(
          key,
        ) &&
          typeof value === "string"),
    ),
  );
  return {
    ...span,
    name: route,
    attributes: {
      ...safeAttributes,
      ...(span.is_segment ? { "sentry.segment.name": route } : {}),
    },
    links: undefined,
  };
};

export function scrubEvent<T extends Event>(event: T): T {
  delete event.request;
  delete event.user;
  delete event.extra;
  delete event.breadcrumbs;
  delete event.message;
  delete event.logentry;
  delete event.tags;
  delete event.fingerprint;
  const trace = event.contexts?.trace;
  if (trace) {
    delete trace.data;
  }
  event.contexts = trace ? { trace } : {};
  if (event.transaction_info?.source === "url") {
    event.transaction = "Unmatched route";
  }
  for (const exception of event.exception?.values ?? []) {
    delete exception.value;
    for (const frame of exception.stacktrace?.frames ?? []) {
      delete frame.vars;
      delete frame.pre_context;
      delete frame.context_line;
      delete frame.post_context;
      if (frame.filename) {
        frame.filename = frame.filename.split(/[?#]/, 1)[0];
      }
    }
  }
  return event;
}
