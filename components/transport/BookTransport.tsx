"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { bookTransport, getTransportOptions } from "@/app/actions/transport";
import { cardClass, errorClass, fieldClass, labelClass } from "@/components/transport/fields";
import { NewsletterCheckbox } from "@/components/forms/NewsletterCheckbox";
import { Button } from "@/components/ui/button";
import { cedis, transportTrips, vehicleLabel } from "@/content/transport";
import { unwrapActionResult } from "@/lib/actions/result";
import { whatsappLink } from "@/lib/whatsapp";

type Option = { vehicle: string; seats: number; price: number };
const link = "font-semibold text-brand-blue-800 underline";
const messageOf = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong. Please try again.");

export function BookTransport({ testMode }: { testMode: boolean }) {
  const router = useRouter();
  const [trip, setTrip] = useState({ trip: "", date: "", passengers: 1 });
  const [options, setOptions] = useState<Option[] | null>(null);
  const [choice, setChoice] = useState<Option | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const needsDropoff = transportTrips.find((t) => t.value === trip.trip)?.needsDropoff ?? false;

  function change(next: Partial<typeof trip>) {
    setTrip({ ...trip, ...next });
    setOptions(null);
    setChoice(null);
    setError("");
  }

  async function findPrices(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setChoice(null);
    try {
      setOptions(unwrapActionResult(await getTransportOptions(trip)));
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  async function book(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!choice) return;
    const form = new FormData(event.currentTarget);
    const text = (key: string) => String(form.get(key) ?? "");
    setBusy(true);
    setError("");
    try {
      const { token } = unwrapActionResult(await bookTransport({
        ...trip, vehicle: choice.vehicle, price: choice.price, time: text("time"), pickup: text("pickup"), dropoff: text("dropoff"),
        fullName: text("fullName"), email: text("email"), phone: text("phone"), notes: text("notes"),
        agreed: form.get("agreed") === "on", newsletter: form.get("newsletter") === "on", website: text("website"),
      }));
      router.push(`/transport/${token}`);
    } catch (e) {
      setError(messageOf(e));
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {testMode && <p className="rounded-xl border border-brand-orange-200 bg-brand-orange-50 p-4 text-sm text-slate-800"><strong>Test mode.</strong> The companies are made up and nobody is contacted.</p>}

      <form onSubmit={findPrices} className={cardClass}>
        <h2 className="font-display text-2xl font-semibold text-brand-blue-600">Your trip</h2>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <label className={`${labelClass} sm:col-span-2`}>Where to?
            <select required value={trip.trip} onChange={(e) => change({ trip: e.target.value })} className={fieldClass}>
              <option value="">Choose a trip</option>
              {transportTrips.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </label>
          <label className={labelClass}>Travel date<input type="date" required value={trip.date} onChange={(e) => change({ date: e.target.value })} className={fieldClass} /></label>
          <label className={labelClass}>How many people?<input type="number" required min={1} max={60} value={trip.passengers || ""} onChange={(e) => change({ passengers: Number(e.target.value) })} className={fieldClass} /></label>
        </div>
        <Button type="submit" disabled={busy} className="mt-6 w-full sm:w-auto">{busy && !choice ? "Checking…" : "See prices"}</Button>
      </form>

      <div aria-live="polite">
        {options?.length === 0 && (
          <div className={cardClass}>
            <p className="text-lg font-semibold text-brand-blue-600">No vehicle for that trip yet</p>
            <p className="mt-2 text-base leading-7 text-slate-600">Try a later date or a smaller group, or <a className={link} href={whatsappLink("Hello TransVista Africa, I need transport and couldn’t find a vehicle online.")} target="_blank" rel="noopener noreferrer">ask us on WhatsApp</a>.</p>
          </div>
        )}
        {options && options.length > 0 && (
          <fieldset className={cardClass}>
            <legend className="float-left font-display text-2xl font-semibold text-brand-blue-600">Choose your vehicle</legend>
            <div className="clear-both space-y-3 pt-4">
              {options.map((o) => (
                <label key={o.vehicle} className="flex cursor-pointer items-center gap-4 rounded-2xl border border-slate-200 p-4 transition hover:border-brand-orange-300 has-checked:border-brand-blue-600 has-checked:bg-brand-blue-50">
                  <input type="radio" name="vehicle" checked={choice?.vehicle === o.vehicle} onChange={() => setChoice(o)} className="h-5 w-5 accent-brand-blue-600" />
                  <span className="flex-1"><span className="block text-base font-semibold text-slate-900">{vehicleLabel(o.vehicle)}</span><span className="text-sm text-slate-600">Up to {o.seats} people, with a driver</span></span>
                  <strong className="text-lg text-brand-blue-600">{cedis(o.price)}</strong>
                </label>
              ))}
            </div>
            <p className="mt-4 text-sm leading-6 text-slate-600">Price for the whole vehicle, fuel and driver included. It won’t change after you book.</p>
          </fieldset>
        )}
      </div>

      {choice && (
        <form onSubmit={book} className={cardClass}>
          <h2 className="font-display text-2xl font-semibold text-brand-blue-600">Pickup and contact</h2>
          <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <label className={labelClass}>Pickup place<input name="pickup" required minLength={3} maxLength={200} placeholder="Hotel, address or landmark" className={fieldClass} /></label>
            <label className={labelClass}>Pickup time<input name="time" type="time" required className={fieldClass} /></label>
            {needsDropoff && <label className={`${labelClass} sm:col-span-2`}>Going to<input name="dropoff" required minLength={3} maxLength={200} className={fieldClass} /></label>}
            <label className={labelClass}>Full name<input name="fullName" required minLength={2} maxLength={120} autoComplete="name" className={fieldClass} /></label>
            <label className={labelClass}>WhatsApp or phone number<input name="phone" type="tel" required minLength={7} maxLength={30} autoComplete="tel" className={fieldClass} /></label>
            <label className={`${labelClass} sm:col-span-2`}>Email address<input name="email" type="email" required maxLength={254} autoComplete="email" className={fieldClass} /></label>
            <label className={`${labelClass} sm:col-span-2`}>Anything the driver should know? (optional)<input name="notes" maxLength={500} placeholder="For example: flight number, luggage, child seat" className={fieldClass} /></label>
          </div>
          <label className="mt-5 flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-6 text-slate-700">
            <input name="agreed" type="checkbox" required className="mt-1 h-4 w-4 shrink-0 accent-brand-blue-600" />
            <span>I accept the <Link href="/policies/payment-booking-refunds" target="_blank" className={link}>Payment, Booking & Refund Policy</Link>. TransVista may share my trip details with the transport partner, as set out in the <Link href="/privacy" target="_blank" className={link}>Privacy Policy</Link>.</span>
          </label>
          <NewsletterCheckbox className="mt-3" />
          <Button type="submit" size="lg" disabled={busy} className="mt-6 w-full sm:w-auto">{busy ? "Sending…" : `Request this trip for ${cedis(choice.price)}`}</Button>
          <p className="mt-3 text-sm text-slate-600">Nothing to pay until a vehicle is confirmed.</p>
        </form>
      )}
      {error && <p role="alert" className={errorClass}>{error}</p>}
    </div>
  );
}
