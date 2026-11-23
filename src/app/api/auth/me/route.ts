import { NextRequest, NextResponse } from "next/server";
import { signedClientContext } from "@/lib/auth-client-context";

export async function GET(request: NextRequest) {
  const token = request.cookies.get("access_token")?.value;

  if (!token) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  // console.log(`${process.env.DJANGO_API_URL}/account/me/`);

  try {
    // Use Next.js built-in fetch caching with revalidate option
    const res = await fetch(`${process.env.DJANGO_API_URL}/account/me/`, {
      headers: {
        Authorization: `Bearer ${token}`,
        "X-Auth-Token": `Bearer ${token}`,
        ...signedClientContext(request.headers),
      },
      cache: "no-store",
    });

    if (!res.ok) {
      return NextResponse.json({ error: "Invalid token" }, { status: 401 });
    }

    const user = await res.json();

    return NextResponse.json(
      { user },
      {
        headers: { "Cache-Control": "private, no-store" },
      },
    );
  } catch (err: unknown) {
    const errorMessage =
      err instanceof Error ? err.message : "An unexpected error occurred";
    return NextResponse.json(
      { success: false, error: errorMessage },
      { status: 500 },
    );
  }
}
