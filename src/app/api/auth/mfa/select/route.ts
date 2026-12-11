import { NextRequest, NextResponse } from "next/server";
import { signedClientContext } from "@/lib/auth-client-context";

export async function POST(request: NextRequest) {
  const apiUrl = process.env.DJANGO_API_URL;
  if (!apiUrl)
    return NextResponse.json(
      { error: "Service unavailable." },
      { status: 503 },
    );
  try {
    const backend = await fetch(new URL("/account/mfa/select/", apiUrl), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": request.headers.get("user-agent") ?? "",
        ...signedClientContext(request.headers),
      },
      body: JSON.stringify(await request.json()),
      cache: "no-store",
    });
    const data = await backend.json();
    return NextResponse.json(data, { status: backend.status });
  } catch {
    return NextResponse.json(
      { error: "Authentication service is unavailable." },
      { status: 503 },
    );
  }
}
