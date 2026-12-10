import { NextResponse } from "next/server";

import { readServerFetchResult } from "@/lib/api/read-server-fetch-result";
import { serverFetch, ServerFetchError } from "@/lib/server-fetch";

export const dynamic = "force-dynamic";

interface PreferenceRouteProps {
  params: Promise<{ preferenceId: string }>;
}

export async function PATCH(
  request: Request,
  { params }: PreferenceRouteProps,
) {
  const { preferenceId } = await params;

  try {
    const response = await serverFetch(
      `/notifications/preferences/${encodeURIComponent(preferenceId)}/`,
      {
        method: "PATCH",
        body: JSON.stringify(await request.json()),
        cache: "no-store",
      },
    );
    const result = await readServerFetchResult<unknown>(response);

    return NextResponse.json(result.data, { status: result.status });
  } catch (error) {
    if (error instanceof ServerFetchError) {
      return NextResponse.json(
        error.responseBody ?? { detail: "Preference could not be saved." },
        { status: error.status },
      );
    }

    return NextResponse.json(
      { detail: "Preference could not be saved." },
      { status: 502 },
    );
  }
}
