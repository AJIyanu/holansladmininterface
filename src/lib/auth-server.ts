import { cookies, headers as incomingHeaders } from "next/headers";
import { cache } from "react";
import type { CurrentUser } from "@/types/auth";
import { signedClientContext } from "@/lib/auth-client-context";
// import fetch from "node-fetch";

// export const config = { runtime: "nodejs" };

// function getBaseUrl() {
//   if (typeof window !== "undefined") return "";

//   // Server-side
//   if (process.env.DJANGO_API_URL) return `${process.env.DJANGO_API_URL}`;

//   return "http://localhost:3000";
// }

export type CurrentUserState = {
  user: CurrentUser | null;
  error:
    | "session_risk_detected"
    | "session_expired"
    | "authentication_failed"
    | null;
};

export const getCurrentUserState = cache(
  async (): Promise<CurrentUserState> => {
    const cookieStore = await cookies();
    const clientHeaders = await incomingHeaders();

    const accessToken = cookieStore.get("access_token")?.value;

    if (!accessToken) {
      return { user: null, error: "session_expired" };
    }

    try {
      const response = await fetch(
        `${process.env.DJANGO_API_URL}/account/me/`,
        {
          headers: {
            Accept: "application/json",
            Authorization: `Bearer ${accessToken}`,
            "X-Auth-Token": `Bearer ${accessToken}`,
            ...signedClientContext(clientHeaders),
          },
          cache: "no-store",
        },
      );

      if (!response.ok) {
        let detail = "";
        let code = "";
        try {
          const payload = (await response.json()) as {
            detail?: string;
            code?: string;
          };
          detail = payload.detail?.toLowerCase() ?? "";
          code = payload.code ?? "";
        } catch {
          // The status still determines the safe fallback below.
        }

        if (
          code === "session_risk_detected" ||
          detail.includes("session verification")
        ) {
          return { user: null, error: "session_risk_detected" };
        }
        if (response.status === 401 || response.status === 403) {
          return { user: null, error: "session_expired" };
        }
        return { user: null, error: "authentication_failed" };
      }

      return { user: (await response.json()) as CurrentUser, error: null };
    } catch (error) {
      console.error("Unable to fetch current user:", error);

      return { user: null, error: "authentication_failed" };
    }
  },
);

export async function getCurrentUser(): Promise<CurrentUser | null> {
  return (await getCurrentUserState()).user;
}
