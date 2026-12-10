import { postNotificationAction } from "@/lib/notifications/notification-action-route";

export const dynamic = "force-dynamic";

interface ReadNotificationRouteProps {
  params: Promise<{
    notificationId: string;
  }>;
}

export async function POST(
  _request: Request,
  { params }: ReadNotificationRouteProps,
) {
  const { notificationId } = await params;

  return postNotificationAction(
    notificationId,
    "read",
    "The notification could not be marked as read.",
  );
}
