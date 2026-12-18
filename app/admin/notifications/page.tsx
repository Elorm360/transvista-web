import { Bell } from "lucide-react";
import PageHeader from "@/components/admin/PageHeader";
import NotificationList from "@/components/admin/NotificationList";
import { requireAdminArea } from "@/lib/auth/requireAdminArea";
import { getAdminNotifications } from "@/lib/dashboard/getAdminNotifications";

export const dynamic = "force-dynamic";

export default async function AdminNotificationsPage() {
  const { user, access } = await requireAdminArea("dashboard");
  const { notifications, unreadCount } = await getAdminNotifications(user.id, access.areas, { limit: 150 });

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        icon={Bell}
        title="Notifications"
        description="New bookings, payments, Family and partner sign-ups, and team activity."
      />
      <NotificationList notifications={notifications} unreadCount={unreadCount} />
    </div>
  );
}
