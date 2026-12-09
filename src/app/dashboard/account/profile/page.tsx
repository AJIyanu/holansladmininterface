import { redirect } from "next/navigation";

import ProfilePageClient from "@/features/account/profile/ProfilePageClient";
import { getCurrentUser } from "@/lib/auth-server";

export default async function ProfilePage() {
  const user = await getCurrentUser();

  if (!user) redirect("/login");

  return <ProfilePageClient initialUser={user} />;
}
