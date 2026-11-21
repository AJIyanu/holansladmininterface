import { redirect } from "next/navigation";

import { OverviewDashboard } from "@/features/dashboard/OverviewDashboard";
import { getCurrentUser } from "@/lib/auth-server";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return <OverviewDashboard user={user} />;
}
