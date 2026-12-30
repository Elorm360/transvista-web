"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Banknote, CheckCircle2, Clock } from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import { saveTransportHold, saveTransportRate, updateTransportBooking } from "@/app/actions/transport";
import { buttonClass, Card, StatCard, TestBadge, type Tone } from "@/components/admin/ui";
import { DayPicker } from "@/components/admin/DayPicker";
import { AutoRefresh } from "@/components/transport/AutoRefresh";
import { answerLabel, cedis, minutesLeft, SOON_MINUTES, travelDay, tripLabel, vehicleLabel } from "@/content/transport";
import { heldLabel } from "@/content/tripBuilder";
import { unwrapActionResult } from "@/lib/actions/result";
import type { AdminBooking, AdminHold, AdminJob, AdminRate } from "@/lib/transport/server";
import { cn } from "@/lib/utils";
import { whatsappChatLink, whatsappLink } from "@/lib/whatsapp";

/** Card and Mobile Money fees, roughly. Shown so earnings aren't overstated. */
const PAYMENT_FEE = 0.02;
const messageOf = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong. Please try again.");

const bookingStatus: Record<AdminBooking["status"], { label: string; tone: Tone }> = {
  searching: { label: "Waiting for a partner", tone: "orange" },
  accepted: { label: "Confirmed", tone: "green" },
  no_partner: { label: "Needs a vehicle", tone: "red" },
  completed: { label: "Completed", tone: "blue" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};
const tones: Record<Tone, string> = {
  neutral: "bg-slate-100 text-slate-600", blue: "bg-brand-blue-50 text-brand-blue-700", orange: "bg-brand-orange-50 text-brand-orange-800",
  green: "bg-emerald-50 text-emerald-700", red: "bg-red-50 text-red-700",
};
const jobStatus: Record<AdminJob["status"], string> = {
  waiting: "Next in line", offered: "Asked, no answer yet", accepted: "Accepted", declined: "Declined", expired: "Didn’t answer in time", withdrawn: "Withdrawn",
};

const keeps = (price: number, payout: number, extras: number) => price - payout - extras;
const liveJob = (b: AdminBooking) => b.jobs.find((j) => j.status === "accepted") ?? b.jobs.find((j) => j.status === "offered");
const earned = (b: AdminBooking) => {
  const job = b.jobs.find((j) => j.status === "accepted");
  return job ? keeps(b.price, job.payout, job.extras) : 0;
};

export default function TransportBoard({ bookings, rates, holds, seesMoney, testMode, siteUrl, now }: {
  bookings: AdminBooking[]; rates: AdminRate[]; holds: AdminHold[]; seesMoney: boolean; testMode: boolean; siteUrl: string; now: number;
}) {
  const count = (status: AdminBooking["status"]) => bookings.filter((b) => b.status === status).length;
  const completed = bookings.filter((b) => b.status === "completed");
  const partners = [...new Set(rates.filter((r) => !r.is_test).map((r) => r.partner_name))];

  return (
    <div className="space-y-6">
      <AutoRefresh />
      {testMode && <p className="rounded-xl border border-brand-orange-200 bg-brand-orange-50 p-4 text-sm text-slate-800"><strong>Test mode.</strong> Customers only see made-up companies. Real partner rates are listed below but not used.</p>}

      <div className={cn("grid gap-3 sm:grid-cols-2", seesMoney ? "lg:grid-cols-4" : "lg:grid-cols-3")}>
        <StatCard label="Needs a vehicle" value={String(count("no_partner"))} hint="No partner could take it" icon={AlertTriangle} tone="red" />
        <StatCard label="Waiting for a partner" value={String(count("searching"))} hint="Asked, no answer yet" icon={Clock} tone="orange" />
        <StatCard label="Confirmed" value={String(count("accepted"))} hint="Trip still to come" icon={CheckCircle2} tone="green" />
        {seesMoney && <StatCard label="Earned from completed trips" value={cedis(completed.reduce((sum, b) => sum + earned(b), 0))} hint="Before payment fees and tax" icon={Banknote} tone="blue" />}
      </div>

      <Card title="Bookings" description="Newest first. If a partner doesn’t answer in time, the job moves to the next one.">
        {bookings.length ? (
          <ul className="divide-y divide-slate-100">{bookings.map((b) => <BookingRow key={b.id} booking={b} seesMoney={seesMoney} siteUrl={siteUrl} now={now} />)}</ul>
        ) : <p className="p-5 text-sm text-slate-600">No transport bookings yet.</p>}
      </Card>

      {seesMoney && <Holds rates={rates.filter((r) => testMode || !r.is_test)} holds={holds} />}
      {seesMoney && partners.map((name) => <PartnerRates key={name} name={name} rates={rates.filter((r) => !r.is_test && r.partner_name === name)} />)}
    </div>
  );
}

function BookingRow({ booking: b, seesMoney, siteUrl, now }: { booking: AdminBooking; seesMoney: boolean; siteUrl: string; now: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const job = liveJob(b);
  const status = bookingStatus[b.status];

  async function run(action: "next" | "cancel" | "complete" | "ask_again", confirmText?: string, jobId?: string) {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(true);
    setError("");
    try {
      unwrapActionResult(await updateTransportBooking(b.id, action, jobId));
      router.refresh();
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  const jobMessage = job && `Hello ${job.partner_name}, TransVista Africa has a job for you: ${tripLabel(b.trip)}, ${travelDay(b.travel_date)}. See the details and accept or decline here: ${siteUrl}/job/${job.token}`;

  return (
    <li className="space-y-3 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900">{tripLabel(b.trip)}<span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", tones[status.tone])}>{status.label}</span>{b.is_test && <TestBadge />}</p>
          <p className="mt-1 text-sm text-slate-600">{travelDay(b.travel_date)}, {b.pickup_time.slice(0, 5)}. {vehicleLabel(b.vehicle)}, {b.passengers} {b.passengers === 1 ? "person" : "people"}, from {b.pickup}</p>
          <p className="mt-1 text-sm text-slate-600">{b.full_name}, {b.phone}. {b.reference}</p>
        </div>
        {seesMoney && (
          <div className="text-right text-sm text-slate-600">
            <p>Customer pays <strong className="text-slate-900">{cedis(b.price)}</strong></p>
            {job && <p>Partner and costs {cedis(job.payout + job.extras)}</p>}
            {job && <p className="font-semibold text-emerald-700">TransVista keeps {cedis(keeps(b.price, job.payout, job.extras))}</p>}
          </div>
        )}
      </div>
      <ol className="space-y-1 text-sm text-slate-700">
        {b.jobs.map((j) => (
          <li key={j.id}><span className="font-medium">{j.position}. {j.partner_name}</span>: {j.status === "offered" ? <span className={(minutesLeft(j.expires_at, now) ?? 99) <= SOON_MINUTES ? "font-semibold text-red-700" : ""}>{answerLabel(j.expires_at, now)}</span> : j.held && j.status === "accepted" ? "Using a vehicle they keep for us" : jobStatus[j.status]}{j.decline_reason ? ` (${j.decline_reason})` : ""}{j.driver_name ? `. Driver ${j.driver_name}, ${j.vehicle_plate}` : ""}</li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2">
        {job?.status === "offered" && job.partner_phone && <a href={b.is_test ? whatsappLink(jobMessage ?? "") : whatsappChatLink(job.partner_phone, jobMessage)} target="_blank" rel="noopener noreferrer" className={buttonClass("primary")}><FaWhatsapp className="h-4 w-4" aria-hidden="true" />Send job on WhatsApp</a>}
        {job && <a href={`/job/${job.token}`} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary")}>Open partner link</a>}
        {b.status === "searching" && <button type="button" disabled={busy} onClick={() => run("next")} className={buttonClass("secondary")}>Ask the next partner</button>}
        {b.status === "no_partner" && b.jobs.filter((j) => ["declined", "expired", "withdrawn"].includes(j.status)).map((j) => <button key={j.id} type="button" disabled={busy} onClick={() => run("ask_again", undefined, j.id)} className={buttonClass("secondary")}>Ask {j.partner_name} again</button>)}
        {b.status === "accepted" && <button type="button" disabled={busy} onClick={() => run("complete", "Mark this trip as completed?")} className={buttonClass("secondary")}>Mark completed</button>}
        {["searching", "accepted", "no_partner"].includes(b.status) && <button type="button" disabled={busy} onClick={() => run("cancel", `Cancel ${b.reference}? Tell the customer and the partner yourself.`)} className={buttonClass("danger")}>Cancel booking</button>}
      </div>
      {error && <p role="alert" className="text-sm font-medium text-red-700">{error}</p>}
    </li>
  );
}

function Holds({ rates, holds }: { rates: AdminRate[]; holds: AdminHold[] }) {
  const rows = [...new Map(rates.map((r) => [`${r.is_test}/${r.partner_name}/${r.vehicle}`, r])).values()];
  return (
    <Card title="Vehicles kept for us" description="How many each partner has agreed, in writing, to keep for TransVista every day. Customers get instant confirmation until they run out. Leave empty to ask the partner each time.">
      <ul className="divide-y divide-slate-100">{rows.map((r) => {
        const hold = holds.find((h) => h.partner_name === r.partner_name && h.vehicle === r.vehicle && h.is_test === r.is_test) ?? null;
        return <HoldRow key={`${r.id}-${hold?.per_day}-${hold?.days}`} rate={r} hold={hold} />;
      })}</ul>
    </Card>
  );
}

function HoldRow({ rate: r, hold }: { rate: AdminRate; hold: AdminHold | null }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const name = `${r.partner_name}, ${vehicleLabel(r.vehicle)}`;

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      unwrapActionResult(await saveTransportHold({ partner: r.partner_name, vehicle: r.vehicle, test: r.is_test, perDay: String(form.get("perDay") ?? ""), days: form.getAll("days").map(Number) }));
      setEditing(false);
      router.refresh();
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="px-5 py-3 text-sm text-slate-700">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex flex-wrap items-center gap-2"><strong className="font-medium">{name}</strong>{r.is_test && <TestBadge />}<span>{hold ? heldLabel(hold.per_day, hold.days) : "Ask each time"}</span></span>
        {!editing && <button type="button" onClick={() => setEditing(true)} className={buttonClass("ghost")} aria-label={`Change vehicles kept by ${name}`}>Change</button>}
      </div>
      {editing && (
        <form onSubmit={save} className="mt-3 space-y-3 rounded-xl bg-slate-50 p-4">
          <label className="block text-sm font-medium text-slate-700">Vehicles a day<input name="perDay" type="number" min={0} max={100} defaultValue={hold?.per_day ?? ""} className="mt-1 block h-10 w-28 rounded-lg border border-slate-300 bg-white px-3" /></label>
          <DayPicker name="days" days={hold?.days ?? null} />
          {error && <p role="alert" className="font-medium text-red-700">{error}</p>}
          <div className="flex gap-2"><button type="submit" disabled={busy} className={buttonClass("primary")}>{busy ? "Saving…" : "Save"}</button><button type="button" onClick={() => setEditing(false)} className={buttonClass("ghost")}>Close</button></div>
        </form>
      )}
    </li>
  );
}

function PartnerRates({ name, rates }: { name: string; rates: AdminRate[] }) {
  return (
    <Card title={name} description="What TransVista keeps from each trip. “After fees” takes off about 2% for card or Mobile Money." bodyClassName="relative overflow-x-auto">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead className="border-b border-slate-100 text-xs text-slate-600">
          <tr>{["Trip", "Vehicle", "Partner gets", "Fuel and tolls", "Our share", "Customer pays", "We keep", "After fees", ""].map((h, i) => <th key={h || i} scope="col" className="px-4 py-3 font-semibold">{h || <span className="sr-only">Edit</span>}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-slate-100">{rates.map((r) => <RateRow key={`${r.id}-${r.partner_cost}-${r.extras_cost}-${r.margin_pct}-${r.active}`} rate={r} />)}</tbody>
      </table>
    </Card>
  );
}

function RateRow({ rate: r }: { rate: AdminRate }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ cost: String(r.partner_cost), extras: String(r.extras_cost), margin: String(r.margin_pct), active: r.active });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const we = keeps(r.price, r.partner_cost, r.extras_cost);
  const input = "h-9 w-24 rounded-lg border border-slate-200 px-2 text-sm";

  async function save() {
    setBusy(true);
    setError("");
    try {
      unwrapActionResult(await saveTransportRate(r.id, { cost: Number(draft.cost), extras: Number(draft.extras), margin: Number(draft.margin), active: draft.active }));
      setEditing(false);
      router.refresh();
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  if (editing) {
    return (
      <tr className="bg-slate-50">
        <td className="px-4 py-3">{tripLabel(r.trip)}</td>
        <td className="px-4 py-3">{vehicleLabel(r.vehicle)}</td>
        <td className="px-4 py-3"><input aria-label="Partner gets" inputMode="decimal" value={draft.cost} onChange={(e) => setDraft({ ...draft, cost: e.target.value })} className={input} /></td>
        <td className="px-4 py-3"><input aria-label="Fuel and tolls" inputMode="decimal" value={draft.extras} onChange={(e) => setDraft({ ...draft, extras: e.target.value })} className={input} /></td>
        <td className="px-4 py-3"><input aria-label="Our share, percent" inputMode="decimal" value={draft.margin} onChange={(e) => setDraft({ ...draft, margin: e.target.value })} className={input} /></td>
        <td colSpan={3} className="px-4 py-3">
          <label className="flex items-center gap-2"><input type="checkbox" checked={draft.active} onChange={(e) => setDraft({ ...draft, active: e.target.checked })} />Use for live bookings</label>
          {error && <p role="alert" className="mt-1 text-red-700">{error}</p>}
        </td>
        <td className="whitespace-nowrap px-4 py-3"><button type="button" disabled={busy} onClick={save} className={buttonClass("primary")}>{busy ? "Saving…" : "Save"}</button><button type="button" disabled={busy} onClick={() => setEditing(false)} className={buttonClass("ghost")}>Cancel</button></td>
      </tr>
    );
  }
  return (
    <tr>
      <td className="px-4 py-3 text-slate-800">{tripLabel(r.trip)}{r.note && <span className="block text-xs text-slate-500">{r.note}</span>}</td>
      <td className="px-4 py-3">{vehicleLabel(r.vehicle)}<span className="block text-xs text-slate-500">{r.seats} seats{r.active ? "" : ", off"}</span></td>
      <td className="px-4 py-3 tabular-nums">{cedis(r.partner_cost)}</td>
      <td className="px-4 py-3 tabular-nums">{r.extras_cost ? cedis(r.extras_cost) : "Included"}</td>
      <td className="px-4 py-3 tabular-nums">{r.margin_pct}%</td>
      <td className="px-4 py-3 tabular-nums">{cedis(r.price)}</td>
      <td className="px-4 py-3 font-semibold tabular-nums text-emerald-700">{cedis(we)}</td>
      <td className="px-4 py-3 tabular-nums">{cedis(Math.round(we - r.price * PAYMENT_FEE))}</td>
      <td className="px-4 py-3"><button type="button" onClick={() => setEditing(true)} className={buttonClass("ghost")}>Edit</button></td>
    </tr>
  );
}
