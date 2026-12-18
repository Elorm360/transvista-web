"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock3, Inbox, Plus, Search, Stamp, X, XCircle } from "lucide-react";
import { cancelApproval, decideApproval, submitApproval } from "@/app/actions/approvals";
import { unwrapActionResult } from "@/lib/actions/result";
import type { ApprovalRecord } from "@/lib/dashboard/getApprovals";
import type { TeamPerson } from "@/lib/dashboard/getTasks";
import { APPROVAL_KINDS, CURRENCIES, labelFor } from "@/lib/tasks/shared";
import { Avatar } from "@/components/admin/Avatar";
import { cn } from "@/lib/utils";

type View = "needs" | "mine" | "approved" | "rejected" | "all";

const inputClass =
  "mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-brand-blue-500 focus:ring-2 focus:ring-brand-blue-100";
const primaryBtn =
  "inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-brand-blue-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-blue-700 disabled:cursor-not-allowed disabled:opacity-50";
const secondaryBtn =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50";
const pill = (active: boolean) =>
  cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors", active ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200");

const statusStyle: Record<string, { pill: string; label: string }> = {
  pending: { pill: "bg-amber-50 text-amber-800 ring-amber-200", label: "Waiting" },
  approved: { pill: "bg-emerald-50 text-emerald-800 ring-emerald-200", label: "Approved" },
  rejected: { pill: "bg-red-50 text-red-700 ring-red-200", label: "Not approved" },
  cancelled: { pill: "bg-slate-100 text-slate-600 ring-slate-200", label: "Cancelled" },
};

const kindStyle: Record<string, string> = {
  expense: "bg-brand-blue-50 text-brand-blue-700",
  operational: "bg-violet-50 text-violet-700",
  other: "bg-slate-100 text-slate-700",
  payment_correction: "bg-brand-orange-50 text-brand-orange-800",
};

function money(amount: number | null, currency: string | null) {
  if (amount === null) return null;
  try {
    return new Intl.NumberFormat("en-GH", { style: "currency", currency: currency ?? "GHS", maximumFractionDigits: 2 }).format(amount);
  } catch {
    return `${currency ?? ""} ${amount.toFixed(2)}`;
  }
}

/** "GHS 1,200 · USD 50" for a set of requests (currencies are never added together). */
function totals(list: ApprovalRecord[]) {
  const byCurrency = new Map<string, number>();
  for (const r of list) if (r.amount !== null) byCurrency.set(r.currency ?? "GHS", (byCurrency.get(r.currency ?? "GHS") ?? 0) + r.amount);
  return [...byCurrency.entries()].map(([c, a]) => money(a, c)).join(" · ");
}

const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Accra" });

function waitingFor(iso: string, now: number) {
  const hours = Math.floor((now - new Date(iso).getTime()) / 3_600_000);
  if (hours < 1) return "just now";
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"}`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"}`;
}

export default function ApprovalsPanel({
  requests,
  people,
  meId,
  canDecide,
}: {
  requests: ApprovalRecord[];
  people: TeamPerson[];
  meId: string;
  canDecide: boolean;
}) {
  const router = useRouter();
  const [now] = useState(() => Date.now());
  const [form, setForm] = useState<{ kind: string; title: string; details: string; amount: string; currency: string } | null>(null);
  const [deciding, setDeciding] = useState<{ id: number; decision: "approve" | "reject" } | null>(null);
  const [cancelling, setCancelling] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [kind, setKind] = useState("");
  const [query, setQuery] = useState("");

  const person = (id: string | null) => (id ? people.find((p) => p.id === id) ?? null : null);
  const name = (id: string | null) => (id === meId ? "You" : person(id)?.name ?? "Former team member");

  const needs = requests.filter((r) => r.status === "pending" && r.requestedBy !== meId);
  const mine = requests.filter((r) => r.requestedBy === meId);
  const monthStart = new Date(now);
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);
  const approvedThisMonth = requests.filter((r) => r.status === "approved" && r.decidedAt && new Date(r.decidedAt) >= monthStart);

  const views: Array<{ value: View; label: string; count: number; hint: string; dot: string; warn?: boolean }> = canDecide
    ? [
        { value: "needs", label: "Needs you", count: needs.length, hint: "Waiting for your decision", dot: "bg-brand-orange-500", warn: needs.length > 0 },
        { value: "mine", label: "My requests", count: mine.length, hint: "You asked for these", dot: "bg-brand-blue-500" },
        { value: "approved", label: "Approved", count: requests.filter((r) => r.status === "approved").length, hint: "Signed off", dot: "bg-emerald-500" },
        { value: "rejected", label: "Not approved", count: requests.filter((r) => r.status === "rejected" || r.status === "cancelled").length, hint: "Rejected or cancelled", dot: "bg-slate-400" },
      ]
    : [
        { value: "all", label: "All my requests", count: mine.length, hint: "Everything you've asked", dot: "bg-brand-blue-500" },
        { value: "needs", label: "Waiting", count: mine.filter((r) => r.status === "pending").length, hint: "With the CEO", dot: "bg-amber-500" },
        { value: "approved", label: "Approved", count: mine.filter((r) => r.status === "approved").length, hint: "Go ahead", dot: "bg-emerald-500" },
        { value: "rejected", label: "Not approved", count: mine.filter((r) => r.status === "rejected" || r.status === "cancelled").length, hint: "Rejected or cancelled", dot: "bg-slate-400" },
      ];
  const [view, setView] = useState<View>(canDecide ? (needs.length ? "needs" : "mine") : "all");

  const visible = useMemo(() => {
    const scope = canDecide ? requests : requests.filter((r) => r.requestedBy === meId);
    const q = query.trim().toLowerCase();
    return scope
      .filter((r) => {
        if (view === "needs") return r.status === "pending" && (canDecide ? r.requestedBy !== meId : true);
        if (view === "mine") return r.requestedBy === meId;
        if (view === "approved") return r.status === "approved";
        if (view === "rejected") return r.status === "rejected" || r.status === "cancelled";
        return true;
      })
      .filter((r) => !kind || r.kind === kind)
      .filter((r) => !q || `${r.title} ${r.details ?? ""} ${person(r.requestedBy)?.name ?? ""}`.toLowerCase().includes(q))
      .sort((a, b) => (view === "needs" ? a.createdAt.localeCompare(b.createdAt) : b.createdAt.localeCompare(a.createdAt)));
    // person() only reads people.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requests, view, kind, query, canDecide, meId, people]);

  async function run(work: () => Promise<string | void>) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const message = await work();
      if (message) setNotice(message);
      router.refresh();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  const oldest = needs.length ? needs.reduce((a, b) => (a.createdAt < b.createdAt ? a : b)) : null;
  const openForm = () => { setError(null); setForm({ kind: "expense", title: "", details: "", amount: "", currency: "GHS" }); };

  return (
    <div className="space-y-6">
      {/* At a glance */}
      <div className="grid gap-4 md:grid-cols-3">
        {canDecide ? (
          <>
            <Summary label="Waiting for you" value={String(needs.length)} sub={needs.length ? totals(needs) || "No amounts" : "All caught up"} warn={needs.length > 0} />
            <Summary label="Approved this month" value={String(approvedThisMonth.length)} sub={totals(approvedThisMonth) || "Nothing spent through approvals"} />
          </>
        ) : (
          <>
            <Summary label="Waiting for the CEO" value={String(mine.filter((r) => r.status === "pending").length)} sub={totals(mine.filter((r) => r.status === "pending")) || "Nothing waiting"} />
            <Summary label="Approved for you" value={String(mine.filter((r) => r.status === "approved").length)} sub={totals(mine.filter((r) => r.status === "approved")) || "Nothing approved yet"} />
          </>
        )}
        <section className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div>
            <p className="text-sm font-medium text-slate-500">Need a sign-off?</p>
            <p className="mt-1 text-sm text-slate-600">Ask before spending money or making a big decision. {canDecide ? "You can't approve your own requests." : "The CEO is notified straight away."}</p>
          </div>
          <button type="button" className={cn(primaryBtn, "mt-3 self-start")} onClick={openForm}>
            <Plus className="h-4 w-4" aria-hidden="true" />New request
          </button>
        </section>
      </div>

      {canDecide && oldest && view !== "needs" && (
        <section className="flex flex-col gap-3 rounded-2xl border border-brand-orange-200 bg-brand-orange-50/60 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-brand-orange-600 shadow-sm"><Stamp className="h-5 w-5" aria-hidden="true" /></span>
            <div>
              <p className="text-sm font-semibold text-slate-900">{needs.length} {needs.length === 1 ? "request needs" : "requests need"} your decision</p>
              <p className="mt-0.5 text-sm text-slate-600">The oldest has been waiting {waitingFor(oldest.createdAt, now)}. The team can&apos;t go ahead until you decide.</p>
            </div>
          </div>
          <button type="button" onClick={() => setView("needs")} className="inline-flex h-9 shrink-0 items-center justify-center rounded-lg bg-brand-blue-600 px-3.5 text-sm font-semibold text-white transition-colors hover:bg-brand-blue-700">
            Decide now
          </button>
        </section>
      )}

      {/* Views, also the filter */}
      <section aria-label="Approval views" className="rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
        <div className="grid grid-cols-2 gap-1 sm:grid-cols-4">
          {views.map((v) => (
            <button key={v.value} type="button" onClick={() => setView(v.value)} aria-pressed={view === v.value}
              className={cn("rounded-xl px-4 py-3 text-left transition-colors", view === v.value ? "bg-slate-900 text-white" : "hover:bg-slate-50")}>
              <span className={cn("flex items-center gap-2 text-xs font-semibold uppercase tracking-wider", view === v.value ? "text-white/70" : "text-slate-500")}>
                <span className={cn("h-2 w-2 rounded-full", v.dot)} aria-hidden="true" />{v.label}
              </span>
              <span className={cn("mt-1 block text-2xl font-semibold tabular-nums", v.warn && view !== v.value && "text-brand-orange-700")}>{v.count}</span>
              <span className={cn("block truncate text-xs", view === v.value ? "text-white/70" : "text-slate-500")}>{v.hint}</span>
            </button>
          ))}
        </div>
      </section>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <label className="relative block flex-1">
          <span className="sr-only">Search requests</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search title, details or person"
            className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-brand-blue-500 focus:ring-2 focus:ring-brand-blue-100" />
        </label>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by type">
          <button type="button" onClick={() => setKind("")} className={pill(kind === "")} aria-pressed={kind === ""}>All types</button>
          {APPROVAL_KINDS.map((k) => (
            <button key={k.value} type="button" onClick={() => setKind(k.value)} className={pill(kind === k.value)} aria-pressed={kind === k.value}>{k.label}</button>
          ))}
        </div>
      </div>

      {notice && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800">{notice}</p>}
      {error && !form && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      {visible.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 px-6 py-14 text-center">
          {view === "needs" ? <Stamp className="mx-auto h-7 w-7 text-slate-300" aria-hidden="true" /> : <Inbox className="mx-auto h-7 w-7 text-slate-300" aria-hidden="true" />}
          <p className="mt-2 text-sm font-semibold text-slate-800">
            {query || kind ? "No requests match" : view === "needs" ? (canDecide ? "All caught up" : "Nothing waiting") : view === "mine" || view === "all" ? "No requests yet" : "Nothing here yet"}
          </p>
          <p className="mt-1 text-sm text-slate-500">
            {query || kind ? "Try another search or type." : view === "needs" && canDecide ? "New requests from the team will appear here." : "Use New request to ask for approval of an expense or a decision."}
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {visible.map((r) => {
            const requester = person(r.requestedBy);
            const amount = money(r.amount, r.currency);
            const decideHere = canDecide && r.status === "pending" && r.requestedBy !== meId;
            const cancelHere = r.status === "pending" && r.requestedBy === meId;
            const isDeciding = deciding?.id === r.id;
            return (
              <li key={r.id} className={cn("rounded-2xl border bg-white shadow-sm", decideHere ? "border-brand-orange-200" : "border-slate-200")}>
                <div className="p-4 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      {requester ? <Avatar name={requester.name} path={requester.avatarPath} size="md" /> : <span className="h-9 w-9 shrink-0 rounded-full bg-slate-100" aria-hidden="true" />}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", kindStyle[r.kind] ?? kindStyle.other)}>{labelFor(APPROVAL_KINDS, r.kind)}</span>
                          <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset", statusStyle[r.status].pill)}>{statusStyle[r.status].label}</span>
                          {r.kind === "payment_correction" && r.executedAt && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800">Applied to the booking</span>}
                        </div>
                        <p className="mt-1.5 font-semibold text-slate-900">{r.title}</p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {name(r.requestedBy)} · {when(r.createdAt)}
                          {r.status === "pending" && <span className="inline-flex items-center gap-1"> · <Clock3 className="h-3 w-3" aria-hidden="true" />waiting {waitingFor(r.createdAt, now)}</span>}
                        </p>
                      </div>
                    </div>
                    {amount && <p className="text-xl font-semibold tabular-nums text-slate-900">{amount}</p>}
                  </div>
                  {r.details && <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-700">{r.details}</p>}
                  {r.decidedAt && r.status !== "cancelled" && (
                    <div className={cn("mt-3 rounded-xl px-3.5 py-2.5 text-sm", r.status === "approved" ? "bg-emerald-50/70 text-emerald-900" : "bg-red-50/70 text-red-900")}>
                      <span className="font-semibold">{r.status === "approved" ? "Approved" : "Not approved"} by {name(r.decidedBy)}</span> · {when(r.decidedAt)}
                      {r.decisionNote && <p className="mt-0.5 whitespace-pre-wrap">{r.decisionNote}</p>}
                    </div>
                  )}
                </div>

                {(decideHere || cancelHere) && (
                  <div className="border-t border-slate-100 bg-slate-50/60 px-4 py-3 sm:px-5">
                    {decideHere && isDeciding ? (
                      <div>
                        <label className="block text-sm font-medium text-slate-700">
                          {deciding.decision === "approve" ? "Note for them (optional)" : "Why not? They'll see this."}
                          <textarea rows={2} value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} autoFocus className={inputClass}
                            placeholder={deciding.decision === "approve" ? "e.g. Approved, keep the receipt" : "e.g. Too high, get a second quote first"} />
                        </label>
                        {r.kind === "payment_correction" && deciding.decision === "approve" && (
                          <p className="mt-2 text-xs text-slate-500">Approving applies the correction to the booking&apos;s payment total straight away.</p>
                        )}
                        <div className="mt-3 flex flex-wrap justify-end gap-2">
                          <button type="button" className={secondaryBtn} onClick={() => setDeciding(null)}>Back</button>
                          <button
                            type="button"
                            disabled={busy || (deciding.decision === "reject" && note.trim().length < 3)}
                            className={deciding.decision === "approve"
                              ? "inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
                              : "inline-flex h-9 items-center gap-1.5 rounded-lg bg-red-600 px-3.5 text-sm font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-50"}
                            onClick={async () => {
                              const ok = await run(async () => unwrapActionResult(await decideApproval(r.id, deciding.decision, note)).message);
                              if (ok) { setDeciding(null); setNote(""); }
                            }}
                          >
                            {busy ? "Saving…" : deciding.decision === "approve" ? `Confirm approval${amount ? ` of ${amount}` : ""}` : "Confirm: not approved"}
                          </button>
                        </div>
                      </div>
                    ) : decideHere ? (
                      <div className="flex flex-wrap justify-end gap-2">
                        <button type="button" className={cn(secondaryBtn, "text-red-700 hover:bg-red-50")} onClick={() => { setDeciding({ id: r.id, decision: "reject" }); setNote(""); }}>
                          <XCircle className="h-4 w-4" aria-hidden="true" />Don&apos;t approve
                        </button>
                        <button type="button" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
                          onClick={() => { setDeciding({ id: r.id, decision: "approve" }); setNote(""); }}>
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />Approve
                        </button>
                      </div>
                    ) : cancelling === r.id ? (
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <span className="mr-auto text-sm text-slate-600">Cancel this request?</span>
                        <button type="button" className={secondaryBtn} onClick={() => setCancelling(null)}>Keep it</button>
                        <button type="button" disabled={busy}
                          className="inline-flex h-9 items-center rounded-lg bg-red-600 px-3.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                          onClick={async () => {
                            const ok = await run(async () => { unwrapActionResult(await cancelApproval(r.id)); return "Request cancelled."; });
                            if (ok) setCancelling(null);
                          }}>
                          {busy ? "Cancelling…" : "Yes, cancel it"}
                        </button>
                      </div>
                    ) : (
                      <div className="flex justify-end">
                        <button type="button" className={secondaryBtn} onClick={() => setCancelling(r.id)}>Cancel request</button>
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {form && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="approval-form-title">
          <div className="max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white shadow-xl sm:max-w-lg sm:rounded-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-4">
              <h2 id="approval-form-title" className="text-lg font-semibold text-slate-900">Ask for approval</h2>
              <button type="button" onClick={() => setForm(null)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100" aria-label="Close"><X className="h-5 w-5" /></button>
            </div>
            <div className="space-y-4 px-6 py-5">
              <fieldset>
                <legend className="text-sm font-medium text-slate-700">What is it?</legend>
                <div className="mt-2 grid gap-2">
                  {APPROVAL_KINDS.filter((k) => k.value !== "payment_correction").map((k) => (
                    <label key={k.value} className={cn("flex cursor-pointer gap-3 rounded-xl border px-3.5 py-3 transition-colors", form.kind === k.value ? "border-slate-900 ring-1 ring-slate-900" : "border-slate-200 hover:border-slate-300")}>
                      <input type="radio" name="approval-kind" value={k.value} checked={form.kind === k.value} onChange={() => setForm({ ...form, kind: k.value })} className="mt-1 accent-slate-900" />
                      <span><span className="block text-sm font-semibold text-slate-900">{k.label}</span><span className="block text-xs text-slate-500">{k.hint}</span></span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <label className="block text-sm font-medium text-slate-700">Title
                <input value={form.title} maxLength={160} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder={form.kind === "expense" ? "e.g. Fuel advance for the Mole trip" : "e.g. Switch to a new bus company"} className={inputClass} />
              </label>
              <div className="grid grid-cols-[7rem_1fr] gap-3">
                <label className="block text-sm font-medium text-slate-700">Currency
                  <select value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} className={inputClass}>
                    {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </label>
                <label className="block text-sm font-medium text-slate-700">Amount {form.kind !== "expense" && <span className="font-normal text-slate-400">(optional)</span>}
                  <input type="number" min="0.01" step="0.01" inputMode="decimal" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="0.00" className={cn(inputClass, "tabular-nums")} />
                </label>
              </div>
              <label className="block text-sm font-medium text-slate-700">Details
                <textarea rows={3} value={form.details} maxLength={4000} onChange={(e) => setForm({ ...form, details: e.target.value })} placeholder="What, why, and by when. Add the supplier or booking if relevant." className={inputClass} />
              </label>
              <p className="text-xs text-slate-500">The approver is notified, and you&apos;ll see their decision here.</p>
              {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50 px-6 py-4">
              <button type="button" className={cn(secondaryBtn, "h-10 px-4")} onClick={() => setForm(null)}>Cancel</button>
              <button
                type="button"
                className={primaryBtn}
                disabled={busy || form.title.trim().length < 3}
                onClick={async () => {
                  const ok = await run(async () => { unwrapActionResult(await submitApproval(form)); return "Request sent for approval."; });
                  if (ok) setForm(null);
                }}
              >
                {busy ? "Sending…" : "Send request"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Summary({ label, value, sub, warn }: { label: string; value: string; sub: ReactNode; warn?: boolean }) {
  return (
    <section className={cn("rounded-2xl border p-5 shadow-sm", warn ? "border-brand-orange-200 bg-brand-orange-50/60" : "border-slate-200 bg-white")}>
      <p className="text-sm font-medium text-slate-500">{label}</p>
      <p className="mt-2 text-3xl font-semibold tabular-nums text-slate-900">{value}</p>
      <p className="mt-1 truncate text-sm text-slate-600">{sub}</p>
    </section>
  );
}
