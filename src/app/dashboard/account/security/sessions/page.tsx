import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";

import {
  SessionList,
  type ManagedSession,
} from "@/features/account/sessions/session-list";
import { getCurrentUser } from "@/lib/auth-server";
import { serverFetch } from "@/lib/server-fetch";

interface SessionResponse {
  results: ManagedSession[];
}

export default async function SessionsPage() {
  if (!(await getCurrentUser())) redirect("/login");
  const response = await serverFetch<SessionResponse>(
    "/account/sessions/?page_size=100",
  );

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      <header>
        <div className="mb-2 flex items-center gap-2 text-sm font-medium text-primary">
          <ShieldCheck className="size-4" /> Account security
        </div>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          Devices and sessions
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Review where your account is signed in. Approximate location comes
          from the network address and may differ when using mobile data or a
          VPN.
        </p>
      </header>
      <SessionList sessions={response.results} />
    </div>
  );
}
