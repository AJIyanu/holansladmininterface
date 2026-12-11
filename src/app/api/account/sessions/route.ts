import { NextResponse } from "next/server";
import { readServerFetchResult } from "@/lib/api/read-server-fetch-result";
import { serverFetch, ServerFetchError } from "@/lib/server-fetch";

export async function GET() {
  try {
    const result = await readServerFetchResult<unknown>(
      await serverFetch("/account/sessions/?page_size=3", {
        cache: "no-store",
      }),
    );
    return NextResponse.json(result.data, { status: result.status });
  } catch (error) {
    return NextResponse.json(
      error instanceof ServerFetchError
        ? error.responseBody
        : { detail: "Login activity unavailable." },
      { status: error instanceof ServerFetchError ? error.status : 502 },
    );
  }
}
