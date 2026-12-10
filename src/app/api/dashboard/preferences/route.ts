import { NextResponse } from "next/server";

import { readServerFetchResult } from "@/lib/api/read-server-fetch-result";
import { serverFetch, ServerFetchError } from "@/lib/server-fetch";

export const dynamic = "force-dynamic";

async function proxy(request: Request, method: "GET" | "POST") {
  try {
    const response = await serverFetch("/notifications/preferences/", {
      method,
      ...(method === "POST"
        ? { body: JSON.stringify(await request.json()) }
        : {}),
      cache: "no-store",
    });
    const result = await readServerFetchResult<unknown>(response);

    return NextResponse.json(result.data, { status: result.status });
  } catch (error) {
    if (error instanceof ServerFetchError) {
      return NextResponse.json(
        error.responseBody ?? { detail: "Preferences could not be loaded." },
        { status: error.status },
      );
    }

    return NextResponse.json(
      { detail: "Preferences could not be loaded." },
      { status: 502 },
    );
  }
}

export async function GET(request: Request) {
  return proxy(request, "GET");
}

export async function POST(request: Request) {
  return proxy(request, "POST");
}
