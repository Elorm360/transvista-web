"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, FileText, Plus, Scale, Search, Wallet, X } from "lucide-react";
import RecordPaymentForm from "@/components/admin/RecordPaymentForm";
import PaymentAdjustmentForm from "@/components/admin/PaymentAdjustmentForm";

export type LedgerEntry = {
  id: string;
  receipt: string | null;
  bookingReference: string;
  name: string | null;
  travellers: number | null;
  trip: string | null;
  amount: number;
  currency: string;
  method: string | null;
  date: string;
  type: string;
  notes: string | null;
};
export type BookingOption = { id: number; reference: string; name: string; travellers: number; total: number; paid: number; currency: string };

type Filter = "all" | "payments" | "corrections" | "refunds";

const METHOD: Record<string, string> = { "mobile-money": "Mobile Money", "bank-transfer": "Bank transfer", cash: "Cash", card: "Card", paystack: "Paystack" };
const methodLabel = (m: string | null) => (m ? METHOD[m] ?? m.replaceAll("-", " ") : "Method not recorded");
const isMoneyIn = (type: string) => type === "payment" || type === "opening_balance";
const typeLabel = (type: string) => type === "opening_balance" ? "Payment before the ledger started" : type === "adjustment" ? "Correction" : type === "refund" ? "Refund" : "Payment";

function cedis(value: number, currency = "GHS") {
  return new Intl.NumberFormat("en-GH", { style: "currency", currency, maximumFractionDigits: value % 1 ? 2 : 0 }).format(value);
}
function day(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Africa/Accra" });
}
function month(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "Africa/Accra" });
}

export default function PaymentsLedger({ entries, bookings, canRecord, canCorrect, needsApproval, loadError }: {
  entries: LedgerEntry[];
  bookings: BookingOption[];
  canRecord: boolean;
  canCorrect: boolean;
  needsApproval: boolean;
  loadError: boolean;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [panel, setPanel] = useState<"record" | "correct" | null>(null);
  const close = useCallback(() => setPanel(null), []);

  const counts = {
    all: entries.length,
    payments: entries.filter((e) => isMoneyIn(e.type)).length,
    corrections: entries.filter((e) => e.type === "adjustment").length,
    refunds: entries.filter((e) => e.type === "refund").length,
  };

  const shown = entries.filter((e) => {
    if (filter === "payments" && !isMoneyIn(e.type)) return false;
    if (filter === "corrections" && e.type !== "adjustment") return false;
    if (filter === "refunds" && e.type !== "refund") return false;
    if (query) {
      const hay = [e.name, e.bookingReference, e.receipt, e.trip, e.notes].filter(Boolean).join(" ").toLowerCase();
      if (!hay.includes(query.toLowerCase())) return false;
    }
    return true;
  });

  // Group by month, newest first (entries already arrive newest first).
  const byMonth = useMemo(() => {
    const out: { label: string; rows: LedgerEntry[]; net: number }[] = [];
    for (const e of shown) {
      const label = month(e.date);
      let group = out.find((g) => g.label === label);
      if (!group) { group = { label, rows: [], net: 0 }; out.push(group); }
      group.rows.push(e);
      if (e.currency === "GHS") group.net += isMoneyIn(e.type) ? e.amount : -e.amount;
    }
    return out;
  }, [shown]);

  const tabs: [Filter, string, number][] = [["all", "All", counts.all], ["payments", "Payments", counts.payments], ["corrections", "Corrections", counts.corrections]];
  if (counts.refunds) tabs.push(["refunds", "Refunds", counts.refunds]);

  return (
    <section className="space-y-3">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div role="tablist" aria-label="Filter ledger" className="inline-flex rounded-full border border-slate-200 bg-white p-1">
            {tabs.map(([value, label, count]) => (
              <button key={value} type="button" role="tab" aria-selected={filter === value} onClick={() => setFilter(value)}
                className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${filter === value ? "bg-slate-900 text-white" : "text-slate-600 hover:text-slate-900"}`}>
                {label} <span className={`tabular-nums ${filter === value ? "text-white/70" : "text-slate-400"}`}>{count}</span>
              </button>
            ))}
          </div>
          <label className="relative sm:w-72">
            <span className="sr-only">Search payments</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name, booking or receipt"
              className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-brand-blue-500 focus:ring-2 focus:ring-brand-blue-100" />
          </label>
        </div>
        <div className="flex gap-2">
          {canCorrect && <button type="button" onClick={() => setPanel("correct")} className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"><Scale className="h-4 w-4" aria-hidden="true" />Correct a total</button>}
          {canRecord && <button type="button" onClick={() => setPanel("record")} className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-brand-blue-600 px-4 text-sm font-semibold text-white hover:bg-brand-blue-700"><Plus className="h-4 w-4" aria-hidden="true" />Record payment</button>}
        </div>
      </div>

      {loadError ? (
        <p role="alert" className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900">Payments couldn&apos;t be loaded. This is a temporary problem reading the database, not an empty ledger. Refresh to try again.</p>
      ) : byMonth.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 px-5 py-10 text-center">
          <Wallet className="mx-auto h-7 w-7 text-slate-300" aria-hidden="true" />
          <p className="mt-2 text-sm font-semibold text-slate-800">{entries.length ? "Nothing matches" : "No payments recorded yet"}</p>
          <p className="mt-1 text-sm text-slate-500">{entries.length ? "Try another filter or search." : "Use Record payment when money comes in. A receipt is created for each one."}</p>
        </div>
      ) : (
        <div className="space-y-5">
          {byMonth.map((group) => (
            <div key={group.label} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-4 py-2.5 sm:px-5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">{group.label}</h3>
                <p className="text-xs text-slate-500">Net <span className="font-semibold tabular-nums text-slate-800">{cedis(group.net)}</span></p>
              </div>
              <ul className="divide-y divide-slate-100">
                {group.rows.map((e) => <LedgerRow key={e.id} entry={e} />)}
              </ul>
            </div>
          ))}
          {entries.length >= 200 && <p className="text-center text-xs text-slate-500">Showing the latest 200 entries. The totals above include every entry.</p>}
        </div>
      )}

      {panel === "record" && <Sheet title="Record a payment" eyebrow="Money received" onClose={close}><RecordPaymentForm bookings={bookings} /></Sheet>}
      {panel === "correct" && <Sheet title="Correct a payment total" eyebrow="Owner and admin only" onClose={close}><PaymentAdjustmentForm bookings={bookings} needsApproval={needsApproval} /></Sheet>}
    </section>
  );
}

function LedgerRow({ entry: e }: { entry: LedgerEntry }) {
  const moneyIn = isMoneyIn(e.type);
  const Icon = moneyIn ? ArrowDownLeft : ArrowUpRight;
  const tone = moneyIn ? "bg-emerald-50 text-emerald-700" : e.type === "refund" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700";
  const hasReceipt = e.type !== "adjustment" && e.type !== "refund";
  return (
    <li className="flex items-center gap-3 px-4 py-3.5 sm:gap-4 sm:px-5">
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${tone}`}><Icon className="h-4 w-4" aria-hidden="true" /></span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-slate-900">{e.name ?? e.bookingReference}</p>
        <p className="truncate text-xs text-slate-500">
          {typeLabel(e.type)}{moneyIn ? ` · ${methodLabel(e.method)}` : ""} · {day(e.date)}
          <span className="hidden sm:inline"> · {e.bookingReference}{e.travellers ? ` · ${e.travellers} traveller${e.travellers === 1 ? "" : "s"}` : ""}</span>
        </p>
        {e.notes && <p className="mt-0.5 line-clamp-1 text-xs text-slate-400" title={e.notes}>{e.notes}</p>}
      </div>
      <div className="shrink-0 text-right">
        <p className={`text-sm font-semibold tabular-nums ${moneyIn ? "text-emerald-700" : e.type === "refund" ? "text-red-700" : "text-amber-700"}`}>{moneyIn ? "+" : "−"}{cedis(e.amount, e.currency)}</p>
        {e.receipt && hasReceipt && <p className="hidden text-xs text-slate-400 sm:block">{e.receipt}</p>}
      </div>
      {hasReceipt ? (
        <Link href={`/admin/payments/${e.id}/receipt`} aria-label={`Receipt for ${e.name ?? e.bookingReference}`} title="View receipt"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-900"><FileText className="h-4 w-4" /></Link>
      ) : <span className="w-9 shrink-0" aria-hidden="true" />}
    </li>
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
            <h2 className="mt-0.5 truncate text-lg font-semibold text-slate-900">{title}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"><X className="h-5 w-5" /></button>
        </header>
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">{children}</div>
      </div>
    </div>
  );
}
