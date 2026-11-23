"use client";

import { useTransition } from "react";
import { Laptop, MapPin, ShieldAlert } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { revokeOtherSessions, revokeSession } from "./actions";

export interface ManagedSession {
  id: string;
  user_agent: string;
  country_code: string;
  region: string;
  city: string;
  created_at: string;
  last_seen_at: string;
  expires_at: string;
  revoked_at: string | null;
  active: boolean;
  current: boolean;
  risk_status: string;
  risk_reason: string;
}

export function SessionList({ sessions }: { sessions: ManagedSession[] }) {
  const [pending, startTransition] = useTransition();

  const run = (operation: () => Promise<void>, success: string) => {
    startTransition(async () => {
      try {
        await operation();
        toast.success(success);
      } catch {
        toast.error("The session could not be updated.");
      }
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button
          variant="outline"
          disabled={
            pending ||
            !sessions.some((session) => session.active && !session.current)
          }
          onClick={() => run(revokeOtherSessions, "Other sessions signed out.")}
        >
          Sign out other devices
        </Button>
      </div>
      {sessions.map((session) => {
        const location =
          [session.city, session.region, session.country_code]
            .filter(Boolean)
            .join(", ") || "Location unavailable";
        return (
          <Card key={session.id}>
            <CardHeader className="gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Laptop className="size-4" />
                  {session.current ? "Current device" : "Signed-in device"}
                </CardTitle>
                <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">
                  {session.user_agent || "Browser details unavailable"}
                </p>
              </div>
              <div className="flex gap-2">
                {session.current && <Badge>Current</Badge>}
                <Badge variant={session.active ? "secondary" : "outline"}>
                  {session.active ? "Active" : "Revoked or expired"}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
              <p className="flex items-center gap-2">
                <MapPin className="size-4 text-muted-foreground" /> {location}
              </p>
              <p>
                Last activity: {new Date(session.last_seen_at).toLocaleString()}
              </p>
              {session.risk_reason && (
                <p className="flex items-center gap-2 text-destructive sm:col-span-2">
                  <ShieldAlert className="size-4" /> {session.risk_reason}
                </p>
              )}
              {session.active && !session.current && (
                <div className="sm:col-span-2 sm:text-right">
                  <Button
                    variant="destructive"
                    size="sm"
                    disabled={pending}
                    onClick={() =>
                      run(() => revokeSession(session.id), "Device signed out.")
                    }
                  >
                    Sign out device
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
