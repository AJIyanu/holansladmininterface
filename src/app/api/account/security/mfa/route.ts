import { NextResponse } from "next/server";
import { readServerFetchResult } from "@/lib/api/read-server-fetch-result";
import { serverFetch, ServerFetchError } from "@/lib/server-fetch";

export const dynamic = "force-dynamic";

async function proxy(request: Request, method: "GET" | "PATCH") {
  try {
    const response = await serverFetch("/account/mfa/settings/", {
      method,
      ...(method === "PATCH"
        ? { body: JSON.stringify(await request.json()) }
        : {}),
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
    });
    const result = await readServerFetchResult<unknown>(response);
    return NextResponse.json(result.data, { status: result.status });
  } catch (error) {
    if (error instanceof ServerFetchError) {
      return NextResponse.json(
        error.responseBody ?? { detail: "MFA settings unavailable." },
        { status: error.status },
      );
    }
    return NextResponse.json(
      { detail: "MFA settings unavailable." },
      { status: 502 },
    );
  }
}

export function GET(request: Request) {
  return proxy(request, "GET");
}
export function PATCH(request: Request) {
  return proxy(request, "PATCH");
}
