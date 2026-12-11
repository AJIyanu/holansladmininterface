import { NextResponse } from "next/server";
import { serverFetch, ServerFetchError } from "@/lib/server-fetch";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ sessionId: string }> },
) {
  try {
    const { sessionId } = await context.params;
    await serverFetch(`/account/sessions/${sessionId}/`, {
      method: "DELETE",
      cache: "no-store",
    });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return NextResponse.json(
      error instanceof ServerFetchError
        ? error.responseBody
        : { detail: "Session could not be revoked." },
      { status: error instanceof ServerFetchError ? error.status : 502 },
    );
  }
}
