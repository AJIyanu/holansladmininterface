import { NextResponse } from "next/server";

import { readServerFetchResult } from "@/lib/api/read-server-fetch-result";
import { serverFetch, ServerFetchError } from "@/lib/server-fetch";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const response = await serverFetch("/notifications/archive-all-read/", {
      method: "POST",
      body: JSON.stringify({}),
      cache: "no-store",
    });
    const result = await readServerFetchResult<unknown>(response);

    if (!result.ok) {
      return NextResponse.json(result.data, { status: result.status });
    }

    return NextResponse.json(result.data ?? { success: true });
  } catch (error) {
    if (error instanceof ServerFetchError) {
      return NextResponse.json(
        error.responseBody ?? { detail: "The request failed." },
        {
          status: error.status,
        },
      );
    }

    return NextResponse.json(
      { detail: "The request failed." },
      { status: 502 },
    );
  }
}
