"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, ChevronRight } from "lucide-react";
import type { AdminNotification } from "@/lib/dashboard/getAdminNotifications";
import { markAllNotificationsRead, markNotificationRead } from "@/app/actions/admin-notifications";
import { NotificationIcon, timeAgo } from "@/components/admin/notificationStyles";

/** How often an open admin tab checks for new notifications. */
const REFRESH_MS = 90_000;

/** The bell in the top bar: a quick look at the latest notices without leaving the page. */
export default function NotificationBell({ latest, unreadCount, active }: { latest: AdminNotification[]; unreadCount: number; active: boolean }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const panelRef = useRef<HTMLDivElement>(null);

  // Keep the count fresh while the tab is in front, so new bookings show up without a reload.
  useEffect(() => {
    const tick = () => { if (document.visibilityState === "visible") router.refresh(); };
    const id = window.setInterval(tick, REFRESH_MS);
    document.addEventListener("visibilitychange", tick);
    return () => { window.clearInterval(id); document.removeEventListener("visibilitychange", tick); };
  }, [router]);

  // Close on outside click or Escape.
  useEffect(() => {
    if (!open) return;
    const onClick = (event: MouseEvent) => { if (!panelRef.current?.contains(event.target as Node)) setOpen(false); };
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    window.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onClick); window.removeEventListener("keydown", onKey); };
  }, [open]);

  const markRead = (item: AdminNotification) => {
    if (item.read) return;
    const data = new FormData();
    data.set("notificationKey", item.key);
    void markNotificationRead(data).then(() => router.refresh());
  };

  return (
    <div ref={panelRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}
        className={`relative flex h-9 w-9 items-center justify-center rounded-full transition-colors ${
          open || active ? "bg-slate-100 text-slate-900" : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
        }`}
      >
        <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-orange-600 px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div role="dialog" aria-label="Notifications" className="absolute right-0 top-11 z-50 w-[min(92vw,400px)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-900/10">
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-slate-900">Notifications</p>
              <p className="text-xs text-slate-500">{unreadCount ? `${unreadCount} unread` : "You're all caught up"}</p>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                disabled={pending}
                onClick={() => startTransition(async () => { await markAllNotificationsRead(); router.refresh(); })}
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-brand-blue-700 hover:bg-brand-blue-50 disabled:opacity-60"
              >
                <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />{pending ? "Marking…" : "Mark all read"}
              </button>
            )}
          </div>
          <ul className="max-h-[420px] divide-y divide-slate-100 overflow-y-auto border-y border-slate-100">
            {latest.length ? latest.map((item) => (
              <li key={item.key}>
                <Link href={item.href} onClick={() => { markRead(item); setOpen(false); }} className={`flex gap-3 px-4 py-3 transition-colors hover:bg-slate-50 ${item.read ? "" : "bg-brand-orange-50/40"}`}>
                  <NotificationIcon category={item.category} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className={`truncate text-sm ${item.read ? "font-medium text-slate-700" : "font-semibold text-slate-900"}`}>{item.title}</span>
                      {!item.read && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand-orange-600" aria-label="Unread" />}
                    </span>
                    <span className="mt-0.5 line-clamp-2 block text-xs leading-5 text-slate-500">{item.description}</span>
                    <span className="mt-1 block text-[11px] text-slate-400">{timeAgo(item.createdAt)}</span>
                  </span>
                </Link>
              </li>
            )) : <li className="px-4 py-8 text-center text-sm text-slate-500">Nothing in the last 30 days.</li>}
          </ul>
          <Link href="/admin/notifications" onClick={() => setOpen(false)} className="flex items-center justify-center gap-1 px-4 py-3 text-sm font-semibold text-brand-blue-700 hover:bg-slate-50">
            See all notifications <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      )}
    </div>
  );
}
