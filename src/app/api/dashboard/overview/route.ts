import { NextRequest, NextResponse } from "next/server";

import { serverFetch } from "@/lib/server-fetch";

export const dynamic = "force-dynamic";

type CountResponse = { count?: number; unread_count?: number };

async function safeCount(
  path: string,
  key: "count" | "unread_count" = "count",
) {
  try {
    const response = await serverFetch<CountResponse>(path, {
      method: "GET",
      cache: "no-store",
    });
    return Number(response?.[key] ?? 0);
  } catch {
    return 0;
  }
}

export async function GET(request: NextRequest) {
  const range = request.nextUrl.searchParams.get("range") ?? "month";
  const allowedRanges = new Set(["week", "month", "quarter", "year"]);
  if (!allowedRanges.has(range)) {
    return NextResponse.json(
      { detail: "Invalid reporting period." },
      { status: 400 },
    );
  }

  try {
    const [analytics, taskCounts, unreadNotifications, approvals] =
      await Promise.all([
        serverFetch(`/procurement/analytics/summary/?range=${range}`, {
          method: "GET",
          cache: "no-store",
        }),
        Promise.all([
          safeCount("/tasks/?scope=my&status=TO_DO&page_size=1"),
          safeCount("/tasks/?scope=my&status=IN_PROGRESS&page_size=1"),
          safeCount("/tasks/?scope=my&status=BLOCKED&page_size=1"),
        ]),
        safeCount("/notifications/unread-count/"),
        safeCount("/procurement/invoice-requests/?status=QUEUED&page_size=1"),
      ]);

    return NextResponse.json(
      {
        analytics,
        cards: {
          tasks: taskCounts.reduce((total, count) => total + count, 0),
          notifications: unreadNotifications,
          approvals,
        },
      },
      { headers: { "Cache-Control": "private, no-store, max-age=0" } },
    );
  } catch {
    return NextResponse.json(
      { detail: "Overview data could not be loaded." },
      { status: 502 },
    );
  }
}
