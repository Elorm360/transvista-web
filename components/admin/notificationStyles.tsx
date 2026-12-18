import { CalendarDays, CreditCard, Handshake, Users, UsersRound } from "lucide-react";
import type { AdminNotification } from "@/lib/dashboard/getAdminNotifications";

type Category = AdminNotification["category"];

/** One icon and colour per kind of notice, shared by the bell and the full page. */
export const notificationCategories: Record<Category, { label: string; icon: typeof Users; className: string }> = {
  booking: { label: "Bookings", icon: CalendarDays, className: "bg-brand-blue-50 text-brand-blue-700" },
  payment: { label: "Payments", icon: CreditCard, className: "bg-emerald-50 text-emerald-700" },
  community: { label: "Family", icon: Users, className: "bg-brand-orange-50 text-brand-orange-800" },
  partner: { label: "Partners", icon: Handshake, className: "bg-amber-50 text-amber-800" },
  team: { label: "Team", icon: UsersRound, className: "bg-slate-100 text-slate-600" },
};

export function NotificationIcon({ category, size = "md" }: { category: Category; size?: "sm" | "md" }) {
  const { icon: Icon, className } = notificationCategories[category];
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-full ${className} ${size === "sm" ? "h-8 w-8" : "h-10 w-10"}`}>
      <Icon className={size === "sm" ? "h-4 w-4" : "h-[18px] w-[18px]"} aria-hidden="true" />
    </span>
  );
}

/** "Just now", "12 min ago", "3 hours ago", "Yesterday", then a date. */
export function timeAgo(iso: string, now: number = Date.now()) {
  const minutes = Math.round((now - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  if (hours < 48) return "Yesterday";
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Accra" });
}

/** Which heading a notice sits under on the full page. */
export function dayGroup(iso: string, now: Date = new Date()) {
  const day = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Accra" }).format(d);
  const date = new Date(iso);
  if (day(date) === day(now)) return "Today";
  if (day(date) === day(new Date(now.getTime() - 86_400_000))) return "Yesterday";
  if (now.getTime() - date.getTime() < 7 * 86_400_000) return "This week";
  return "Earlier";
}
