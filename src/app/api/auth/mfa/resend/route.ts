import { NextRequest, NextResponse } from "next/server";
import { signedClientContext } from "@/lib/auth-client-context";

export async function POST(request: NextRequest) {
  const apiUrl = process.env.DJANGO_API_URL;
  if (!apiUrl) {
    return NextResponse.json(
      { error: "Service unavailable." },
      { status: 503 },
    );
  }
  try {
    const backend = await fetch(new URL("/account/mfa/resend/", apiUrl), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...signedClientContext(request.headers),
      },
      body: JSON.stringify(await request.json()),
      cache: "no-store",
    });
    const data = await backend.json();
    return NextResponse.json(
      backend.ok ? { success: true } : { error: data?.detail },
      { status: backend.status },
    );
  } catch {
    return NextResponse.json(
      { error: "Service unavailable." },
      { status: 503 },
    );
  }
}
