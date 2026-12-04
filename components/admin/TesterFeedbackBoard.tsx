"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Car, CheckCircle2, ListPlus, MessageSquareWarning, RotateCcw, Smartphone } from "lucide-react";
import { setFeedbackStatus } from "@/app/actions/app-feedback";
import { saveTask } from "@/app/actions/tasks";
import { unwrapActionResult } from "@/lib/actions/result";
import type { AppFeedback } from "@/lib/dashboard/getAppFeedback";
import { buttonClass, Card, EmptyState } from "@/components/admin/ui";
import { cn } from "@/lib/utils";

function when(iso: string) {
  return new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Accra" });
}

export default function TesterFeedbackBoard({ feedback }: { feedback: AppFeedback[] }) {
  const router = useRouter();
  const [view, setView] = useState<"new" | "done">("new");
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const list = feedback.filter((f) => f.status === view);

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

  return (
    <div className="space-y-4">
      <div className="flex gap-1 border-b border-slate-200" role="tablist" aria-label="Feedback views">
        {(["new", "done"] as const).map((v) => (
          <button
            key={v}
            type="button"
            role="tab"
            aria-selected={view === v}
            onClick={() => setView(v)}
            className={cn("-mb-px border-b-2 px-3 py-2 text-sm font-medium", view === v ? "border-brand-blue-600 text-brand-blue-700" : "border-transparent text-slate-500 hover:text-slate-800")}
          >
            {v === "new" ? "To look at" : "Done"}
            <span className="ml-1.5 rounded-full bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">{feedback.filter((f) => f.status === v).length}</span>
          </button>
        ))}
      </div>

      {notice && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</p>}
      {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <Card bodyClassName="divide-y divide-slate-100">
        {list.length ? (
          <ul className="divide-y divide-slate-100">
            {list.map((f) => (
              <li key={f.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start">
                <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", f.app === "driver" ? "bg-brand-orange-50 text-brand-orange-800" : "bg-brand-blue-50 text-brand-blue-700")}>
                  {f.app === "driver" ? <Car className="h-5 w-5" aria-hidden="true" /> : <Smartphone className="h-5 w-5" aria-hidden="true" />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="whitespace-pre-wrap text-sm leading-6 text-slate-800">{f.message}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {f.app === "driver" ? "Driver app" : "Traveller app"}
                    {f.screen ? ` · ${f.screen}` : ""}
                    {f.appVersion ? ` · v${f.appVersion}` : ""}
                    {f.device ? ` · ${f.device}` : ""}
                  </p>
                  <p className="text-xs text-slate-500">{f.email ?? "Unknown sender"} · {when(f.createdAt)}</p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  {f.status === "new" && (
                    <button
                      type="button"
                      disabled={busy === f.id}
                      className={buttonClass("secondary", "px-3 py-1.5")}
                      onClick={() => run(f.id, async () => {
                        unwrapActionResult(await saveTask({
                          title: `Tester feedback: ${f.message.replace(/\s+/g, " ").slice(0, 120)}`,
                          details: `${f.message}\n\nFrom ${f.email ?? "a tester"} · ${f.app === "driver" ? "Driver app" : "Traveller app"}${f.screen ? ` · ${f.screen}` : ""}${f.appVersion ? ` · v${f.appVersion}` : ""}${f.device ? ` · ${f.device}` : ""}`,
                          department: "technology",
                          priority: "normal",
                          assignedTo: null,
                          dueAt: "",
                          bookingReference: "",
                        }));
                        unwrapActionResult(await setFeedbackStatus(f.id, "done"));
                        return "Task created in Tasks, and the feedback marked done.";
                      })}
                    >
                      <ListPlus className="h-4 w-4" aria-hidden="true" />Make a task
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy === f.id}
                    className={buttonClass(f.status === "new" ? "primary" : "ghost", "px-3 py-1.5")}
                    onClick={() => run(f.id, async () => { unwrapActionResult(await setFeedbackStatus(f.id, f.status === "new" ? "done" : "new")); })}
                  >
                    {f.status === "new" ? <><CheckCircle2 className="h-4 w-4" aria-hidden="true" />Done</> : <><RotateCcw className="h-4 w-4" aria-hidden="true" />Reopen</>}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            icon={MessageSquareWarning}
            title={view === "new" ? "Nothing to look at" : "Nothing marked done yet"}
            description="Testers send feedback from the Traveller app (Profile, Inbox) and the Driver app (menu). It lands here with their phone and app version."
          />
        )}
      </Card>
    </div>
  );
}
