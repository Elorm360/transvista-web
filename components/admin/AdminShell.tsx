"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, ClipboardList, CreditCard, MessageSquareText, CalendarDays, CalendarPlus,
  Users, Star, MessageSquareHeart, BarChart3, Settings, Menu, X, LogOut, ChevronRight,
  type LucideIcon,
  Sun, Moon, Monitor, ScrollText, ListChecks, Stamp, Activity, Bus, Car, Route, FlaskConical, Handshake, FileSignature,
} from "lucide-react";
import { signOut } from "@/app/actions/signout";
import type { AdminArea } from "@/lib/auth/permissions";
import { Avatar } from "@/components/admin/Avatar";
import PresenceHeartbeat from "@/components/admin/PresenceHeartbeat";
import NotificationBell from "@/components/admin/NotificationBell";
import type { AdminNotification } from "@/lib/dashboard/getAdminNotifications";
import { setMyTheme } from "@/app/actions/account";
import { ADMIN_THEME_EVENT, isAdminTheme, type AdminTheme } from "@/lib/admin/theme";

type NavItem = { label: string; href: string; icon: LucideIcon; area: AdminArea };
type NavSection = { title: string | null; items: NavItem[] };

/**
 * The admin information architecture: five clear sections instead of a
 * flat list of twelve. Labels here are also the page titles and breadcrumbs.
 */
const sections: NavSection[] = [
  { title: null, items: [{ label: "Overview", href: "/admin", icon: LayoutDashboard, area: "dashboard" }] },
  {
    title: "Team",
    items: [
      { label: "Tasks", href: "/admin/tasks", icon: ListChecks, area: "tasks" },
      { label: "Approvals", href: "/admin/approvals", icon: Stamp, area: "tasks" },
      { label: "My file", href: "/admin/my-file", icon: FileSignature, area: "tasks" },
      { label: "Team activity", href: "/admin/team-activity", icon: Activity, area: "team_activity" },
      { label: "Tester feedback", href: "/admin/tester-feedback", icon: FlaskConical, area: "team_tasks" },
    ],
  },
  {
    title: "Bookings",
    items: [
      { label: "Requests", href: "/admin/requests", icon: ClipboardList, area: "requests" },
      { label: "Payments", href: "/admin/payments", icon: CreditCard, area: "payments" },
      { label: "Messages", href: "/admin/messages", icon: MessageSquareText, area: "messages" },
    ],
  },
  {
    title: "Trips",
    items: [
      { label: "Departures", href: "/admin/trips", icon: CalendarDays, area: "departures" },
      { label: "Events", href: "/admin/events", icon: CalendarPlus, area: "events" },
      { label: "Custom trips", href: "/admin/custom-trips", icon: Route, area: "departures" },
      { label: "Transport", href: "/admin/transport", icon: Bus, area: "departures" },
      { label: "Drivers", href: "/admin/drivers", icon: Car, area: "departures" },
      { label: "Partners", href: "/admin/partners", icon: Handshake, area: "departures" },
    ],
  },
  {
    title: "Customers",
    items: [
      { label: "Community", href: "/admin/community", icon: Users, area: "community" },
      { label: "Reviews", href: "/admin/reviews", icon: Star, area: "reviews" },
      { label: "Feedback", href: "/admin/event-feedback", icon: MessageSquareHeart, area: "feedback" },
    ],
  },
  {
    title: "Insights",
    items: [
      { label: "Reports", href: "/admin/analytics", icon: BarChart3, area: "analytics" },
      { label: "Audit log", href: "/admin/audit", icon: ScrollText, area: "audit" },
    ],
  },
];

const settingsItem: NavItem = { label: "Settings", href: "/admin/settings", icon: Settings, area: "settings" };

/** Pages reachable outside the sidebar (e.g. from the bell). */
const extraCrumbs: Record<string, { section: string | null; label: string }> = {
  "/admin/notifications": { section: null, label: "Notifications" },
  "/admin/account": { section: null, label: "My account" },
};

function isActive(pathname: string, href: string) {
  return href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(href + "/");
}

function breadcrumbFor(pathname: string): { section: string | null; label: string } {
  for (const section of sections) {
    const item = section.items.find((entry) => isActive(pathname, entry.href));
    if (item) return { section: section.title, label: item.label };
  }
  if (isActive(pathname, settingsItem.href)) return { section: null, label: settingsItem.label };
  const extra = Object.entries(extraCrumbs).find(([path]) => isActive(pathname, path));
  return extra?.[1] ?? { section: null, label: "Admin" };
}

export default function AdminShell({ roleLabel, areas, children, unreadCount = 0, me, theme: savedTheme = "system", counts = {}, latestNotifications = [] }: Readonly<{ roleLabel: string; areas: AdminArea[]; children: React.ReactNode; unreadCount?: number; me: { name: string; avatarPath: string | null }; theme?: AdminTheme; /** Waiting-work counts shown beside sidebar links, keyed by link (e.g. "/admin/partners"). */ counts?: Record<string, number>; latestNotifications?: AdminNotification[] }>) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const crumb = breadcrumbFor(pathname);
  const visibleSections = sections
    .map((section) => ({ ...section, items: section.items.filter((item) => areas.includes(item.area)) }))
    .filter((section) => section.items.length > 0);
  const canSeeSettings = areas.includes(settingsItem.area);

  // Theme: the saved preference, updated instantly when changed here or in My account.
  const [themeOverride, setThemeOverride] = useState<AdminTheme | null>(null);
  const theme = themeOverride ?? savedTheme;
  useEffect(() => {
    const onTheme = (event: Event) => {
      const value = (event as CustomEvent).detail;
      if (isAdminTheme(value)) setThemeOverride(value);
    };
    window.addEventListener(ADMIN_THEME_EVENT, onTheme);
    return () => window.removeEventListener(ADMIN_THEME_EVENT, onTheme);
  }, []);
  const nextTheme: Record<AdminTheme, AdminTheme> = { light: "dark", dark: "system", system: "light" };
  const themeLabels: Record<AdminTheme, string> = { light: "Light", dark: "Dark", system: "Match my device" };
  const ThemeIcon = theme === "dark" ? Moon : theme === "light" ? Sun : Monitor;
  function cycleTheme() {
    const value = nextTheme[theme];
    setThemeOverride(value);
    void setMyTheme(value);
  }

  // Close the mobile menu with Escape.
  useEffect(() => {
    if (!sidebarOpen) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setSidebarOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sidebarOpen]);

  const navLink = (item: NavItem) => {
    const Icon = item.icon;
    const active = isActive(pathname, item.href);
    const count = counts[item.href] ?? 0;
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={() => setSidebarOpen(false)}
        aria-current={active ? "page" : undefined}
        className={`group flex items-center gap-3 rounded-lg px-3 py-[7px] text-sm transition-colors ${
          active ? "bg-brand-orange-50 font-semibold text-brand-orange-900" : "font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
        }`}
      >
        <Icon aria-hidden="true" strokeWidth={active ? 2.2 : 1.8} className={`h-[18px] w-[18px] shrink-0 ${active ? "text-brand-orange-600" : "text-slate-400 group-hover:text-slate-600"}`} />
        <span className="flex-1 truncate">{item.label}</span>
        {count > 0 && (
          <span
            className={`min-w-5 rounded-full px-1.5 text-center text-[11px] font-semibold leading-5 tabular-nums ${active ? "bg-brand-orange-600 text-white" : "bg-slate-100 text-slate-600 group-hover:bg-white"}`}
            aria-label={`${count} waiting`}
          >
            {count > 99 ? "99+" : count}
          </span>
        )}
      </Link>
    );
  };

  return (
    // The whole admin (sidebar included) follows the light/dark setting.
    <div className="admin-theme min-h-screen bg-slate-50 text-slate-900" data-theme={theme}>
      <PresenceHeartbeat />
      {sidebarOpen && (
        <button type="button" className="fixed inset-0 z-30 bg-slate-950/40 backdrop-blur-[2px] lg:hidden" onClick={() => setSidebarOpen(false)} aria-label="Close navigation" />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200/80 bg-white transition-transform duration-300 lg:translate-x-0 ${sidebarOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full"}`}
        aria-label="Admin navigation"
      >
        <div className="flex h-16 shrink-0 items-center justify-between px-5">
          <Link href="/admin" onClick={() => setSidebarOpen(false)} className="flex items-center" aria-label="TransVista Africa admin home">
            {/* The real brand logo: full colour on light, reversed in dark mode (see .admin-logo-* in globals.css). */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/transvista-logo-horizontal-color.svg" alt="" width={153} height={32} className="admin-logo-light h-8 w-auto" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/transvista-logo-horizontal-reversed.svg" alt="" width={153} height={32} className="admin-logo-dark h-8 w-auto" />
          </Link>
          <button type="button" onClick={() => setSidebarOpen(false)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 lg:hidden" aria-label="Close navigation">
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="sidebar-scroll min-h-0 flex-1 space-y-5 overflow-y-auto px-3 pb-3 pt-2" aria-label="Primary">
          {visibleSections.map((section) => (
            <div key={section.title ?? "home"}>
              {section.title && (
                <p className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">{section.title}</p>
              )}
              <div className="space-y-0.5">{section.items.map(navLink)}</div>
            </div>
          ))}
        </nav>

        <div className="shrink-0 space-y-0.5 border-t border-slate-100 p-3">
          {canSeeSettings && navLink(settingsItem)}
          {/* Everyone's own profile, password, photo, two-step sign-in and appearance. */}
          <div className={`flex items-center gap-1 rounded-xl p-1.5 ${isActive(pathname, "/admin/account") ? "bg-brand-orange-50" : ""}`}>
            <Link
              href="/admin/account"
              onClick={() => setSidebarOpen(false)}
              aria-current={isActive(pathname, "/admin/account") ? "page" : undefined}
              className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg p-1 transition-colors hover:bg-slate-100"
            >
              <Avatar name={me.name} path={me.avatarPath} size="sm" />
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-sm font-semibold text-slate-900">{me.name}</span>
                <span className="block truncate text-xs text-slate-500">{roleLabel}</span>
              </span>
            </Link>
            <form action={signOut}>
              <button
                type="submit"
                title="Sign out"
                aria-label="Sign out"
                className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange-400"
              >
                <LogOut className="h-[18px] w-[18px]" aria-hidden="true" />
              </button>
            </form>
          </div>
        </div>
      </aside>

      <div className="min-h-screen lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200/70 bg-white/80 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button type="button" onClick={() => setSidebarOpen(true)} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden" aria-label="Open navigation">
              <Menu className="h-5 w-5" />
            </button>
            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm">
              {crumb.section && (
                <>
                  <span className="hidden text-slate-400 sm:inline">{crumb.section}</span>
                  <ChevronRight className="hidden h-3.5 w-3.5 shrink-0 text-slate-300 sm:block" aria-hidden="true" />
                </>
              )}
              <span className="truncate font-semibold text-slate-900">{crumb.label}</span>
            </nav>
          </div>

          <div className="flex items-center gap-1 sm:gap-2">
            <button
              type="button"
              onClick={cycleTheme}
              title={`Theme: ${themeLabels[theme]} (click for ${themeLabels[nextTheme[theme]]})`}
              aria-label={`Theme: ${themeLabels[theme]}. Switch to ${themeLabels[nextTheme[theme]]}`}
              className="flex h-9 w-9 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <ThemeIcon className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
            <NotificationBell latest={latestNotifications} unreadCount={unreadCount} active={isActive(pathname, "/admin/notifications")} />
            <span className="mx-1 hidden h-6 w-px bg-slate-200 sm:block" aria-hidden="true" />
            <Link
              href="/admin/account"
              aria-label={`My account: ${me.name}, ${roleLabel}`}
              className="flex items-center gap-2 rounded-full p-0.5 transition-colors hover:bg-slate-100 sm:pr-3"
            >
              <Avatar name={me.name} path={me.avatarPath} size="sm" />
              <span className="hidden max-w-[160px] truncate text-sm font-medium text-slate-700 sm:block">{me.name.split(/\s+/)[0]}</span>
            </Link>
          </div>
        </header>

        {/* Documents to sign: easy to miss in the menu on a phone. */}
        {(counts["/admin/my-file"] ?? 0) > 0 && !isActive(pathname, "/admin/my-file") && (
          <Link href="/admin/my-file" className="flex min-h-12 items-center gap-3 border-b border-brand-orange-200 bg-brand-orange-50 px-4 py-2 text-sm font-semibold text-brand-orange-900 hover:underline sm:px-6 lg:px-10">
            <FileSignature className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span className="flex-1">You have documents to sign</span>
            <ChevronRight className="h-5 w-5 shrink-0" aria-hidden="true" />
          </Link>
        )}

        <main className="px-4 py-6 sm:px-6 lg:px-10 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
