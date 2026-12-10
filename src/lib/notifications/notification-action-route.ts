import { NextResponse } from "next/server";

import { readServerFetchResult } from "@/lib/api/read-server-fetch-result";
import { serverFetch, ServerFetchError } from "@/lib/server-fetch";

const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
};

function getErrorDetail(value: unknown, fallback: string): string {
  if (
    typeof value === "object" &&
    value !== null &&
    "detail" in value &&
    typeof value.detail === "string"
  ) {
    return value.detail;
  }

  return fallback;
}

export async function postNotificationAction(
  notificationId: string,
  action: string,
  fallback: string,
) {
  try {
    const upstreamResponse = await serverFetch(
      `/notifications/${encodeURIComponent(notificationId)}/${action}/`,
      {
        method: "POST",
        body: JSON.stringify({}),
        cache: "no-store",
      },
    );
    const result = await readServerFetchResult<unknown>(upstreamResponse);

    if (!result.ok) {
      return NextResponse.json(
        { detail: getErrorDetail(result.data, fallback) },
        { status: result.status, headers: NO_STORE_HEADERS },
      );
    }

    return NextResponse.json(result.data ?? { success: true }, {
      headers: NO_STORE_HEADERS,
    });
  } catch (error) {
    if (error instanceof ServerFetchError) {
      return NextResponse.json(
        {
          detail: getErrorDetail(error.responseBody, fallback),
        },
        {
          status: error.status,
          headers: NO_STORE_HEADERS,
        },
      );
    }

    return NextResponse.json(
      { detail: fallback },
      { status: 502, headers: NO_STORE_HEADERS },
    );
  }
}
