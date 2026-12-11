import { NextRequest, NextResponse } from "next/server";
import { setAuthCookies, setRememberedBrowserCookie } from "@/lib/auth-tokens";
import { signedClientContext } from "@/lib/auth-client-context";

const API_BASE_URL = process.env.DJANGO_API_URL || "http://localhost:8000/api";

export async function POST(request: NextRequest) {
  // Native submission before hydration must never fall back to a GET with credentials.
  // Authentication uses JSON; fail closed with no credential reflection otherwise.
  if (
    request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !==
    "application/json"
  ) {
    return NextResponse.json(
      {
        success: false,
        error: "Please enable JavaScript and reload the login page.",
      },
      { status: 415, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const { email, password, remember_browser } = await request.json();

    // Call Django login endpoint
    // console.log("Attempting login with email:", email);
    const res = await fetch(`${API_BASE_URL}/token/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": request.headers.get("user-agent") ?? "",
        ...signedClientContext(request.headers),
        ...(request.cookies.get("remembered_browser")?.value
          ? {
              "X-Holansl-Remembered-Browser":
                request.cookies.get("remembered_browser")!.value,
            }
          : {}),
      },
      body: JSON.stringify({ username: email, password, remember_browser }),
    });

    // console.log("Django login response status:", res.status);
    if (!res.ok) {
      const error = await res.json();
      return NextResponse.json(
        { success: false, error: error },
        { status: 400 },
      );
    }

    const data = await res.json();

    if (data?.reset_required) {
      return NextResponse.json(data, {
        status: res.status,
      });
    }

    if (!data.access || !data.refresh) {
      return NextResponse.json(data, {
        status: res.status,
      });
    }
    // Create response
    const response = NextResponse.json(
      { success: true, user: data.user },
      { status: 200 },
    );

    setAuthCookies(response, data);
    if (data.remembered_browser_token) {
      setRememberedBrowserCookie(response, data.remembered_browser_token);
    }

    return response;
  } catch (err: unknown) {
    const errorMessage =
      err instanceof Error ? err.message : "An unexpected error occurred";
    return NextResponse.json(
      { success: false, error: errorMessage },
      { status: 500 },
    );
  }
}
