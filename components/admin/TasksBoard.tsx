"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CalendarClock, Check, CheckCircle2, ClipboardCheck, Flag, MessageSquare, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { addTaskNote, clearEscalation, deleteTask, escalateTask, saveTask, setTaskStatus } from "@/app/actions/tasks";
import { unwrapActionResult } from "@/lib/actions/result";
import type { TaskRecord, TeamPerson } from "@/lib/dashboard/getTasks";
import { isOverdue, labelFor, TASK_DEPARTMENTS, TASK_PRIORITIES, TASK_STATUSES } from "@/lib/tasks/shared";
import { Avatar } from "@/components/admin/Avatar";
import { cn } from "@/lib/utils";

type View = "mine" | "delegated" | "all" | "escalated" | "done";
type Due = "" | "overdue" | "week" | "none";

const inputClass =
  "mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-brand-blue-500 focus:ring-2 focus:ring-brand-blue-100";
const primaryBtn =
  "inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-brand-blue-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-blue-700 disabled:cursor-not-allowed disabled:opacity-50";
const secondaryBtn =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50";
const pill = (active: boolean) =>
  cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors", active ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200");

const priorityStyle: Record<string, string> = {
  urgent: "bg-red-50 text-red-700 ring-red-200",
  high: "bg-brand-orange-50 text-brand-orange-800 ring-brand-orange-200",
  normal: "bg-slate-100 text-slate-600 ring-slate-200",
  low: "bg-slate-50 text-slate-500 ring-slate-200",
};

const statusStyle: Record<string, { dot: string; pill: string }> = {
  todo: { dot: "bg-slate-400", pill: "bg-slate-100 text-slate-700" },
  in_progress: { dot: "bg-brand-blue-500", pill: "bg-brand-blue-50 text-brand-blue-800" },
  blocked: { dot: "bg-amber-500", pill: "bg-amber-50 text-amber-800" },
  done: { dot: "bg-emerald-500", pill: "bg-emerald-50 text-emerald-700" },
};

const WEEK = 7 * 24 * 60 * 60 * 1000;

function dueLabel(task: TaskRecord, now: number) {
  if (!task.dueAt) return null;
  const date = new Date(task.dueAt);
  const text = date.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Accra" });
  if (isOverdue(task, now)) return `Overdue · ${text}`;
  const days = Math.floor((date.getTime() - now) / (24 * 60 * 60 * 1000));
  if (task.status !== "done" && days < 1) return `Due today`;
  if (task.status !== "done" && days < 2) return `Due tomorrow`;
  return `Due ${text}`;
}

function toDateInput(iso: string | null) {
  return iso ? new Date(iso).toISOString().slice(0, 10) : "";
}

type Draft = {
  id?: number;
  title: string;
  details: string;
  department: string;
  priority: string;
  assignedTo: string;
  dueDate: string;
  bookingReference: string;
};

export default function TasksBoard({
  tasks,
  people,
  meId,
  canSeeAll,
  canDecide,
  initialView,
}: {
  tasks: TaskRecord[];
  people: TeamPerson[];
  meId: string;
  /** COO / Super Admin: everyone's tasks. */
  canSeeAll: boolean;
  /** CEO / approver: can close escalations. */
  canDecide: boolean;
  initialView?: string;
}) {
  const router = useRouter();
  const [now] = useState(() => Date.now());

  const views = useMemo(() => {
    const open = tasks.filter((t) => t.status !== "done");
    const list: Array<{ value: View; label: string; count: number; hint: string; dot?: string; warn?: boolean }> = [
      { value: "mine", label: "My tasks", count: open.filter((t) => t.assignedTo === meId).length, hint: "Assigned to you", dot: "bg-brand-blue-500" },
      { value: "delegated", label: "Assigned by me", count: open.filter((t) => t.createdBy === meId && t.assignedTo !== meId).length, hint: "You're waiting on others", dot: "bg-violet-500" },
    ];
    if (canSeeAll) list.push({ value: "all", label: "Whole team", count: open.length, hint: "Every open task", dot: "bg-slate-400" });
    if (canSeeAll || canDecide) {
      const escalated = open.filter((t) => t.escalatedAt).length;
      list.push({ value: "escalated", label: "Escalated", count: escalated, hint: "Needs the CEO", dot: "bg-brand-orange-500", warn: escalated > 0 });
    }
    list.push({ value: "done", label: "Done", count: tasks.length - open.length, hint: "Finished", dot: "bg-emerald-500" });
    return list;
  }, [tasks, meId, canSeeAll, canDecide]);

  const [view, setView] = useState<View>(() => (views.some((v) => v.value === initialView) ? (initialView as View) : "mine"));
  const [department, setDepartment] = useState("");
  const [due, setDue] = useState<Due>("");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<number | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const personName = useCallback((id: string | null) => (id ? people.find((p) => p.id === id)?.name ?? "Former team member" : "Unassigned"), [people]);
  const person = (id: string | null) => (id ? people.find((p) => p.id === id) ?? null : null);

  const inView = useMemo(() => tasks.filter((t) => {
    if (view === "done") return t.status === "done";
    if (t.status === "done") return false;
    if (view === "mine") return t.assignedTo === meId;
    if (view === "delegated") return t.createdBy === meId && t.assignedTo !== meId;
    if (view === "escalated") return Boolean(t.escalatedAt);
    return true;
  }), [tasks, view, meId]);

  const overdueCount = inView.filter((t) => isOverdue(t, now)).length;

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rank = { urgent: 0, high: 1, normal: 2, low: 3 } as Record<string, number>;
    return inView
      .filter((t) => !department || t.department === department)
      .filter((t) => {
        if (!due) return true;
        if (due === "overdue") return isOverdue(t, now);
        if (due === "none") return !t.dueAt;
        return Boolean(t.dueAt) && new Date(t.dueAt as string).getTime() - now < WEEK;
      })
      .filter((t) => !q || `${t.title} ${t.details ?? ""} ${t.bookingReference ?? ""} ${personName(t.assignedTo)}`.toLowerCase().includes(q))
      .sort((a, b) => {
        if (view === "done") return (b.completedAt ?? "").localeCompare(a.completedAt ?? "");
        const overdue = Number(isOverdue(b, now)) - Number(isOverdue(a, now));
        if (overdue) return overdue;
        const dueOrder = (a.dueAt ?? "9999").localeCompare(b.dueAt ?? "9999");
        return dueOrder || rank[a.priority] - rank[b.priority];
      });
  }, [inView, department, due, query, view, now, personName]);

  const openTask = tasks.find((t) => t.id === openId) ?? null;
  const closeTask = useCallback(() => { setOpenId(null); setError(null); }, []);

  async function run<T>(work: () => Promise<T>, after?: (value: T) => void) {
    setBusy(true);
    setError(null);
    try {
      const value = await work();
      after?.(value);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  function newDraft(): Draft {
    return { title: "", details: "", department: "general", priority: "normal", assignedTo: meId, dueDate: "", bookingReference: "" };
  }

  function editDraft(task: TaskRecord): Draft {
    return {
      id: task.id,
      title: task.title,
      details: task.details ?? "",
      department: task.department,
      priority: task.priority,
      assignedTo: task.assignedTo ?? "",
      dueDate: toDateInput(task.dueAt),
      bookingReference: task.bookingReference ?? "",
    };
  }

  function submitDraft() {
    if (!draft) return;
    void run(
      async () => unwrapActionResult(await saveTask({
        id: draft.id,
        title: draft.title,
        details: draft.details,
        department: draft.department,
        priority: draft.priority,
        assignedTo: draft.assignedTo || null,
        // End of the chosen day in Ghana (UTC+0).
        dueAt: draft.dueDate ? `${draft.dueDate}T17:00:00Z` : "",
        bookingReference: draft.bookingReference,
      })),
      () => setDraft(null),
    );
  }

  const toggleDone = (task: TaskRecord) =>
    void run(async () => unwrapActionResult(await setTaskStatus(task.id, task.status === "done" ? "todo" : "done")));

  const filtersOn = Boolean(department || due || query);

  return (
    <div className="space-y-6">
      {/* Views, also the filter */}
      <section aria-label="Task views" className="rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
        <div className={cn("grid grid-cols-2 gap-1", views.length >= 5 ? "sm:grid-cols-3 lg:grid-cols-5" : views.length === 4 ? "sm:grid-cols-4" : "sm:grid-cols-3")}>
          {views.map((v) => (
            <button key={v.value} type="button" onClick={() => { setView(v.value); setDue(""); }} aria-pressed={view === v.value}
              className={cn("rounded-xl px-4 py-3 text-left transition-colors", view === v.value ? "bg-slate-900 text-white" : "hover:bg-slate-50")}>
              <span className={cn("flex items-center gap-2 text-xs font-semibold uppercase tracking-wider", view === v.value ? "text-white/70" : "text-slate-500")}>
                {v.dot && <span className={cn("h-2 w-2 rounded-full", v.dot)} aria-hidden="true" />}{v.label}
              </span>
              <span className={cn("mt-1 block text-2xl font-semibold tabular-nums", v.warn && view !== v.value && "text-brand-orange-700")}>{v.count}</span>
              <span className={cn("block truncate text-xs", view === v.value ? "text-white/70" : "text-slate-500")}>{v.hint}</span>
            </button>
          ))}
        </div>
      </section>

      {overdueCount > 0 && view !== "done" && due !== "overdue" && (
        <section className="flex flex-col gap-3 rounded-2xl border border-brand-orange-200 bg-brand-orange-50/60 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-brand-orange-600 shadow-sm"><CalendarClock className="h-5 w-5" aria-hidden="true" /></span>
            <div>
              <p className="text-sm font-semibold text-slate-900">{overdueCount} {overdueCount === 1 ? "task is" : "tasks are"} past {overdueCount === 1 ? "its" : "their"} due date</p>
              <p className="mt-0.5 text-sm text-slate-600">Finish them, move the date, or escalate if something is stuck.</p>
            </div>
          </div>
          <button type="button" onClick={() => setDue("overdue")} className="inline-flex h-9 shrink-0 items-center justify-center rounded-lg bg-brand-blue-600 px-3.5 text-sm font-semibold text-white transition-colors hover:bg-brand-blue-700">
            Show them
          </button>
        </section>
      )}

      {/* Toolbar */}
      <div className="space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <label className="relative block flex-1">
            <span className="sr-only">Search tasks</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by title, person or booking reference"
              className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-brand-blue-500 focus:ring-2 focus:ring-brand-blue-100" />
          </label>
          <div className="flex gap-2">
            <label className="flex-1 lg:w-52 lg:flex-none">
              <span className="sr-only">Department</span>
              <select value={department} onChange={(e) => setDepartment(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-brand-blue-500 focus:ring-2 focus:ring-brand-blue-100">
                <option value="">All departments</option>
                {TASK_DEPARTMENTS.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
              </select>
            </label>
            <button type="button" className={primaryBtn} onClick={() => { setError(null); setDraft(newDraft()); }}>
              <Plus className="h-4 w-4" aria-hidden="true" />New task
            </button>
          </div>
        </div>
        {view !== "done" && (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by due date">
            <button type="button" onClick={() => setDue("")} className={pill(due === "")} aria-pressed={due === ""}>Any date</button>
            <button type="button" onClick={() => setDue("overdue")} className={pill(due === "overdue")} aria-pressed={due === "overdue"}>Overdue {overdueCount}</button>
            <button type="button" onClick={() => setDue("week")} className={pill(due === "week")} aria-pressed={due === "week"}>Due within 7 days</button>
            <button type="button" onClick={() => setDue("none")} className={pill(due === "none")} aria-pressed={due === "none"}>No due date</button>
          </div>
        )}
      </div>

      {error && !draft && !openTask && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      {/* Tasks */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 sm:px-5">
          <p className="text-sm font-semibold text-slate-900">{views.find((v) => v.value === view)?.label}</p>
          <p className="text-xs text-slate-500">{visible.length} {visible.length === 1 ? "task" : "tasks"}</p>
        </div>
        {visible.length ? (
          <ul className="divide-y divide-slate-100">
            {visible.map((task) => {
              const assignee = person(task.assignedTo);
              const dueText = dueLabel(task, now);
              const overdue = isOverdue(task, now);
              const done = task.status === "done";
              return (
                <li key={task.id} className="flex items-start gap-3 px-4 py-3.5 transition-colors hover:bg-slate-50 sm:items-center sm:px-5">
                  <button type="button" disabled={busy} onClick={() => toggleDone(task)}
                    aria-label={done ? `Mark "${task.title}" as not done` : `Mark "${task.title}" as done`} title={done ? "Mark as not done" : "Mark as done"}
                    className={cn("mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors disabled:opacity-50 sm:mt-0",
                      done ? "border-emerald-500 bg-emerald-500 text-white" : "border-slate-300 text-transparent hover:border-emerald-500 hover:text-emerald-500")}>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button type="button" onClick={() => { setError(null); setOpenId(task.id); }} className="flex min-w-0 flex-1 flex-col gap-2 text-left sm:flex-row sm:items-center">
                    <span className="min-w-0 flex-1">
                      <span className={cn("block text-sm font-semibold", done ? "text-slate-500 line-through" : "text-slate-900")}>{task.title}</span>
                      <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                        {(task.priority === "urgent" || task.priority === "high") && !done && (
                          <span className={cn("rounded-full px-2 py-0.5 font-medium ring-1 ring-inset", priorityStyle[task.priority])}>{labelFor(TASK_PRIORITIES, task.priority)}</span>
                        )}
                        <span>{labelFor(TASK_DEPARTMENTS, task.department)}</span>
                        {dueText && !done && <span className={cn("inline-flex items-center gap-1", overdue && "font-semibold text-red-600")}><CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />{dueText}</span>}
                        {task.bookingReference && <span>{task.bookingReference}</span>}
                        {task.escalatedAt && !done && <span className="inline-flex items-center gap-1 font-semibold text-brand-orange-800"><Flag className="h-3.5 w-3.5" aria-hidden="true" />Escalated</span>}
                        {task.notes.length > 0 && <span className="inline-flex items-center gap-1"><MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />{task.notes.length}</span>}
                      </span>
                    </span>
                    <span className="flex items-center gap-3 sm:shrink-0">
                      {!done && task.status !== "todo" && (
                        <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium", statusStyle[task.status].pill)}>
                          <span className={cn("h-1.5 w-1.5 rounded-full", statusStyle[task.status].dot)} aria-hidden="true" />{labelFor(TASK_STATUSES, task.status)}
                        </span>
                      )}
                      <span className="flex min-w-0 items-center gap-2 text-xs text-slate-600 sm:w-36">
                        {assignee ? <Avatar name={assignee.name} path={assignee.avatarPath} size="sm" /> : <span className="h-7 w-7 shrink-0 rounded-full border border-dashed border-slate-300" aria-hidden="true" />}
                        <span className="truncate">{task.assignedTo === meId ? "You" : personName(task.assignedTo)}</span>
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="px-6 py-14 text-center">
            {view === "done" ? <CheckCircle2 className="mx-auto h-7 w-7 text-slate-300" aria-hidden="true" /> : <ClipboardCheck className="mx-auto h-7 w-7 text-slate-300" aria-hidden="true" />}
            <p className="mt-2 text-sm font-semibold text-slate-800">
              {filtersOn ? "No tasks match" : view === "mine" ? "Nothing on your list" : view === "escalated" ? "No escalations" : view === "done" ? "Nothing finished yet" : "No tasks here"}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              {filtersOn ? "Try another filter." : view === "mine" ? "Tasks assigned to you show up here. Create one to plan your own work." : view === "escalated" ? "When someone is stuck and escalates a task, it shows here." : "Try another view."}
            </p>
            {filtersOn ? (
              <button type="button" onClick={() => { setDepartment(""); setDue(""); setQuery(""); }} className={cn(secondaryBtn, "mt-4")}>
                <X className="h-4 w-4" aria-hidden="true" />Clear filters
              </button>
            ) : view === "mine" && (
              <button type="button" onClick={() => { setError(null); setDraft(newDraft()); }} className={cn(primaryBtn, "mt-4")}>
                <Plus className="h-4 w-4" aria-hidden="true" />New task
              </button>
            )}
          </div>
        )}
      </section>

      {/* New / edit task */}
      {draft && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="task-form-title">
          <div className="max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white shadow-xl sm:max-w-lg sm:rounded-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-4">
              <h2 id="task-form-title" className="text-lg font-semibold text-slate-900">{draft.id ? "Edit task" : "New task"}</h2>
              <button type="button" onClick={() => setDraft(null)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100" aria-label="Close"><X className="h-5 w-5" /></button>
            </div>
            <div className="space-y-4 px-6 py-5">
              <label className="block text-sm font-medium text-slate-700">What needs doing?
                <input autoFocus value={draft.title} maxLength={160} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="e.g. Confirm bus for the Volta trip" className={inputClass} />
              </label>
              <label className="block text-sm font-medium text-slate-700">Details <span className="font-normal text-slate-400">(optional)</span>
                <textarea rows={3} value={draft.details} maxLength={4000} onChange={(e) => setDraft({ ...draft, details: e.target.value })} className={inputClass} />
              </label>
              <div>
                <p className="text-sm font-medium text-slate-700">Priority</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5" role="group" aria-label="Priority">
                  {TASK_PRIORITIES.map((p) => (
                    <button key={p.value} type="button" onClick={() => setDraft({ ...draft, priority: p.value })} className={pill(draft.priority === p.value)} aria-pressed={draft.priority === p.value}>{p.label}</button>
                  ))}
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm font-medium text-slate-700">Assign to
                  <select value={draft.assignedTo} onChange={(e) => setDraft({ ...draft, assignedTo: e.target.value })} className={inputClass}>
                    <option value="">Unassigned</option>
                    {people.map((p) => <option key={p.id} value={p.id}>{p.id === meId ? `${p.name} (you)` : p.name}</option>)}
                  </select>
                </label>
                <label className="block text-sm font-medium text-slate-700">Due date
                  <input type="date" value={draft.dueDate} onChange={(e) => setDraft({ ...draft, dueDate: e.target.value })} className={inputClass} />
                </label>
                <label className="block text-sm font-medium text-slate-700">Department
                  <select value={draft.department} onChange={(e) => setDraft({ ...draft, department: e.target.value })} className={inputClass}>
                    {TASK_DEPARTMENTS.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
                  </select>
                </label>
                <label className="block text-sm font-medium text-slate-700">Booking reference <span className="font-normal text-slate-400">(optional)</span>
                  <input value={draft.bookingReference} maxLength={40} onChange={(e) => setDraft({ ...draft, bookingReference: e.target.value })} placeholder="e.g. TV-2026-0142" className={inputClass} />
                </label>
              </div>
              {draft.assignedTo && draft.assignedTo !== meId && !canSeeAll && (
                <p className="text-xs text-slate-500">Both you and {personName(draft.assignedTo)} will be able to see and update this task.</p>
              )}
              {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50 px-6 py-4">
              <button type="button" className={cn(secondaryBtn, "h-10 px-4")} onClick={() => setDraft(null)}>Cancel</button>
              <button type="button" className={primaryBtn} disabled={busy || draft.title.trim().length < 3} onClick={submitDraft}>
                {busy ? "Saving…" : draft.id ? "Save changes" : "Create task"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Task details */}
      {openTask && !draft && (
        <Sheet title={openTask.title} eyebrow={`${labelFor(TASK_DEPARTMENTS, openTask.department)} · ${labelFor(TASK_PRIORITIES, openTask.priority)} priority`} onClose={closeTask}>
          <TaskDetail
            key={openTask.id}
            task={openTask}
            meId={meId}
            now={now}
            canSeeAll={canSeeAll}
            canDecide={canDecide}
            personName={personName}
            busy={busy}
            error={error}
            onEdit={() => { setError(null); setDraft(editDraft(openTask)); }}
            onStatus={(status) => void run(async () => unwrapActionResult(await setTaskStatus(openTask.id, status)))}
            onNote={(body, done) => void run(async () => unwrapActionResult(await addTaskNote(openTask.id, body)), done)}
            onEscalate={(reason, done) => void run(async () => unwrapActionResult(await escalateTask(openTask.id, reason)), done)}
            onClearEscalation={() => void run(async () => unwrapActionResult(await clearEscalation(openTask.id)))}
            onDelete={() => void run(async () => unwrapActionResult(await deleteTask(openTask.id)), () => setOpenId(null))}
          />
        </Sheet>
      )}
    </div>
  );
}

function Sheet({ title, eyebrow, onClose, children }: { title: string; eyebrow: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = overflow; };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-slate-950/40 backdrop-blur-[2px]" />
      <div className="relative flex h-full w-full max-w-xl flex-col bg-slate-50 shadow-2xl">
        <header className="flex items-start justify-between gap-4 border-b border-slate-200 bg-white px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{eyebrow}</p>
            <h2 className="mt-0.5 text-lg font-semibold text-slate-900">{title}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"><X className="h-5 w-5" /></button>
        </header>
        <div className="flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

function TaskDetail({
  task, meId, now, canSeeAll, canDecide, personName, busy, error, onEdit, onStatus, onNote, onEscalate, onClearEscalation, onDelete,
}: {
  task: TaskRecord;
  meId: string;
  now: number;
  canSeeAll: boolean;
  canDecide: boolean;
  personName: (id: string | null) => string;
  busy: boolean;
  error: string | null;
  onEdit: () => void;
  onStatus: (status: string) => void;
  onNote: (body: string, done: () => void) => void;
  onEscalate: (reason: string, done: () => void) => void;
  onClearEscalation: () => void;
  onDelete: () => void;
}) {
  const [note, setNote] = useState("");
  const [escalating, setEscalating] = useState(false);
  const [reason, setReason] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const canDelete = canSeeAll || task.createdBy === meId;
  const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Accra" });
  const overdue = isOverdue(task, now);

  return (
    <div className="space-y-4 p-5 sm:p-6">
      {task.escalatedAt && (
        <section className="rounded-2xl border border-brand-orange-200 bg-brand-orange-50/60 p-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-slate-900"><Flag className="h-4 w-4 text-brand-orange-600" aria-hidden="true" />Escalated to the CEO · {when(task.escalatedAt)}</p>
          {task.escalationNote && <p className="mt-1 text-sm text-slate-700">{task.escalationNote}</p>}
          {canDecide && (
            <button type="button" disabled={busy} onClick={onClearEscalation} className={cn(secondaryBtn, "mt-3")}>
              <Check className="h-4 w-4" aria-hidden="true" />Mark as handled
            </button>
          )}
        </section>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Status">
          {TASK_STATUSES.map((s) => (
            <button key={s.value} type="button" disabled={busy || task.status === s.value} onClick={() => onStatus(s.value)} aria-pressed={task.status === s.value}
              className={cn(pill(task.status === s.value), "disabled:cursor-default")}>
              <span className={cn("h-1.5 w-1.5 rounded-full", statusStyle[s.value].dot)} aria-hidden="true" />{s.label}
            </button>
          ))}
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-4 text-sm">
          <div><dt className="text-xs text-slate-500">Assigned to</dt><dd className="mt-0.5 font-medium text-slate-900">{task.assignedTo === meId ? "You" : personName(task.assignedTo)}</dd></div>
          <div><dt className="text-xs text-slate-500">Created by</dt><dd className="mt-0.5 font-medium text-slate-900">{task.createdBy === meId ? "You" : personName(task.createdBy)}</dd></div>
          <div><dt className="text-xs text-slate-500">Due</dt><dd className={cn("mt-0.5 font-medium", overdue ? "text-red-600" : "text-slate-900")}>{task.dueAt ? `${new Date(task.dueAt).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Accra" })}${overdue ? " (overdue)" : ""}` : "No due date"}</dd></div>
          <div><dt className="text-xs text-slate-500">Booking</dt><dd className="mt-0.5 font-medium text-slate-900">{task.bookingReference || "None"}</dd></div>
        </dl>
        {task.details && <p className="mt-4 whitespace-pre-wrap rounded-xl bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-700">{task.details}</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" className={secondaryBtn} onClick={onEdit}><Pencil className="h-4 w-4" aria-hidden="true" />Edit</button>
          {!task.escalatedAt && task.status !== "done" && (
            <button type="button" className={secondaryBtn} onClick={() => setEscalating((v) => !v)} aria-expanded={escalating}>
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />Escalate to CEO
            </button>
          )}
        </div>
        {escalating && (
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <label className="block text-sm font-medium text-slate-700">Why does this need the CEO?
              <textarea rows={2} value={reason} maxLength={1000} onChange={(e) => setReason(e.target.value)} className={inputClass} placeholder="e.g. Supplier wants payment upfront and it's over budget" />
            </label>
            <div className="mt-3 flex justify-end gap-2">
              <button type="button" className={secondaryBtn} onClick={() => setEscalating(false)}>Cancel</button>
              <button type="button" className={cn(primaryBtn, "h-9")} disabled={busy || reason.trim().length < 5} onClick={() => onEscalate(reason, () => { setEscalating(false); setReason(""); })}>Escalate</button>
            </div>
          </div>
        )}
      </section>

      {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="text-sm font-semibold text-slate-900">Updates</h3>
        {task.notes.length ? (
          <ol className="mt-3 space-y-3">
            {task.notes.map((n) => (
              <li key={n.id} className="border-l-2 border-slate-200 pl-3">
                <p className="text-xs text-slate-500"><span className="font-semibold text-slate-700">{n.authorId === meId ? "You" : personName(n.authorId)}</span> · {when(n.createdAt)}</p>
                <p className="mt-0.5 whitespace-pre-wrap text-sm text-slate-700">{n.body}</p>
              </li>
            ))}
          </ol>
        ) : <p className="mt-2 text-sm text-slate-500">No updates yet. Post one so others know where it stands.</p>}
        <label className="mt-4 block"><span className="sr-only">Add an update</span>
          <textarea rows={2} value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} placeholder="Add a progress update…" className={inputClass} />
        </label>
        <div className="mt-2 flex justify-end">
          <button type="button" className={cn(primaryBtn, "h-9")} disabled={busy || !note.trim()} onClick={() => onNote(note, () => setNote(""))}>Post update</button>
        </div>
      </section>

      {canDelete && (
        <section className="rounded-2xl border border-red-200 bg-white p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-red-700">Delete task</h3>
          <p className="mt-1 text-sm text-slate-600">Removes the task and its updates for good. This can&apos;t be undone.</p>
          {confirmDelete ? (
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" disabled={busy} onClick={onDelete}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-red-600 px-3.5 text-sm font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-50">
                <Trash2 className="h-4 w-4" aria-hidden="true" />{busy ? "Deleting…" : "Yes, delete for good"}
              </button>
              <button type="button" disabled={busy} onClick={() => setConfirmDelete(false)} className={secondaryBtn}>Cancel</button>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirmDelete(true)}
              className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 text-sm font-medium text-red-700 transition-colors hover:bg-red-50">
              <Trash2 className="h-4 w-4" aria-hidden="true" />Delete task…
            </button>
          )}
        </section>
      )}
    </div>
  );
}
