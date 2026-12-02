import { cookies, headers as incomingHeaders } from "next/headers";
import { NextResponse } from "next/server";

import {
  clearAuthCookies,
  refreshAccessToken,
  setAccessTokenCookie,
} from "@/lib/auth-tokens";
import { applyDjangoTraceContext } from "@/lib/django-trace-context";
import { applySignedClientContext } from "@/lib/auth-client-context";

type AuthenticatedFetchOptions = Omit<RequestInit, "headers"> & {
  headers?: HeadersInit;
};

export interface AuthenticatedFetchResult {
  response: Response | null;
  accessToken?: string;
  errorResponse?: NextResponse;
}

function createAuthHeaders(
  accessToken: string,
  headers?: HeadersInit,
): Headers {
  const requestHeaders = new Headers(headers);

  requestHeaders.set("Authorization", `Bearer ${accessToken}`);

  // Required fallback because the normal Authorization header
  // is stripped before reaching Django on Render.
  requestHeaders.set("X-Auth-Token", `Bearer ${accessToken}`);

  if (!requestHeaders.has("Accept")) {
    requestHeaders.set("Accept", "application/json");
  }

  return requestHeaders;
}

async function makeRequest(
  path: string,
  accessToken: string,
  options: AuthenticatedFetchOptions,
  clientHeaders: Headers,
): Promise<Response> {
  const headers = createAuthHeaders(accessToken, options.headers);
  applySignedClientContext(headers, clientHeaders);
  const apiUrl = process.env.DJANGO_API_URL;
  if (!apiUrl) throw new Error("DJANGO_API_URL is not configured.");
  const url = new URL(`${apiUrl}${path}`);
  applyDjangoTraceContext(headers, url, apiUrl);
  return fetch(url, {
    ...options,
    headers,
    cache: options.cache ?? "no-store",
  });
}

async function tokenHasExpired(response: Response): Promise<boolean> {
  if (response.status !== 401 && response.status !== 403) {
    return false;
  }

  try {
    const data = await response.clone().json();

    return (
      data?.code === "token_not_valid" ||
      data?.messages?.some((message: { message?: string }) =>
        message.message?.toLowerCase().includes("expired"),
      )
    );
  } catch {
    return response.status === 401;
  }
}

export async function authenticatedRouteFetch(
  path: string,
  options: AuthenticatedFetchOptions = {},
): Promise<AuthenticatedFetchResult> {
  const cookieStore = await cookies();
  const clientHeaders = await incomingHeaders();

  let accessToken = cookieStore.get("access_token")?.value;

  const refreshToken = cookieStore.get("refresh_token")?.value;

  if (!accessToken && !refreshToken) {
    return {
      response: null,
      errorResponse: NextResponse.json(
        {
          detail: "Authentication required.",
        },
        {
          status: 401,
        },
      ),
    };
  }

  let djangoResponse: Response | null = null;

  if (accessToken) {
    djangoResponse = await makeRequest(
      path,
      accessToken,
      options,
      clientHeaders,
    );
  }

  const shouldRefresh =
    !djangoResponse || (await tokenHasExpired(djangoResponse));

  if (shouldRefresh && refreshToken) {
    const refreshed = await refreshAccessToken(refreshToken, clientHeaders);

    if (!refreshed?.access) {
      const errorResponse = NextResponse.json(
        {
          detail: "Your session has expired. Please sign in again.",
        },
        {
          status: 401,
        },
      );

      clearAuthCookies(errorResponse);

      return {
        response: null,
        errorResponse,
      };
    }

    accessToken = refreshed.access;

    djangoResponse = await makeRequest(
      path,
      accessToken,
      options,
      clientHeaders,
    );

    return {
      response: djangoResponse,
      accessToken,
    };
  }

  return {
    response: djangoResponse,
  };
}

export function createAuthenticatedResponse(
  data: unknown,
  status: number,
  accessToken?: string,
): NextResponse {
  const response = NextResponse.json(data, {
    status,
  });

  if (accessToken) {
    setAccessTokenCookie(response, accessToken);
  }

  return response;
}
