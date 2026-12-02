import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";

import { getCurrentUserState } from "@/lib/auth-server";
import UserProvider from "@/components/UserProvider";
import DashboardLayout from "@/components/layout/DashboardLayout";

import DashboardLoading from "./loading";

export default function DashboardLayoutWrapper({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <AuthenticatedDashboard>{children}</AuthenticatedDashboard>
    </Suspense>
  );
}

async function AuthenticatedDashboard({ children }: { children: ReactNode }) {
  const { user, error } = await getCurrentUserState();

  if (!user) {
    redirect(
      `/api/auth/clear-session?reason=${encodeURIComponent(error ?? "authentication_failed")}`,
    );
  }

  return (
    <UserProvider user={user}>
      <DashboardLayout>{children}</DashboardLayout>
    </UserProvider>
  );
}
