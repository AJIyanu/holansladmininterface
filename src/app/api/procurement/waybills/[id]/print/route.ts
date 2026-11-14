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
      .regex(/^HOL-WYB-\d{6}-\d+$/)
      .safeParse(id).success
  )
    return new NextResponse("Not found", { status: 404 });
  const result = await authenticatedRouteFetch(
    `/procurement/waybills/${id}/print/`,
    { method: "GET", cache: "no-store" },
  );
  if (result.errorResponse) return result.errorResponse;
  if (!result.response)
    return new NextResponse("Waybill unavailable", { status: 503 });
  const headers = new Headers({
    "Cache-Control": "private, no-store",
    "Content-Disposition": `inline; filename="${id}.pdf"`,
    "X-Content-Type-Options": "nosniff",
  });
  const contentType = result.response.headers.get("content-type");
  if (contentType) headers.set("content-type", contentType);
  const response = new NextResponse(result.response.body, {
    status: result.response.status,
    headers,
  });
  if (result.accessToken) setAccessTokenCookie(response, result.accessToken);
  return response;
}
