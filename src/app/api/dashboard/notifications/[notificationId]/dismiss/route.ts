import { postNotificationAction } from "@/lib/notifications/notification-action-route";

interface RouteProps {
  params: Promise<{ notificationId: string }>;
}

export async function POST(_: Request, { params }: RouteProps) {
  const { notificationId } = await params;
  return postNotificationAction(
    notificationId,
    "dismiss",
    "The notification could not be dismissed.",
  );
}
