import { NextResponse } from "next/server";
import { serverFetch, ServerFetchError } from "@/lib/server-fetch";
import { readServerFetchResult } from "@/lib/api/read-server-fetch-result";

export async function POST(request: Request) {
  try {
    const result = await readServerFetchResult<unknown>(
      await serverFetch("/account/mfa/passkey/register/verify/", {
        method: "POST",
        body: JSON.stringify(await request.json()),
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
      }),
    );
    return NextResponse.json(result.data, { status: result.status });
  } catch (error) {
    return NextResponse.json(
      error instanceof ServerFetchError
        ? error.responseBody
        : { detail: "Passkey setup unavailable." },
      { status: error instanceof ServerFetchError ? error.status : 502 },
    );
  }
}
