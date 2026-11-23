"use server";

import { revalidatePath } from "next/cache";

import { serverFetch } from "@/lib/server-fetch";

const sessionsPath = "/dashboard/account/security/sessions";

export async function revokeSession(sessionId: string): Promise<void> {
  await serverFetch(`/account/sessions/${encodeURIComponent(sessionId)}/`, {
    method: "DELETE",
  });
  revalidatePath(sessionsPath);
}

export async function revokeOtherSessions(): Promise<void> {
  await serverFetch("/account/sessions/revoke-others/", { method: "POST" });
  revalidatePath(sessionsPath);
}
