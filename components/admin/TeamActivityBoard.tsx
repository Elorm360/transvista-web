"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowRight, CheckCircle2, Clock3, MessageSquareText, UserPlus } from "lucide-react";
import type { FeedItem, MemberActivity } from "@/lib/dashboard/getTeamActivity";
import { formatAgo, formatDuration, presenceOf, type Presence } from "@/lib/team/presence";
import { Avatar } from "@/components/admin/Avatar";
import { cn } from "@/lib/utils";

type Filter = "" | "here" | "offline" | "invited";
type FeedFilter = "" | "completed" | "update";

const presenceStyle: Record<Presence, { dot: string; label: string; pill: string }> = {
  online: { dot: "bg-emerald-500", label: "Online", pill: "bg-emerald-50 text-emerald-800 ring-emerald-200" },
  away: { dot: "bg-amber-400", label: "Away", pill: "bg-amber-50 text-amber-800 ring-amber-200" },
  offline: { dot: "bg-slate-300", label: "Offline", pill: "bg-slate-100 text-slate-600 ring-slate-200" },
  invited: { dot: "border border-dashed border-slate-400 bg-white", label: "Invited", pill: "bg-slate-50 text-slate-600 ring-slate-200" },
  inactive: { dot: "bg-slate-200", label: "No access", pill: "bg-slate-50 text-slate-400 ring-slate-200" },
};

const pill = (active: boolean) =>
  cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors", active ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200");

function presenceDetail(member: MemberActivity, presence: Presence, now: number) {
  if (presence === "online") return "Active now";
  if (presence === "away") return `Idle since ${formatAgo(member.lastActiveAt, now)}`;
  if (presence === "offline") return member.lastSeenAt ? `Last seen ${formatAgo(member.lastSeenAt, now)}` : "Not seen since tracking started";
  if (presence === "invited") return `Invited ${formatAgo(member.invitedAt, now)}, hasn't signed in yet`;
  return "Access removed";
}

function onTime(member: { dueDone30d: number; onTime30d: number }) {
  return member.dueDone30d ? Math.round((member.onTime30d / member.dueDone30d) * 100) : null;
}

const dayLabel = (iso: string, now: number) => {
  const day = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Africa/Accra" });
  const that = day(new Date(iso));
  if (that === day(new Date(now))) return "Today";
  if (that === day(new Date(now - 86_400_000))) return "Yesterday";
  return new Date(iso).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short", timeZone: "Africa/Accra" });
};

export default function TeamActivityBoard({
  members,
  feed,
  roleNames,
  meId,
  now,
}: {
  members: MemberActivity[];
  feed: FeedItem[];
  roleNames: Record<string, string>;
  meId: string;
  /** Server time the data was loaded at (keeps "x min ago" consistent). */
  now: number;
}) {
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>("");
  const [feedFilter, setFeedFilter] = useState<FeedFilter>("");

  // Statuses change minute to minute: refresh quietly while the page is open.
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [router]);

  const people = members.filter((m) => m.status !== "removed");
  // You are looking at this page, so you are online (your first heartbeat may land just after the data loads).
  const withPresence = people.map((m) => ({ ...m, presence: m.id === meId ? ("online" as Presence) : presenceOf(m, now) }));
  const order: Record<Presence, number> = { online: 0, away: 1, offline: 2, invited: 3, inactive: 4 };
  withPresence.sort((a, b) => order[a.presence] - order[b.presence] || a.name.localeCompare(b.name));

  const team = withPresence.filter((m) => m.id !== meId);
  const hereCount = team.filter((m) => m.presence === "online" || m.presence === "away").length;
  const done7d = team.reduce((sum, m) => sum + m.done7d, 0);
  const overdue = team.reduce((sum, m) => sum + m.overdueTasks, 0);
  const due = team.reduce((sum, m) => sum + m.dueDone30d, 0);
  const onTimeAll = due ? Math.round((team.reduce((sum, m) => sum + m.onTime30d, 0) / due) * 100) : null;
  const invited = withPresence.filter((m) => m.presence === "invited");
  const behind = team.filter((m) => m.overdueTasks > 0).sort((a, b) => b.overdueTasks - a.overdueTasks);

  const nameOf = (id: string | null) => (id === meId ? "You" : people.find((p) => p.id === id)?.name ?? "Former team member");
  const roleOf = (m: MemberActivity) =>
    (m.customRoleKey && roleNames[m.customRoleKey]) || (m.role === "owner" ? "Super Admin" : m.role.replace("_", " ").replace(/\b\w/g, (c) => c.toUpperCase()));

  const filters: Array<{ value: Filter; label: string; count: number; hint: string; dot?: string }> = [
    { value: "", label: "Everyone", count: withPresence.length, hint: "The whole team" },
    { value: "here", label: "Online now", count: withPresence.filter((m) => m.presence === "online" || m.presence === "away").length, hint: "Dashboard open, including you", dot: "bg-emerald-500" },
    { value: "offline", label: "Offline", count: withPresence.filter((m) => m.presence === "offline" || m.presence === "inactive").length, hint: "Not signed in now", dot: "bg-slate-300" },
    { value: "invited", label: "Invited", count: invited.length, hint: "Hasn't signed in yet", dot: "bg-slate-400" },
  ];
  const shown = withPresence.filter((m) => {
    if (filter === "here") return m.presence === "online" || m.presence === "away";
    if (filter === "offline") return m.presence === "offline" || m.presence === "inactive";
    if (filter === "invited") return m.presence === "invited";
    return true;
  });

  const feedShown = feed.filter((item) => !feedFilter || item.kind === feedFilter);
  const feedGroups: Array<{ label: string; items: FeedItem[] }> = [];
  for (const item of feedShown) {
    const label = dayLabel(item.at, now);
    const last = feedGroups[feedGroups.length - 1];
    if (last?.label === label) last.items.push(item);
    else feedGroups.push({ label, items: [item] });
  }

  return (
    <div className="space-y-6">
      {/* At a glance (the team, not counting you) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Summary label="Online now" value={`${hereCount} of ${team.length}`} sub="Others with the dashboard open (not counting you)" />
        <Summary label="Tasks done" value={String(done7d)} sub="Completed in the last 7 days" href="/admin/tasks?view=done" />
        <Summary label="On time" value={onTimeAll === null ? "—" : `${onTimeAll}%`} sub="Tasks with a due date, finished by it (30 days)"
          tone={onTimeAll === null ? undefined : onTimeAll >= 80 ? "good" : onTimeAll < 50 ? "bad" : undefined} />
        <Summary label="Overdue now" value={String(overdue)} sub="Open tasks past their due date" href="/admin/tasks?view=all" tone={overdue ? "bad" : undefined} />
      </div>

      {behind.length > 0 ? (
        <Nudge icon={AlertTriangle} title={`${behind.length === 1 ? `${behind[0].name} has` : `${behind.length} people have`} overdue tasks`}
          text={behind.slice(0, 3).map((m) => `${m.name.split(" ")[0]} (${m.overdueTasks})`).join(", ") + ". A quick check-in often unblocks them."}
          action={<Link href="/admin/tasks?view=all" className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-brand-blue-600 px-3.5 text-sm font-semibold text-white transition-colors hover:bg-brand-blue-700">Open tasks<ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>} />
      ) : invited.length > 0 ? (
        <Nudge icon={UserPlus} title={`${invited.length} ${invited.length === 1 ? "person hasn't" : "people haven't"} signed in yet`}
          text={`${invited.map((m) => m.name).slice(0, 3).join(", ")}. Remind them to accept the invitation email and set up two-step sign-in.`}
          action={<Link href="/admin/settings" className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-brand-blue-600 px-3.5 text-sm font-semibold text-white transition-colors hover:bg-brand-blue-700">Manage team<ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>} />
      ) : null}

      {/* Presence strip, also the filter */}
      <section aria-label="Filter by status" className="rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
        <div className="grid grid-cols-2 gap-1 sm:grid-cols-4">
          {filters.map((f) => (
            <button key={f.value || "all"} type="button" onClick={() => setFilter(f.value)} aria-pressed={filter === f.value}
              className={cn("rounded-xl px-4 py-3 text-left transition-colors", filter === f.value ? "bg-slate-900 text-white" : "hover:bg-slate-50")}>
              <span className={cn("flex items-center gap-2 text-xs font-semibold uppercase tracking-wider", filter === f.value ? "text-white/70" : "text-slate-500")}>
                {f.dot && <span className={cn("h-2 w-2 rounded-full", f.dot)} aria-hidden="true" />}{f.label}
              </span>
              <span className="mt-1 block text-2xl font-semibold tabular-nums">{f.count}</span>
              <span className={cn("block truncate text-xs", filter === f.value ? "text-white/70" : "text-slate-500")}>{f.hint}</span>
            </button>
          ))}
        </div>
      </section>

      {/* People */}
      {shown.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-300 px-5 py-10 text-center text-sm text-slate-500">Nobody here right now.</p>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((m) => {
            const style = presenceStyle[m.presence];
            const rate = onTime(m);
            const muted = m.presence === "invited" || m.presence === "inactive";
            return (
              <li key={m.id} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-start gap-3">
                  <span className="relative shrink-0">
                    <Avatar name={m.name} path={m.avatarPath} size="md" />
                    <span className={cn("absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full ring-2 ring-white", style.dot)} aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-slate-900">{m.name}{m.id === meId ? " (you)" : ""}</p>
                    <p className="truncate text-xs text-slate-500">{roleOf(m)}</p>
                  </div>
                  <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset", style.pill)}>{style.label}</span>
                </div>
                <p className="mt-2 text-xs text-slate-500">{presenceDetail(m, m.presence, now)}</p>

                {!muted && (
                  <>
                    <dl className="mt-4 grid grid-cols-4 gap-2 rounded-xl bg-slate-50 p-3 text-center">
                      <Metric label="Open" value={m.openTasks} />
                      <Metric label="Overdue" value={m.overdueTasks} bad={m.overdueTasks > 0} />
                      <Metric label="Done 7d" value={m.done7d} />
                      <div>
                        <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-500">On time</dt>
                        <dd className={cn("mt-0.5 text-lg font-semibold tabular-nums", rate === null ? "text-slate-400" : rate >= 80 ? "text-emerald-700" : rate >= 50 ? "text-amber-700" : "text-red-600")}>
                          {rate === null ? "—" : `${rate}%`}
                        </dd>
                      </div>
                    </dl>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1"><Clock3 className="h-3.5 w-3.5" aria-hidden="true" />{formatDuration(m.todaySeconds)} today · {formatDuration(m.weekSeconds)} this week</span>
                      <span>{m.lastUpdateAt ? `Last task update ${formatAgo(m.lastUpdateAt, now)}` : "No task updates yet"}</span>
                    </div>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {/* Latest updates */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Latest updates</h2>
            <p className="text-xs text-slate-500">Progress notes and finished tasks from the whole team.</p>
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter updates">
            <button type="button" onClick={() => setFeedFilter("")} className={pill(feedFilter === "")} aria-pressed={feedFilter === ""}>All</button>
            <button type="button" onClick={() => setFeedFilter("completed")} className={pill(feedFilter === "completed")} aria-pressed={feedFilter === "completed"}>Finished</button>
            <button type="button" onClick={() => setFeedFilter("update")} className={pill(feedFilter === "update")} aria-pressed={feedFilter === "update"}>Progress notes</button>
          </div>
        </div>
        {feedGroups.length ? (
          <div className="px-5 py-2">
            {feedGroups.map((group) => (
              <div key={group.label} className="py-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">{group.label}</h3>
                <ol className="mt-2 space-y-3">
                  {group.items.map((item, index) => {
                    const person = people.find((p) => p.id === item.memberId);
                    const late = item.kind === "completed" && item.dueAt && new Date(item.at) > new Date(item.dueAt);
                    return (
                      <li key={`${item.kind}-${item.taskId}-${item.at}-${index}`} className="flex gap-3">
                        {person ? <Avatar name={person.name} path={person.avatarPath} size="sm" /> : <span className="h-7 w-7 shrink-0 rounded-full bg-slate-100" aria-hidden="true" />}
                        <div className="min-w-0 flex-1">
                          <p className="text-sm text-slate-700">
                            <span className="font-semibold text-slate-900">{nameOf(item.memberId)}</span>{" "}
                            {item.kind === "completed" ? "finished" : "updated"}{" "}
                            <span className="font-medium text-slate-900">{item.taskTitle}</span>
                            {item.kind === "completed" && (
                              <span className={cn("ml-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium", late ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-700")}>
                                {!late && <CheckCircle2 className="h-3 w-3" aria-hidden="true" />}{late ? "Late" : item.dueAt ? "On time" : "Done"}
                              </span>
                            )}
                          </p>
                          {item.body && <p className="mt-1 line-clamp-3 whitespace-pre-wrap border-l-2 border-slate-200 pl-3 text-sm text-slate-600">{item.body}</p>}
                          <p className="mt-1 text-xs text-slate-400">{formatAgo(item.at, now)}</p>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </div>
            ))}
          </div>
        ) : (
          <div className="px-6 py-12 text-center">
            <MessageSquareText className="mx-auto h-7 w-7 text-slate-300" aria-hidden="true" />
            <p className="mt-2 text-sm font-semibold text-slate-800">No updates yet</p>
            <p className="mt-1 text-sm text-slate-500">When the team posts progress on tasks or finishes them, it shows up here.</p>
          </div>
        )}
      </section>

      <p className="text-xs leading-5 text-slate-500">
        Time counts only while the dashboard is open and being used (mouse, keyboard, touch or scroll in the last 5 minutes). Work done outside the dashboard, like calls or WhatsApp, isn&apos;t included,
        so judge results by tasks finished and on time. Team members can see their own time on My account. Updates every minute while this page is open.
      </p>
    </div>
  );
}

function Summary({ label, value, sub, href, tone }: { label: string; value: string; sub: string; href?: string; tone?: "good" | "bad" }) {
  const body = (
    <>
      <p className="text-sm font-medium text-slate-500">{label}</p>
      <p className={cn("mt-2 text-3xl font-semibold tabular-nums", tone === "good" ? "text-emerald-700" : tone === "bad" ? "text-red-600" : "text-slate-900")}>{value}</p>
      <p className="mt-1 text-xs text-slate-500">{sub}</p>
    </>
  );
  const cls = "block rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";
  return href ? <Link href={href} className={cn(cls, "transition-colors hover:border-slate-300")}>{body}</Link> : <section className={cls}>{body}</section>;
}

function Metric({ label, value, bad }: { label: string; value: number; bad?: boolean }) {
  return (
    <div>
      <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className={cn("mt-0.5 text-lg font-semibold tabular-nums", bad ? "text-red-600" : "text-slate-900")}>{value}</dd>
    </div>
  );
}

function Nudge({ icon: Icon, title, text, action }: { icon: typeof AlertTriangle; title: string; text: string; action: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-brand-orange-200 bg-brand-orange-50/60 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-brand-orange-600 shadow-sm"><Icon className="h-5 w-5" aria-hidden="true" /></span>
        <div>
          <p className="text-sm font-semibold text-slate-900">{title}</p>
          <p className="mt-0.5 text-sm text-slate-600">{text}</p>
        </div>
      </div>
      {action}
    </section>
  );
}
