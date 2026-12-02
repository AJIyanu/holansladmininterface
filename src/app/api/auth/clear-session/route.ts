import { type NextRequest, NextResponse } from "next/server";

import { clearAuthCookies } from "@/lib/auth-tokens";

const allowedReasons = new Set([
  "session_risk_detected",
  "session_expired",
  "authentication_failed",
]);

export function GET(request: NextRequest) {
  const requestedReason = request.nextUrl.searchParams.get("reason") ?? "";
  const reason = allowedReasons.has(requestedReason)
    ? requestedReason
    : "authentication_failed";
  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("auth_error", reason);

  const response = NextResponse.redirect(loginUrl);
  clearAuthCookies(response);
  response.headers.set("Cache-Control", "no-store");
  return response;
}
