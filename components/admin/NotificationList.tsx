"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, CheckCheck, BellOff, UserRound } from "lucide-react";
import type { AdminNotification } from "@/lib/dashboard/getAdminNotifications";
import { markAllNotificationsRead, markNotificationRead } from "@/app/actions/admin-notifications";
import { dayGroup, NotificationIcon, notificationCategories, timeAgo } from "@/components/admin/notificationStyles";

type Filter = "all" | "unread" | AdminNotification["category"];
const GROUPS = ["Today", "Yesterday", "This week", "Earlier"] as const;

export default function NotificationList({ notifications, unreadCount }: { notifications: AdminNotification[]; unreadCount: number }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  // Only offer a type filter when there's something of that type.
  const filters = useMemo(() => {
    const present = new Set(notifications.map((n) => n.category));
    return [
      { value: "all" as Filter, label: "All", count: notifications.length },
      { value: "unread" as Filter, label: "Unread", count: unreadCount },
      ...(Object.keys(notificationCategories) as Array<AdminNotification["category"]>)
        .filter((c) => present.has(c))
        .map((c) => ({ value: c as Filter, label: notificationCategories[c].label, count: notifications.filter((n) => n.category === c).length })),
    ];
  }, [notifications, unreadCount]);

  const visible = notifications.filter((n) => filter === "all" ? true : filter === "unread" ? !n.read : n.category === filter);
  const grouped = GROUPS.map((group) => ({ group, items: visible.filter((n) => dayGroup(n.createdAt) === group) })).filter((g) => g.items.length);

  const markRead = (item: AdminNotification) => {
    if (item.read) return;
    const data = new FormData();
    data.set("notificationKey", item.key);
    startTransition(async () => { await markNotificationRead(data); router.refresh(); });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter notifications">
          {filters.map((f) => (
            <button
              key={f.value}
              type="button"
              role="tab"
              aria-selected={filter === f.value}
              onClick={() => setFilter(f.value)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
                filter === f.value ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"
              }`}
            >
              {f.label}
              <span className={`text-xs tabular-nums ${filter === f.value ? "text-white/70" : "text-slate-400"}`}>{f.count}</span>
            </button>
          ))}
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            disabled={pending}
            onClick={() => startTransition(async () => { await markAllNotificationsRead(); router.refresh(); })}
            className="inline-flex items-center gap-2 self-start rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
          >
            <CheckCheck className="h-4 w-4" aria-hidden="true" />Mark all as read
          </button>
        )}
      </div>

      {grouped.length ? grouped.map(({ group, items }) => (
        <section key={group} aria-label={group}>
          <h2 className="mb-2 px-1 text-xs font-semibold uppercase tracking-wider text-slate-400">{group}</h2>
          <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            {items.map((item) => (
              <li key={item.key} className={`group relative flex items-start gap-3 px-4 py-3.5 transition-colors hover:bg-slate-50 sm:px-5 ${item.read ? "" : "bg-brand-orange-50/40"}`}>
                <NotificationIcon category={item.category} />
                <Link href={item.href} onClick={() => markRead(item)} className="min-w-0 flex-1 after:absolute after:inset-0 after:content-['']">
                  <span className="flex items-center gap-2">
                    <span className={`text-sm ${item.read ? "font-medium text-slate-700" : "font-semibold text-slate-900"}`}>{item.title}</span>
                    {!item.read && <span className="h-1.5 w-1.5 rounded-full bg-brand-orange-600" aria-label="Unread" />}
                  </span>
                  <span className="mt-0.5 block text-sm leading-6 text-slate-500">{item.description}</span>
                  <span className="mt-1 flex flex-wrap items-center gap-x-3 text-xs text-slate-400">
                    <span>{timeAgo(item.createdAt)}</span>
                    {item.actor && <span className="inline-flex items-center gap-1"><UserRound className="h-3 w-3" aria-hidden="true" />{item.actor}</span>}
                  </span>
                </Link>
                {!item.read && (
                  <button
                    type="button"
                    onClick={() => markRead(item)}
                    title="Mark as read"
                    aria-label={`Mark "${item.title}" as read`}
                    className="relative z-10 rounded-full p-2 text-slate-400 opacity-100 transition hover:bg-white hover:text-slate-800 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
                  >
                    <Check className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )) : (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center shadow-sm">
          <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400"><BellOff className="h-5 w-5" aria-hidden="true" /></span>
          <p className="mt-3 text-sm font-semibold text-slate-800">{filter === "unread" ? "You're all caught up" : "Nothing here"}</p>
          <p className="mt-1 text-sm text-slate-500">{filter === "unread" ? "Every recent notice has been read." : "New bookings, payments, sign-ups and team activity show up here."}</p>
        </div>
      )}
      <p className="px-1 text-xs text-slate-400">Shows the last 30 days. Read status is private to your account.</p>
    </div>
  );
}
