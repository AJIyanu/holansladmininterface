import { NextResponse } from "next/server";
import { serverFetch, ServerFetchError } from "@/lib/server-fetch";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ passkeyId: string }> },
) {
  try {
    const { passkeyId } = await context.params;
    await serverFetch(`/account/mfa/passkeys/${passkeyId}/`, {
      method: "DELETE",
      cache: "no-store",
    });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return NextResponse.json(
      error instanceof ServerFetchError
        ? error.responseBody
        : { detail: "Passkey could not be revoked." },
      { status: error instanceof ServerFetchError ? error.status : 502 },
    );
  }
}
