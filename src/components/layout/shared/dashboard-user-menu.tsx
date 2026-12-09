"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { PendingLink } from "@/components/ui/pending-link";
import { useRouter } from "next/navigation";
import {
  Bell,
  CircleHelp,
  Loader2,
  LogOut,
  Settings,
  SlidersHorizontal,
  UserRound,
} from "lucide-react";

import { useUser } from "@/components/UserProvider";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  getPrimaryRole,
  getProfilePictureUrl,
  getUserDisplayName,
} from "@/types/auth";

function getInitials(firstName: string, lastName: string): string {
  const initials = `${firstName.charAt(0)}${lastName.charAt(0)}`;

  return initials.toUpperCase() || "US";
}

export default function DashboardUserMenu() {
  const user = useUser();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const displayName = getUserDisplayName(user);
  const primaryRole = getPrimaryRole(user);
  const profilePictureUrl = getProfilePictureUrl(user.profile);

  function handleLogout() {
    if (pending) return;

    startTransition(async () => {
      try {
        const response = await fetch("/api/auth/logout", { method: "POST" });
        if (!response.ok) {
          toast.error("Could not sign out. Try again.");
          return;
        }
      } catch {
        toast.error("Could not sign out. Try again.");
        return;
      }

      startTransition(() => {
        router.replace("/login");
        router.refresh();
      });
    });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="size-10 rounded-full p-1 hover:bg-muted"
          aria-label={pending ? "Signing out…" : "Open user menu"}
          aria-busy={pending}
          disabled={pending}
        >
          {pending ? (
            <Loader2 aria-hidden="true" className="motion-safe:animate-spin" />
          ) : (
            <Avatar className="size-8">
              {profilePictureUrl ? (
                <AvatarImage src={profilePictureUrl} alt="" />
              ) : null}
              <AvatarFallback className="bg-[#0B4F8A] text-xs font-semibold text-white">
                {getInitials(user.first_name, user.last_name)}
              </AvatarFallback>
            </Avatar>
          )}
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        className="w-64 bg-blue-300 shadow-sm backdrop-blur-md pb-5 border-blue-900 border-2"
      >
        <DropdownMenuLabel>
          <p className="truncate font-medium">{displayName}</p>
          <p className="truncate text-xs font-normal text-muted-foreground">
            {user.email}
          </p>
          <p className="mt-1 truncate text-xs font-normal text-[#F46C0B]">
            {primaryRole}
          </p>
        </DropdownMenuLabel>

        <DropdownMenuSeparator />

        <DropdownMenuItem asChild>
          <PendingLink href="/dashboard/account/profile">
            <UserRound className="size-4" />
            My profile
          </PendingLink>
        </DropdownMenuItem>

        <DropdownMenuItem asChild>
          <PendingLink href="/dashboard/account/settings">
            <Settings className="size-4" />
            Account settings
          </PendingLink>
        </DropdownMenuItem>

        <DropdownMenuItem asChild>
          <PendingLink href="/dashboard/preferences">
            <SlidersHorizontal className="size-4" />
            Preferences
          </PendingLink>
        </DropdownMenuItem>

        <DropdownMenuItem asChild>
          <PendingLink href="/dashboard/notifications">
            <Bell className="size-4" />
            Notifications
          </PendingLink>
        </DropdownMenuItem>

        <DropdownMenuItem asChild>
          <PendingLink href="/dashboard/help">
            <CircleHelp className="size-4" />
            Help and support
          </PendingLink>
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        <DropdownMenuItem
          onSelect={handleLogout}
          disabled={pending}
          className="text-destructive focus:text-destructive"
        >
          <LogOut className="size-4" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
