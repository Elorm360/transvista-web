"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Car, CheckCircle2, ListPlus, Mail, MessageSquareWarning, RotateCcw, Search, Smartphone } from "lucide-react";
import { setFeedbackStatus } from "@/app/actions/app-feedback";
import { saveTask } from "@/app/actions/tasks";
import { unwrapActionResult } from "@/lib/actions/result";
import type { AppFeedback } from "@/lib/dashboard/getAppFeedback";
import { cn } from "@/lib/utils";

type AppFilter = "" | "traveller" | "driver";

const pill = (active: boolean) =>
  cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors", active ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200");
const secondaryBtn =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50";
const primaryBtn =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-brand-blue-600 px-3.5 text-sm font-semibold text-white transition-colors hover:bg-brand-blue-700 disabled:opacity-50";

const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Accra" });

function ago(iso: string, now: number) {
  const hours = Math.floor((now - new Date(iso).getTime()) / 3_600_000);
  if (hours < 1) return "just now";
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

/** Highest version string (1.10.0 beats 1.9.2). */
function latestVersion(list: AppFeedback[]) {
  const versions = [...new Set(list.map((f) => f.appVersion).filter(Boolean))] as string[];
  return versions.sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))[0] ?? null;
}

export default function TesterFeedbackBoard({ feedback }: { feedback: AppFeedback[] }) {
  const router = useRouter();
  const [now] = useState(() => Date.now());
  const [view, setView] = useState<"new" | "done">("new");
  const [app, setApp] = useState<AppFilter>("");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const open = feedback.filter((f) => f.status === "new");
  const oldest = open.length ? open.reduce((a, b) => (a.createdAt < b.createdAt ? a : b)) : null;
  const byApp = (a: AppFeedback["app"]) => feedback.filter((f) => f.app === a);
  const traveller = byApp("traveller");
  const driver = byApp("driver");

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return feedback
      .filter((f) => f.status === view)
      .filter((f) => !app || f.app === app)
      .filter((f) => !q || [f.message, f.email, f.screen, f.device, f.appVersion].some((v) => String(v ?? "").toLowerCase().includes(q)));
  }, [feedback, view, app, query]);

  async function run(id: number, work: () => Promise<string | void>) {
    setBusy(id);
    setError(null);
    setNotice(null);
    try {
      const message = await work();
      if (message) setNotice(message);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  const appCard = (label: string, items: AppFeedback[], Icon: typeof Car, tone: string) => {
    const waiting = items.filter((f) => f.status === "new").length;
    const version = latestVersion(items);
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <span className={cn("flex h-8 w-8 items-center justify-center rounded-lg", tone)}><Icon className="h-4 w-4" aria-hidden="true" /></span>
        </div>
        <p className="mt-2 text-3xl font-semibold tabular-nums text-slate-900">{items.length}</p>
        <p className="mt-1 text-xs text-slate-500">
          {items.length ? `${waiting} to look at${version ? ` · highest version: v${version}` : ""}` : "No feedback yet"}
        </p>
      </section>
    );
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-3">
        <section className={cn("rounded-2xl border p-5 shadow-sm", open.length ? "border-brand-orange-200 bg-brand-orange-50/60" : "border-slate-200 bg-white")}>
          <p className="text-sm font-medium text-slate-500">To look at</p>
          <p className="mt-2 text-3xl font-semibold tabular-nums text-slate-900">{open.length}</p>
          <p className="mt-1 text-xs text-slate-500">{oldest ? `Oldest sent ${ago(oldest.createdAt, now)}` : "All caught up"}</p>
        </section>
        {appCard("Traveller app", traveller, Smartphone, "bg-brand-blue-50 text-brand-blue-700")}
        {appCard("Driver app", driver, Car, "bg-brand-orange-50 text-brand-orange-800")}
      </div>

      {/* Status strip, also the filter */}
      <section aria-label="Feedback status" className="rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
        <div className="grid grid-cols-2 gap-1">
          {([
            { value: "new", label: "To look at", hint: "New reports from testers", dot: "bg-brand-orange-500" },
            { value: "done", label: "Done", hint: "Handled or turned into a task", dot: "bg-emerald-500" },
          ] as const).map((v) => {
            const count = feedback.filter((f) => f.status === v.value).length;
            const active = view === v.value;
            return (
              <button key={v.value} type="button" onClick={() => setView(v.value)} aria-pressed={active}
                className={cn("rounded-xl px-4 py-3 text-left transition-colors", active ? "bg-slate-900 text-white" : "hover:bg-slate-50")}>
                <span className={cn("flex items-center gap-2 text-xs font-semibold uppercase tracking-wider", active ? "text-white/70" : "text-slate-500")}>
                  <span className={cn("h-2 w-2 rounded-full", v.dot)} aria-hidden="true" />{v.label}
                </span>
                <span className={cn("mt-1 block text-2xl font-semibold tabular-nums", v.value === "new" && count > 0 && !active && "text-brand-orange-700")}>{count}</span>
                <span className={cn("block truncate text-xs", active ? "text-white/70" : "text-slate-500")}>{v.hint}</span>
              </button>
            );
          })}
        </div>
      </section>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="relative block flex-1">
          <span className="sr-only">Search feedback</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search message, tester, screen, phone or version"
            className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-brand-blue-500 focus:ring-2 focus:ring-brand-blue-100" />
        </label>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by app">
          <button type="button" onClick={() => setApp("")} className={pill(app === "")} aria-pressed={app === ""}>All apps</button>
          <button type="button" onClick={() => setApp("traveller")} className={pill(app === "traveller")} aria-pressed={app === "traveller"}><Smartphone className="h-3.5 w-3.5" aria-hidden="true" />Traveller</button>
          <button type="button" onClick={() => setApp("driver")} className={pill(app === "driver")} aria-pressed={app === "driver"}><Car className="h-3.5 w-3.5" aria-hidden="true" />Driver</button>
        </div>
      </div>

      {notice && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800">{notice}</p>}
      {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      {list.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 px-6 py-14 text-center">
          <MessageSquareWarning className="mx-auto h-7 w-7 text-slate-300" aria-hidden="true" />
          <p className="mt-2 text-sm font-semibold text-slate-800">
            {query || app ? "No feedback matches" : view === "new" ? "All caught up" : "Nothing marked done yet"}
          </p>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
            {query || app ? "Try another search or app." : "Testers send feedback from the Traveller app (Profile, Inbox) and the Driver app (menu). It lands here with their phone and app version."}
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {list.map((f) => {
            const isDriver = f.app === "driver";
            return (
              <li key={f.id} className="rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex gap-3 p-4 sm:p-5">
                  <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", isDriver ? "bg-brand-orange-50 text-brand-orange-800" : "bg-brand-blue-50 text-brand-blue-700")}>
                    {isDriver ? <Car className="h-5 w-5" aria-hidden="true" /> : <Smartphone className="h-5 w-5" aria-hidden="true" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-slate-500">
                      <span className="font-semibold text-slate-700">{f.email ?? "Unknown tester"}</span> · {ago(f.createdAt, now)} <span className="text-slate-400">({when(f.createdAt)})</span>
                    </p>
                    <p className="mt-1.5 whitespace-pre-wrap text-[15px] leading-7 text-slate-800">{f.message}</p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      <Chip>{isDriver ? "Driver app" : "Traveller app"}</Chip>
                      {f.screen && <Chip>Screen: {f.screen}</Chip>}
                      {f.appVersion && <Chip>v{f.appVersion}</Chip>}
                      {f.device && <Chip>{f.device}</Chip>}
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-4 py-3 sm:px-5">
                  {f.email && (
                    <a href={`mailto:${f.email}?subject=${encodeURIComponent("Your TransVista app feedback")}`} className={cn(secondaryBtn, "mr-auto")}>
                      <Mail className="h-4 w-4" aria-hidden="true" />Reply by email
                    </a>
                  )}
                  {f.status === "new" ? (
                    <>
                      <button type="button" disabled={busy === f.id} className={secondaryBtn}
                        onClick={() => run(f.id, async () => { unwrapActionResult(await setFeedbackStatus(f.id, "done")); return "Marked done."; })}>
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />Mark done
                      </button>
                      <button type="button" disabled={busy === f.id} className={primaryBtn}
                        onClick={() => run(f.id, async () => {
                          unwrapActionResult(await saveTask({
                            title: `Tester feedback: ${f.message.replace(/\s+/g, " ").slice(0, 120)}`,
                            details: `${f.message}\n\nFrom ${f.email ?? "a tester"} · ${isDriver ? "Driver app" : "Traveller app"}${f.screen ? ` · ${f.screen}` : ""}${f.appVersion ? ` · v${f.appVersion}` : ""}${f.device ? ` · ${f.device}` : ""}`,
                            department: "technology",
                            priority: "normal",
                            assignedTo: null,
                            dueAt: "",
                            bookingReference: "",
                          }));
                          unwrapActionResult(await setFeedbackStatus(f.id, "done"));
                          return "Task created in Tasks (Technology), and the feedback marked done.";
                        })}>
                        <ListPlus className="h-4 w-4" aria-hidden="true" />{busy === f.id ? "Working…" : "Make a task"}
                      </button>
                    </>
                  ) : (
                    <button type="button" disabled={busy === f.id} className={secondaryBtn}
                      onClick={() => run(f.id, async () => { unwrapActionResult(await setFeedbackStatus(f.id, "new")); return "Moved back to To look at."; })}>
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />Reopen
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-600">{children}</span>;
}
