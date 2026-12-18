"use client";

import { useActionState, useMemo, useState } from "react";
import { AlertTriangle, CalendarDays, Check, MessageSquareText, Search, Send, Wallet, X } from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import { sendRequestSms, type SmsActionState } from "@/app/actions/sms-messaging";
import type { SmsMessageRecord } from "@/lib/dashboard/getSmsMessages";
import { whatsappDigits } from "@/lib/whatsapp";
import { TestBadge } from "@/components/admin/ui";
import { cn } from "@/lib/utils";

export type SmsContact = {
  key: string;
  reference: string;
  fullName: string;
  phone: string;
  kind: string;
  summary: string;
  tripDate: string | null;
  isTest: boolean;
  balance: number | null;
};

type Filter = "all" | "soon" | "owing";

const TEMPLATES: Array<{ value: string; label: string; text: string }> = [
  { value: "booking-update", label: "Booking update", text: "Hello {name}, TransVista has an update for booking {reference}. Please check your email or contact 0248442916." },
  { value: "payment-reminder", label: "Payment reminder", text: "Hello {name}, this is a payment reminder for TransVista booking {reference}. Please use your reference when paying or call 0248442916." },
  { value: "trip-reminder", label: "Trip reminder", text: "Hello {name}, this is a reminder about your upcoming TransVista trip, booking {reference}. We will share final trip details shortly." },
  { value: "pickup-update", label: "Pickup update", text: "Hello {name}, there is a pickup update for TransVista booking {reference}. Please check your email or call 0248442916." },
  { value: "custom-operational", label: "Write your own", text: "" },
];
const MAX_LENGTH = 320;
const MAX_RECIPIENTS = 20;

const initialState: SmsActionState = { success: false, message: "" };

function dayKey(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}
function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}
function daysUntil(iso: string) {
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const day = new Date(iso); day.setHours(0, 0, 0, 0);
  return Math.round((day.getTime() - start.getTime()) / 86400000);
}
const initials = (name: string) => name.split(/\s+/).filter(Boolean).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
const ghs = (n: number) => `GH₵${n.toLocaleString("en-GB")}`;

export default function SmsMessagingPanel({ contacts, history, configured }: { contacts: SmsContact[]; history: SmsMessageRecord[]; configured: boolean }) {
  const [state, action, pending] = useActionState(sendRequestSms, initialState);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [selected, setSelected] = useState<string[]>([]);
  const [messageType, setMessageType] = useState(TEMPLATES[0].value);
  const [message, setMessage] = useState(TEMPLATES[0].text);
  const [confirmed, setConfirmed] = useState(false);

  // After a successful send, clear the recipients so the same batch can't be
  // sent twice by accident. (Adjusting state during render, not in an effect.)
  const [handledState, setHandledState] = useState(state);
  if (state !== handledState) {
    setHandledState(state);
    if (state.success) { setSelected([]); setConfirmed(false); }
  }

  const isSoon = (c: SmsContact) => c.tripDate != null && daysUntil(c.tripDate) >= 0 && daysUntil(c.tripDate) <= 14;
  const isOwing = (c: SmsContact) => (c.balance ?? 0) > 0;
  const counts = { all: contacts.length, soon: contacts.filter(isSoon).length, owing: contacts.filter(isOwing).length };

  const filtered = useMemo(() => {
    const value = query.trim().toLowerCase();
    return contacts
      .filter((c) => filter === "all" || (filter === "soon" ? isSoon(c) : isOwing(c)))
      .filter((c) => !value || [c.fullName, c.reference, c.phone, c.summary].some((field) => field.toLowerCase().includes(value)))
      // Soonest trips first; bookings without a date last.
      .sort((a, b) => (a.tripDate ?? "9999").localeCompare(b.tripDate ?? "9999") || a.fullName.localeCompare(b.fullName));
  }, [contacts, query, filter]);

  const chosen = selected.map((key) => contacts.find((c) => c.key === key)).filter((c): c is SmsContact => Boolean(c));
  const visibleKeys = filtered.map((c) => c.key);
  const allVisibleSelected = visibleKeys.length > 0 && visibleKeys.every((key) => selected.includes(key));
  const atLimit = selected.length >= MAX_RECIPIENTS;

  function toggle(key: string) {
    setSelected((current) => current.includes(key) ? current.filter((k) => k !== key) : current.length < MAX_RECIPIENTS ? [...current, key] : current);
  }
  function chooseTemplate(value: string) {
    setMessageType(value);
    setMessage(TEMPLATES.find((t) => t.value === value)?.text ?? "");
  }

  const sample = chosen[0];
  const preview = message.replaceAll("{name}", sample?.fullName ?? "Ama Mensah").replaceAll("{reference}", sample?.reference ?? "TVP-2026-XXXX");
  const segments = Math.max(1, Math.ceil(preview.length / 160));
  const canSend = configured && selected.length > 0 && message.trim().length > 0 && confirmed && !pending;

  const groupedHistory = useMemo(() => {
    const groups = new Map<string, SmsMessageRecord[]>();
    for (const item of history) {
      const key = dayKey(item.sentAt ?? item.createdAt);
      groups.set(key, [...(groups.get(key) ?? []), item]);
    }
    return [...groups.entries()];
  }, [history]);
  const failed = history.filter((h) => h.status === "failed").length;

  return (
    <div className="space-y-6">
      {!configured && (
        <section className="flex items-start gap-3 rounded-2xl border border-brand-orange-200 bg-brand-orange-50/60 p-4 sm:p-5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-brand-orange-600 shadow-sm"><AlertTriangle className="h-5 w-5" aria-hidden="true" /></span>
          <div>
            <p className="text-sm font-semibold text-slate-900">SMS isn&apos;t switched on yet</p>
            <p className="mt-0.5 text-sm text-slate-600">You can pick travellers and write a message, but nothing can be sent until the SMS service (Twilio) is connected. Until then, use the WhatsApp button next to each traveller.</p>
          </div>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <form action={action} className="space-y-6">
          {/* Every selected traveller is submitted, even if a search or filter hides them. */}
          {selected.map((key) => <input key={key} type="hidden" name="recipient" value={key} />)}
          <input type="hidden" name="messageType" value={messageType} />
          <input type="hidden" name="message" value={message} />

          {/* Step 1: who */}
          <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3.5 sm:px-5">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900"><Step n={1} />Who should get it?</h2>
              <span className={cn("text-xs", atLimit ? "font-medium text-brand-orange-700" : "text-slate-500")}>{selected.length} of {MAX_RECIPIENTS} max selected</span>
            </header>
            <div className="space-y-3 p-4 sm:p-5">
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter travellers">
                <Pill active={filter === "all"} onClick={() => setFilter("all")} label="Active bookings" count={counts.all} />
                <Pill active={filter === "soon"} onClick={() => setFilter("soon")} label="Trip in the next 14 days" count={counts.soon} icon={CalendarDays} />
                <Pill active={filter === "owing"} onClick={() => setFilter("owing")} label="Still owes money" count={counts.owing} icon={Wallet} />
              </div>
              <label className="relative block">
                <span className="sr-only">Search travellers</span>
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, reference, phone or trip"
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-brand-blue-500 focus:ring-2 focus:ring-brand-blue-100" />
              </label>

              <div className="overflow-hidden rounded-xl border border-slate-200">
                <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-4 py-2">
                  <span className="text-xs text-slate-500">{filtered.length} {filtered.length === 1 ? "traveller" : "travellers"}</span>
                  {filtered.length > 0 && (
                    <button type="button" className="text-xs font-semibold text-brand-blue-700 hover:text-brand-blue-900"
                      onClick={() => setSelected((current) => allVisibleSelected ? current.filter((k) => !visibleKeys.includes(k)) : Array.from(new Set([...current, ...visibleKeys])).slice(0, MAX_RECIPIENTS))}>
                      {allVisibleSelected ? "Unselect these" : "Select these"}
                    </button>
                  )}
                </div>
                <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
                  {filtered.length ? filtered.map((c) => {
                    const checked = selected.includes(c.key);
                    const days = c.tripDate ? daysUntil(c.tripDate) : null;
                    return (
                      <li key={c.key} className={cn("flex items-center gap-3 px-4 py-3 transition-colors", checked ? "bg-brand-blue-50/60" : "hover:bg-slate-50")}>
                        <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                          <input type="checkbox" checked={checked} disabled={!checked && atLimit} onChange={() => toggle(c.key)} className="h-4 w-4 shrink-0 accent-brand-blue-600" />
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700">{initials(c.fullName)}</span>
                          <span className="min-w-0">
                            <span className="flex items-center gap-1.5 truncate text-sm font-semibold text-slate-900">{c.fullName}{c.isTest && <TestBadge />}</span>
                            <span className="block truncate text-xs text-slate-500">{c.summary} · {c.reference}</span>
                            <span className="mt-0.5 flex flex-wrap gap-x-3 text-xs">
                              {c.tripDate && <span className={cn(days != null && days >= 0 && days <= 14 ? "font-medium text-brand-blue-700" : "text-slate-500")}>{days === 0 ? "Trip today" : days === 1 ? "Trip tomorrow" : days != null && days > 0 ? `Trip ${shortDate(c.tripDate)}` : `Travelled ${shortDate(c.tripDate)}`}</span>}
                              {isOwing(c) && <span className="font-medium text-amber-700">Owes {ghs(c.balance!)}</span>}
                            </span>
                          </span>
                        </label>
                        <a href={`https://wa.me/${whatsappDigits(c.phone)}`} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${c.fullName}`}
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-white hover:text-[#1da851]"><FaWhatsapp className="h-4 w-4" /></a>
                      </li>
                    );
                  }) : (
                    <li className="px-4 py-10 text-center text-sm text-slate-500">
                      {contacts.length ? "No traveller matches. Try another filter or search." : "No active bookings with a phone number. Travellers appear here once they book."}
                    </li>
                  )}
                </ul>
              </div>

              {chosen.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {chosen.map((c) => (
                    <span key={c.key} className="inline-flex items-center gap-1 rounded-full bg-slate-900 py-1 pl-2.5 pr-1 text-xs font-medium text-white">
                      {c.fullName}
                      <button type="button" onClick={() => toggle(c.key)} aria-label={`Remove ${c.fullName}`} className="rounded-full p-0.5 text-white/70 hover:bg-slate-700 hover:text-white"><X className="h-3 w-3" /></button>
                    </span>
                  ))}
                  <button type="button" onClick={() => setSelected([])} className="px-1 text-xs font-medium text-slate-500 hover:text-slate-900">Clear all</button>
                </div>
              )}
            </div>
          </section>

          {/* Step 2: what */}
          <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
            <header className="border-b border-slate-100 px-4 py-3.5 sm:px-5">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900"><Step n={2} />What should it say?</h2>
            </header>
            <div className="space-y-4 p-4 sm:p-5">
              <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Message type">
                {TEMPLATES.map((t) => (
                  <button key={t.value} type="button" role="radio" aria-checked={messageType === t.value} onClick={() => chooseTemplate(t.value)}
                    className={cn("rounded-full px-3 py-1.5 text-xs font-medium transition-colors", messageType === t.value ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200")}>
                    {t.label}
                  </button>
                ))}
              </div>
              <label className="block">
                <span className="flex justify-between text-xs font-medium text-slate-600">
                  <span>Message</span>
                  <span className={cn(message.length > MAX_LENGTH - 20 && "text-amber-700")}>{message.length}/{MAX_LENGTH}</span>
                </span>
                <textarea value={message} onChange={(e) => setMessage(e.target.value.slice(0, MAX_LENGTH))} rows={5} placeholder="Write a message about their booking."
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm leading-6 text-slate-900 outline-none focus:border-brand-blue-500 focus:ring-2 focus:ring-brand-blue-100" />
                <span className="mt-1 block text-xs text-slate-500">
                  {"{name}"} and {"{reference}"} are filled in for each traveller.
                </span>
              </label>
            </div>
          </section>

          {/* Step 3: check and send */}
          <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
            <header className="border-b border-slate-100 px-4 py-3.5 sm:px-5">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900"><Step n={3} />Check and send</h2>
            </header>
            <div className="space-y-4 p-4 sm:p-5">
              <div className="rounded-xl bg-slate-100 p-4">
                <p className="text-xs text-slate-500">{sample ? `Preview for ${sample.fullName}` : "Preview with an example name"} · {segments} SMS{segments > 1 ? " each" : ""}</p>
                <p className="mt-2 max-w-sm whitespace-pre-wrap rounded-2xl rounded-tl-sm bg-white px-3.5 py-2.5 text-sm leading-6 text-slate-800 shadow-sm">{preview || <span className="text-slate-400">Your message appears here.</span>}</p>
              </div>
              <label className="flex items-start gap-3 rounded-xl border border-slate-200 px-4 py-3">
                <input required type="checkbox" name="operationalConfirm" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-0.5 h-4 w-4 accent-brand-blue-600" />
                <span className="text-sm leading-5 text-slate-700">This is about their booking, not marketing or a promotion.</span>
              </label>
              {state.message && (
                <p aria-live="polite" className={cn("rounded-lg px-3 py-2 text-sm font-medium", state.success ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700")}>{state.message}</p>
              )}
              <button type="submit" disabled={!canSend}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-brand-blue-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-blue-700 disabled:cursor-not-allowed disabled:opacity-50">
                <Send className="h-4 w-4" aria-hidden="true" />
                {pending ? "Sending…" : !configured ? "SMS not switched on yet" : selected.length ? `Send to ${selected.length} ${selected.length === 1 ? "traveller" : "travellers"}` : "Choose who to send to"}
              </button>
            </div>
          </section>
        </form>

        <section className="h-fit rounded-2xl border border-slate-200 bg-white shadow-sm lg:sticky lg:top-6">
          <header className="flex items-baseline justify-between gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-5">
            <h2 className="text-sm font-semibold text-slate-900">Sent messages</h2>
            <span className="text-xs text-slate-500">{history.length ? `Last ${history.length}${failed ? ` · ${failed} failed` : ""}` : "None yet"}</span>
          </header>
          {history.length ? (
            <div className="max-h-[70vh] overflow-y-auto">
              {groupedHistory.map(([day, items]) => (
                <div key={day}>
                  <p className="sticky top-0 bg-slate-50 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 sm:px-5">{day}</p>
                  <ul className="divide-y divide-slate-100">
                    {items.map((item) => (
                      <li key={item.id} className="px-4 py-3 sm:px-5">
                        <div className="flex items-center justify-between gap-3">
                          <p className="truncate text-sm font-semibold text-slate-900">{item.reference}</p>
                          <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
                            item.status === "failed" ? "bg-red-50 text-red-700 ring-red-200" : "bg-emerald-50 text-emerald-800 ring-emerald-200")}>
                            {item.status !== "failed" && <Check className="h-3 w-3" aria-hidden="true" />}
                            {item.status === "failed" ? "Failed" : item.status.charAt(0).toUpperCase() + item.status.slice(1)}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {item.recipientPhone} · {TEMPLATES.find((t) => t.value === item.messageType)?.label ?? item.messageType.replaceAll("-", " ")} · {new Date(item.sentAt ?? item.createdAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}
                        </p>
                        <p className="mt-1.5 line-clamp-3 text-sm leading-5 text-slate-700">{item.body}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ) : (
            <div className="px-5 py-12 text-center">
              <MessageSquareText className="mx-auto h-7 w-7 text-slate-300" aria-hidden="true" />
              <p className="mt-2 text-sm font-semibold text-slate-800">No messages sent yet</p>
              <p className="mt-1 text-sm text-slate-500">Every SMS you send shows here with whether it was delivered.</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function Step({ n }: { n: number }) {
  return <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-900 text-[11px] font-semibold text-white">{n}</span>;
}

function Pill({ active, onClick, label, count, icon: Icon }: { active: boolean; onClick: () => void; label: string; count: number; icon?: typeof Search }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors", active ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200")}>
      {Icon && <Icon className="h-3.5 w-3.5" aria-hidden="true" />}{label}
      <span className={cn("tabular-nums", active ? "text-white/70" : "text-slate-500")}>{count}</span>
    </button>
  );
}
