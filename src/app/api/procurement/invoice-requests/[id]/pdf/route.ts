import { NextResponse } from "next/server";
import { z } from "zod";
import { authenticatedRouteFetch } from "@/lib/authenticated-route-fetch";
import { setAccessTokenCookie } from "@/lib/auth-tokens";
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success)
    return new NextResponse("Not found", { status: 404 });
  try {
    const result = await authenticatedRouteFetch(
      `/procurement/invoice-requests/${id}/pdf/`,
      { method: "GET", cache: "no-store" },
    );
    if (result.errorResponse) return result.errorResponse;
    if (!result.response)
      return new NextResponse("Invoice unavailable", { status: 503 });
    const response = new NextResponse(result.response.body, {
      status: result.response.status,
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Type":
          result.response.headers.get("content-type") || "application/pdf",
        "Content-Disposition":
          result.response.headers.get("content-disposition") || "inline",
      },
    });
    if (result.accessToken) setAccessTokenCookie(response, result.accessToken);
    return response;
  } catch {
    return new NextResponse("Unable to load invoice", { status: 503 });
  }
}
