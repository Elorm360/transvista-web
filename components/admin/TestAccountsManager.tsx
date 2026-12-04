"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FlaskConical, Trash2, UserPlus, X } from "lucide-react";
import { addTestAccount, clearTestData, removeTestAccount } from "@/app/actions/test-mode";
import { unwrapActionResult } from "@/lib/actions/result";
import type { TestAccount } from "@/lib/dashboard/getTestAccounts";
import { buttonClass, Card } from "@/components/admin/ui";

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
    <Card
      title={<span className="inline-flex items-center gap-2"><FlaskConical className="h-5 w-5 text-amber-600" aria-hidden="true" />Pilot test accounts</span>}
      description="Activity from these emails is labelled TEST and kept out of reports, money totals and notifications."
      bodyClassName="space-y-5 p-5"
    >
      <form
        className="grid gap-2 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto]"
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

      {notice && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</p>}
      {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      {accounts.length ? (
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-400">
                <th className="px-4 py-2.5 font-medium">Tester</th>
                <th className="px-3 py-2.5 text-right font-medium">Group bookings</th>
                <th className="px-3 py-2.5 text-right font-medium">Trip requests</th>
                <th className="px-3 py-2.5 text-right font-medium">Driver records</th>
                <th className="px-4 py-2.5" aria-label="Actions"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {accounts.map((a) => (
                <tr key={a.email}>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{a.email}</p>
                    {a.note && <p className="text-xs text-slate-500">{a.note}</p>}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums text-slate-700">
                    {a.bookings}
                    {a.bookingsWithPayments > 0 && <span className="block text-xs text-amber-700">{a.bookingsWithPayments} with payments</span>}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums text-slate-700">{a.tripRequests}</td>
                  <td className="px-3 py-3 text-right tabular-nums text-slate-700">{a.driverApplications}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      disabled={busy}
                      aria-label={`Stop treating ${a.email} as a test account`}
                      className={buttonClass("ghost", "px-2 py-1")}
                      onClick={() => {
                        if (!window.confirm(`Stop treating ${a.email} as a test account? Their activity will count as real again.`)) return;
                        void run(async () => { unwrapActionResult(await removeTestAccount(a.email)); return `${a.email} is no longer a test account.`; });
                      }}
                    >
                      <X className="h-4 w-4" aria-hidden="true" />Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-slate-500">No test accounts yet. Add your testers&apos; emails (team members, friends, test drivers) before they start.</p>
      )}

      <div className="rounded-xl border border-red-200 bg-red-50/40 p-4">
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
    </Card>
  );
}
