import { NextRequest, NextResponse } from "next/server";

import { serverFetch } from "@/lib/server-fetch";

export const dynamic = "force-dynamic";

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
    const overview = await serverFetch(
      `/account/dashboard-overview/?range=${range}`,
      {
        method: "GET",
        cache: "no-store",
      },
    );

    return NextResponse.json(overview, {
      headers: { "Cache-Control": "private, no-store, max-age=0" },
    });
  } catch {
    return NextResponse.json(
      { detail: "Overview data could not be loaded." },
      { status: 502 },
    );
  }
}
