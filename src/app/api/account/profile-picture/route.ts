import { NextRequest, NextResponse } from "next/server";

import {
  authenticatedRouteFetch,
  createAuthenticatedResponse,
} from "@/lib/authenticated-route-fetch";
import { setAccessTokenCookie } from "@/lib/auth-tokens";

export async function GET() {
  const result = await authenticatedRouteFetch("/account/me/profile-picture/", {
    method: "GET",
    headers: { Accept: "image/webp" },
  });
  if (result.errorResponse) return result.errorResponse;
  if (!result.response)
    return NextResponse.json(
      { detail: "Authentication required." },
      { status: 401 },
    );
  if (!result.response.ok)
    return NextResponse.json(
      { detail: "Profile picture unavailable." },
      { status: result.response.status },
    );
  const response = new NextResponse(result.response.body, {
    status: result.response.status,
    headers: {
      "Content-Type":
        result.response.headers.get("content-type") ?? "image/webp",
      "Cache-Control": "private, max-age=300",
    },
  });
  if (result.accessToken) setAccessTokenCookie(response, result.accessToken);
  return response;
}

export async function POST(request: NextRequest) {
  const incoming = await request.formData();
  const formData = new FormData();
  const file = incoming.get("file");
  if (file instanceof File) formData.append("file", file, file.name);
  return forwardMultipart(formData);
}

export async function DELETE() {
  return forwardMultipart(undefined, "DELETE");
}

async function forwardMultipart(body?: FormData, method = "POST") {
  const result = await authenticatedRouteFetch("/account/me/profile-picture/", {
    method,
    body,
  });
  if (result.errorResponse) return result.errorResponse;
  if (!result.response)
    return NextResponse.json(
      { detail: "Authentication required." },
      { status: 401 },
    );
  const contentType = result.response.headers.get("content-type") ?? "";
  const data = contentType.includes("application/json")
    ? await result.response.json()
    : { detail: await result.response.text() };
  return createAuthenticatedResponse(
    data,
    result.response.status,
    result.accessToken,
  );
}
