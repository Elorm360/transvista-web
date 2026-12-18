import { requireAdminArea } from "@/lib/auth/requireAdminArea";
import { createClient } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import { CreditCard } from "lucide-react";
import PaymentsLedger, { type LedgerEntry } from "@/components/admin/PaymentsLedger";

export const dynamic = "force-dynamic";

const TZ = "Africa/Accra";
const METHODS = [
  { key: "mobile-money", label: "Mobile Money", color: "bg-amber-400" },
  { key: "bank-transfer", label: "Bank transfer", color: "bg-brand-blue-500" },
  { key: "cash", label: "Cash", color: "bg-emerald-500" },
  { key: "card", label: "Card", color: "bg-violet-500" },
  { key: "paystack", label: "Paystack", color: "bg-sky-500" },
  { key: "", label: "Not recorded", color: "bg-slate-300" },
];

function cedis(value: number) {
  return new Intl.NumberFormat("en-GH", { style: "currency", currency: "GHS", maximumFractionDigits: value % 1 ? 2 : 0 }).format(value);
}

export default async function AdminPaymentsPage() {
  const { role, access } = await requireAdminArea("payments");
  const supabase = await createClient();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
  const [{ data: transactions, error }, { data: ledger, error: ledgerError }, { data: bookings }] = await Promise.all([
    // The list shows the latest 200 entries...
    supabase.from("package_payment_transactions").select("id,receipt_number,booking_reference,amount,currency,payment_method,payment_date,status,transaction_type,notes").order("payment_date", { ascending: false }).limit(200),
    // ...but every total is computed from every entry, not just the ones shown.
    supabase.from("package_payment_transactions").select("amount,currency,status,transaction_type,payment_method"),
    supabase.from("package_reservations").select("id,reference,full_name,email,travellers,total_price,amount_paid,currency,status,archived_at,package_title,package_date").order("created_at", { ascending: false }),
  ]);
  if (error) console.error("[AdminPaymentsPage]", error);
  if (ledgerError) console.error("[AdminPaymentsPage] totals", ledgerError);

  const bookingMap = new Map((bookings ?? []).map((b) => [b.reference, b]));
  const verified = (ledger ?? []).filter((t) => t.status === "verified" && t.currency === "GHS");
  const moneyIn = verified.filter((t) => ["payment", "opening_balance"].includes(t.transaction_type));
  const corrections = verified.filter((t) => ["adjustment", "refund"].includes(t.transaction_type));
  const paidIn = moneyIn.reduce((sum, t) => sum + Number(t.amount), 0);
  const corrected = corrections.reduce((sum, t) => sum + Number(t.amount), 0);
  const net = paidIn - corrected;

  // Still owed: open bookings on trips that haven't happened yet.
  const owing = (bookings ?? []).filter((b) => !b.archived_at && !["cancelled", "completed"].includes(b.status) && (b.package_date ?? "") >= today && b.currency === "GHS"
    && Number(b.total_price) - Number(b.amount_paid) > 0);
  const owed = owing.reduce((sum, b) => sum + Number(b.total_price) - Number(b.amount_paid), 0);

  const byMethod = METHODS.map((m) => ({ ...m, amount: moneyIn.filter((t) => (t.payment_method ?? "") === m.key).reduce((sum, t) => sum + Number(t.amount), 0) }))
    .filter((m) => m.amount > 0);

  // Payments can only be recorded against live bookings.
  const bookingOptions = (bookings ?? []).filter((b) => !b.archived_at && b.status !== "cancelled")
    .map((b) => ({ id: b.id, reference: b.reference, name: b.full_name, travellers: b.travellers, total: Number(b.total_price), paid: Number(b.amount_paid), currency: b.currency }));

  const entries: LedgerEntry[] = (transactions ?? []).map((t) => {
    const b = bookingMap.get(t.booking_reference);
    return {
      id: t.id, receipt: t.receipt_number, bookingReference: t.booking_reference, name: b?.full_name ?? null, travellers: b?.travellers ?? null,
      trip: b?.package_title ?? null, amount: Number(t.amount), currency: t.currency, method: t.payment_method, date: t.payment_date,
      type: t.transaction_type, notes: t.notes,
    };
  });

  return (
    <div className="mx-auto max-w-[1300px]">
      <PageHeader icon={CreditCard} title="Payments" description="Money received for group trips, corrections and receipts. Every figure comes from verified entries." />

      <div className="mb-6 grid gap-4 lg:grid-cols-3">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Received, after corrections</p>
          <p className="mt-2 text-[32px] font-semibold leading-none tabular-nums text-slate-900">{ledgerError ? "—" : cedis(net)}</p>
          <p className="mt-3 text-sm text-slate-500">
            {cedis(paidIn)} paid in across {moneyIn.length} payment{moneyIn.length === 1 ? "" : "s"}
            {corrections.length ? <>, less {cedis(corrected)} in {corrections.length} correction{corrections.length === 1 ? "" : "s"}</> : null}.
          </p>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Still owed on upcoming trips</p>
          <p className={`mt-2 text-[32px] font-semibold leading-none tabular-nums ${owed > 0 ? "text-amber-700" : "text-slate-900"}`}>{cedis(owed)}</p>
          <p className="mt-3 text-sm text-slate-500">
            {owing.length ? `${owing.length} booking${owing.length === 1 ? " has" : "s have"} a balance to pay before the trip.` : "Nothing is owed. Balances on upcoming trips show here."}
          </p>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">How people paid</p>
          {byMethod.length ? (
            <>
              <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-slate-100" role="img" aria-label={byMethod.map((m) => `${m.label} ${cedis(m.amount)}`).join(", ")}>
                {byMethod.map((m) => <div key={m.key || "none"} className={m.color} style={{ width: (m.amount / paidIn) * 100 + "%" }} />)}
              </div>
              <ul className="mt-3 space-y-1.5 text-sm">
                {byMethod.map((m) => (
                  <li key={m.key || "none"} className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-2 text-slate-600"><span className={`h-2 w-2 rounded-full ${m.color}`} aria-hidden="true" />{m.label}</span>
                    <span className="tabular-nums text-slate-900">{cedis(m.amount)} <span className="text-slate-400">· {Math.round((m.amount / paidIn) * 100)}%</span></span>
                  </li>
                ))}
              </ul>
            </>
          ) : <p className="mt-3 text-sm text-slate-500">Shows once payments are recorded.</p>}
        </section>
      </div>

      <PaymentsLedger
        entries={entries}
        bookings={bookingOptions}
        canRecord={access.areas.includes("payments")}
        canCorrect={["owner", "admin"].includes(role)}
        needsApproval={!access.areas.includes("approvals")}
        loadError={Boolean(error)}
      />
    </div>
  );
}
