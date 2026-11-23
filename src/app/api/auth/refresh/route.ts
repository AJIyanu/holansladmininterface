import { NextRequest, NextResponse } from "next/server";
import { refreshAccessToken, setAuthCookies } from "@/lib/auth-tokens";

export async function POST(request: NextRequest) {
  try {
    const refreshToken = request.cookies.get("refresh_token")?.value;

    if (!refreshToken) {
      return NextResponse.json({ error: "No refresh token" }, { status: 401 });
    }

    const data = await refreshAccessToken(refreshToken, request.headers);
    if (!data) {
      return NextResponse.json({ error: "Refresh failed" }, { status: 401 });
    }

    const response = NextResponse.json(
      { success: true, access: data.access },
      { status: 200 },
    );

    setAuthCookies(response, data);

    return response;
  } catch {
    return NextResponse.json({ status: 500 });
  }
}
