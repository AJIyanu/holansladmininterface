import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authenticatedRouteFetch } from "@/lib/authenticated-route-fetch";
import { setAccessTokenCookie } from "@/lib/auth-tokens";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (
    !z
      .string()
      .regex(/^HOL-QTN-\d{6}-\d+$/)
      .safeParse(id).success
  )
    return new NextResponse("Not found", { status: 404 });
  const result = await authenticatedRouteFetch(
    `/procurement/client-quotations/${id}/download/`,
    { method: "GET", cache: "no-store" },
  );
  if (result.errorResponse) return result.errorResponse;
  if (!result.response)
    return new NextResponse("Quotation unavailable", { status: 503 });
  const headers = new Headers({
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  });
  for (const name of ["content-type", "content-disposition"]) {
    const value = result.response.headers.get(name);
    if (value) headers.set(name, value);
  }
  const response = new NextResponse(result.response.body, {
    status: result.response.status,
    headers,
  });
  if (result.accessToken) setAccessTokenCookie(response, result.accessToken);
  return response;
}
