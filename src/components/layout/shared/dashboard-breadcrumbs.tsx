"use client";

import { PendingLink } from "@/components/ui/pending-link";
import { usePathname } from "next/navigation";
import { ChevronRight, Home } from "lucide-react";

const readableSegments: Record<string, string> = {
  account: "Account",
  notifications: "Notifications",
  preferences: "Preferences",
  profile: "Profile",
  settings: "Settings",
};

function formatSegment(segment: string): string {
  return (readableSegments[segment] ?? segment)
    .replace(/-/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function DashboardBreadcrumbs() {
  const pathname = usePathname();

  const segments = pathname
    .split("/")
    .filter(Boolean)
    .filter((segment) => segment !== "dashboard");

  return (
    <nav
      aria-label="Breadcrumb"
      className="flex min-w-0 items-center gap-1 text-sm text-muted-foreground"
    >
      <PendingLink
        href="/dashboard"
        className="flex shrink-0 items-center gap-1 transition-colors hover:text-foreground"
      >
        <Home className="size-4" />
        <span className="hidden sm:inline">Dashboard</span>
      </PendingLink>

      {segments.map((segment, index) => {
        const href = `/dashboard/${segments.slice(0, index + 1).join("/")}`;

        const isLast = index === segments.length - 1;

        return (
          <div key={href} className="flex min-w-0 items-center gap-1">
            <ChevronRight className="size-4 shrink-0" />

            {isLast ? (
              <span className="truncate font-medium text-foreground">
                {formatSegment(segment)}
              </span>
            ) : (
              <PendingLink
                href={href}
                className="truncate transition-colors hover:text-foreground"
              >
                {formatSegment(segment)}
              </PendingLink>
            )}
          </div>
        );
      })}
    </nav>
  );
}
