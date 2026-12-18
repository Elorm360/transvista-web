"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FlaskConical, Trash2, UserPlus, X } from "lucide-react";
import { addTestAccount, clearTestData, removeTestAccount } from "@/app/actions/test-mode";
import { unwrapActionResult } from "@/lib/actions/result";
import type { TestAccount } from "@/lib/dashboard/getTestAccounts";
import { buttonClass } from "@/components/admin/ui";

const inputClass = "h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:border-brand-blue-500 focus:ring-2 focus:ring-brand-blue-600/20";

export default function TestAccountsManager({ accounts }: { accounts: TestAccount[] }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [removing, setRemoving] = useState<string | null>(null);

  const totals = accounts.reduce(
    (sum, a) => ({
      bookings: sum.bookings + a.bookings - a.bookingsWithPayments,
      kept: sum.kept + a.bookingsWithPayments,
      trips: sum.trips + a.tripRequests,
      drivers: sum.drivers + a.driverApplications,
    }),
    { bookings: 0, kept: 0, trips: 0, drivers: 0 },
  );
  const nothingToClear = totals.bookings + totals.trips + totals.drivers === 0;

  async function run(work: () => Promise<string>) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      setNotice(await work());
      router.refresh();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><FlaskConical className="h-5 w-5" aria-hidden="true" /></span>
        <div>
          <h2 className="text-base font-semibold text-slate-900">Pilot test accounts</h2>
          <p className="mt-0.5 text-sm text-slate-500">Activity from these emails is labelled TEST and kept out of reports, money totals and notifications.</p>
        </div>
      </div>
      <form
        className="mt-4 grid gap-2 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto]"
        onSubmit={async (event) => {
          event.preventDefault();
          const ok = await run(async () => {
            const result = unwrapActionResult(await addTestAccount(email, note));
            return `${result.email} is now a test account.`;
          });
          if (ok) {
            setEmail("");
            setNote("");
          }
        }}
      >
        <label className="block">
          <span className="sr-only">Tester email</span>
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="tester@example.com" className={inputClass} />
        </label>
        <label className="block">
          <span className="sr-only">Note</span>
          <input value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="Who is it? (optional)" className={inputClass} />
        </label>
        <button type="submit" disabled={busy || !email.trim()} className={buttonClass("primary")}>
          <UserPlus className="h-4 w-4" aria-hidden="true" />Add tester
        </button>
      </form>
      </section>

      {notice && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</p>}
      {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      {accounts.length ? (
        <ul className="grid gap-3 md:grid-cols-2">
          {accounts.map((a) => (
            <li key={a.email} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-900">{a.email}</p>
                  <p className="text-xs text-slate-500">{a.note || "No note"}</p>
                </div>
                {removing !== a.email && (
                  <button type="button" disabled={busy} aria-label={`Stop treating ${a.email} as a test account`}
                    onClick={() => setRemoving(a.email)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-sm font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-50">
                    <X className="h-4 w-4" aria-hidden="true" />Remove
                  </button>
                )}
              </div>
              <dl className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center">
                <div><dt className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Bookings</dt><dd className="mt-0.5 text-lg font-semibold tabular-nums text-slate-900">{a.bookings}</dd></div>
                <div><dt className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Trip requests</dt><dd className="mt-0.5 text-lg font-semibold tabular-nums text-slate-900">{a.tripRequests}</dd></div>
                <div><dt className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Driver records</dt><dd className="mt-0.5 text-lg font-semibold tabular-nums text-slate-900">{a.driverApplications}</dd></div>
              </dl>
              {a.bookingsWithPayments > 0 && <p className="mt-2 text-xs text-amber-700">{a.bookingsWithPayments} booking{a.bookingsWithPayments === 1 ? " has" : "s have"} recorded payments.</p>}
              {removing === a.email && (
                <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg bg-amber-50 px-3 py-2">
                  <p className="flex-1 text-sm text-amber-900">Stop treating this as a test account? Their activity will count as real again.</p>
                  <button type="button" onClick={() => setRemoving(null)} className="rounded-lg px-2.5 py-1 text-sm font-medium text-slate-700 hover:bg-amber-100">Cancel</button>
                  <button type="button" disabled={busy}
                    onClick={async () => { await run(async () => { unwrapActionResult(await removeTestAccount(a.email)); return `${a.email} is no longer a test account.`; }); setRemoving(null); }}
                    className="rounded-lg bg-amber-600 px-2.5 py-1 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-50">Yes, remove</button>
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-2xl border border-dashed border-slate-300 px-5 py-8 text-center text-sm text-slate-500">No test accounts yet. Add your testers&apos; emails (team members, friends, test drivers) before they start.</p>
      )}

      <div className="rounded-2xl border border-red-200 bg-red-50 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-xl">
            <h3 className="text-sm font-semibold text-slate-900">Clear test data</h3>
            <p className="mt-1 text-sm text-slate-600">
              Permanently removes <strong>{totals.bookings}</strong> group booking{totals.bookings === 1 ? "" : "s"}, <strong>{totals.trips}</strong> trip request{totals.trips === 1 ? "" : "s"} and <strong>{totals.drivers}</strong> driver record{totals.drivers === 1 ? "" : "s"} made by the test accounts above.
              {totals.kept > 0 && <> {totals.kept} booking{totals.kept === 1 ? " has" : "s have"} recorded payments and will be kept, because the payment ledger is permanent.</>}
            </p>
            <p className="mt-1 text-xs text-slate-500">Check the list first: anything a real customer did with one of these emails would be removed too.</p>
          </div>
          {!confirming && (
            <button type="button" disabled={busy || nothingToClear} className={buttonClass("danger")} onClick={() => { setConfirming(true); setConfirmation(""); }}>
              <Trash2 className="h-4 w-4" aria-hidden="true" />Clear test data
            </button>
          )}
        </div>
        {confirming && (
          <div className="mt-3 flex flex-wrap items-end gap-2">
            <label className="block text-sm font-medium text-slate-700">Type CLEAR to confirm
              <input value={confirmation} onChange={(e) => setConfirmation(e.target.value)} className={`${inputClass} mt-1.5 w-40`} />
            </label>
            <button type="button" className={buttonClass("ghost")} onClick={() => setConfirming(false)}>Cancel</button>
            <button
              type="button"
              disabled={busy || confirmation.trim().toUpperCase() !== "CLEAR"}
              className={buttonClass("danger")}
              onClick={async () => {
                const ok = await run(async () => {
                  const r = unwrapActionResult(await clearTestData(confirmation));
                  return `Removed ${r.bookings} bookings, ${r.tripRequests} trip requests and ${r.drivers} driver records.${r.kept ? ` Kept ${r.kept} with payments.` : ""}`;
                });
                if (ok) setConfirming(false);
              }}
            >
              Permanently clear
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
