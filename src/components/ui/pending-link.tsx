"use client";

import Link, { useLinkStatus } from "next/link";
import { Loader2 } from "lucide-react";
import type { ComponentProps } from "react";

function LinkPendingIndicator() {
  const { pending } = useLinkStatus();

  if (!pending) return null;

  return (
    <span
      data-link-pending
      role="status"
      className="ms-1 inline-flex shrink-0 align-middle"
    >
      <Loader2 aria-hidden="true" className="size-4 motion-safe:animate-spin" />
      <span className="sr-only">Loading page…</span>
    </span>
  );
}

export function PendingLink({
  children,
  onClick,
  ...props
}: ComponentProps<typeof Link>) {
  return (
    <Link
      {...props}
      onClick={(event) => {
        if (
          event.currentTarget.getAttribute("aria-disabled") === "true" ||
          event.currentTarget.querySelector("[data-link-pending]")
        ) {
          event.preventDefault();
          return;
        }

        onClick?.(event);
      }}
    >
      {children}
      <LinkPendingIndicator />
    </Link>
  );
}
