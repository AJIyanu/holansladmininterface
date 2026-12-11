import { NextRequest, NextResponse } from "next/server";

import { setAuthCookies, setRememberedBrowserCookie } from "@/lib/auth-tokens";
import { signedClientContext } from "@/lib/auth-client-context";

export async function POST(request: NextRequest) {
  if (
    request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !==
    "application/json"
  ) {
    return NextResponse.json({ error: "Invalid request." }, { status: 415 });
  }

  const apiUrl = process.env.DJANGO_API_URL;
  if (!apiUrl) {
    return NextResponse.json(
      { error: "Authentication service is unavailable." },
      { status: 503 },
    );
  }

  try {
    const payload = await request.json();
    const backend = await fetch(new URL("/account/mfa/verify/", apiUrl), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": request.headers.get("user-agent") ?? "",
        ...signedClientContext(request.headers),
      },
      body: JSON.stringify(payload),
      cache: "no-store",
    });
    const data = await backend.json();
    if (!backend.ok || !data.access || !data.refresh) {
      return NextResponse.json(
        { error: data?.detail ?? "The sign-in code is invalid or expired." },
        { status: backend.status },
      );
    }

    const response = NextResponse.json({ success: true });
    setAuthCookies(response, data);
    if (data.remembered_browser_token) {
      setRememberedBrowserCookie(response, data.remembered_browser_token);
    }
    return response;
  } catch {
    return NextResponse.json(
      { error: "Authentication service is unavailable." },
      { status: 503 },
    );
  }
}
