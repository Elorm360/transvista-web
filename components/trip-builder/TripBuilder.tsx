"use client";

import { useRef, useState } from "react";
import { Zap } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { bookTrip, getTripCatalog } from "@/app/actions/tripBuilder";
import { cardClass, errorClass, fieldClass, labelClass } from "@/components/transport/fields";
import { NewsletterCheckbox } from "@/components/forms/NewsletterCheckbox";
import { Button } from "@/components/ui/button";
import { cedis, travelDay, vehicleLabel } from "@/content/transport";
import { builderTrips, dayLoad, hoursLabel, notInTotal, realRequest, serviceKinds, servicePrice, unitPriceLabel, type ServiceKind } from "@/content/tripBuilder";
import { unwrapActionResult } from "@/lib/actions/result";
import type { TripCatalog } from "@/lib/transport/trips";

type Start = { slug: string; name: string; length: string; trip: string };
const link = "font-semibold text-brand-blue-800 underline";
const heading = "font-display text-2xl font-semibold text-brand-blue-600";
const optionClass = "flex cursor-pointer items-start gap-4 rounded-2xl border border-slate-200 p-4 transition hover:border-brand-orange-300 has-checked:border-brand-blue-600 has-checked:bg-brand-blue-50";
const inputClass = "mt-1 h-5 w-5 shrink-0 accent-brand-blue-600";
const messageOf = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong. Please try again.");

export function TripBuilder({ testMode, starts, initialStart }: { testMode: boolean; starts: Start[]; initialStart: string }) {
  const router = useRouter();
  const choicesRef = useRef<HTMLDivElement>(null);
  const [start, setStart] = useState(initialStart);
  const [basics, setBasics] = useState({ trip: starts.find((s) => s.slug === initialStart)?.trip ?? "", date: "", residents: 2, visitors: 0 });
  const [children, setChildren] = useState(0);
  const [catalog, setCatalog] = useState<TripCatalog | null>(null);
  const [vehicle, setVehicle] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [request, setRequest] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const people = (basics.residents || 0) + (basics.visitors || 0);
  const car = catalog?.transport.find((o) => o.vehicle === vehicle);
  // A tour operator brings their own guide, so a separate one is never charged as well.
  const hasTour = (catalog?.services ?? []).some((s) => s.kind === "tour" && picked.includes(s.id));
  const chosen = serviceKinds.filter(({ kind }) => !(hasTour && kind === "guide")).flatMap(({ kind }) => (catalog?.services ?? []).filter((s) => s.kind === kind && picked.includes(s.id)));
  const priceOf = (s: (typeof chosen)[number]) => servicePrice(s, basics.residents || 0, basics.visitors || 0);
  const load = dayLoad(basics.trip, chosen);
  const total = (car?.price ?? 0) + chosen.reduce((sum, s) => sum + priceOf(s), 0);

  // Confirmed on payment only when every part is kept for us and nothing needs a price.
  const asks = [...(car && !car.instant ? [vehicleLabel(car.vehicle)] : []), ...chosen.filter((s) => !s.instant).map((s) => s.name), ...(realRequest(request) ? ["your request"] : [])];
  const instant = asks.length === 0 && (Boolean(car) || chosen.length > 0);

  function change(next: Partial<typeof basics>) {
    setBasics({ ...basics, ...next });
    setCatalog(null);
    setError("");
  }

  async function loadChoices(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const next = unwrapActionResult(await getTripCatalog(basics));
      setCatalog(next);
      setVehicle(next.transport[0]?.vehicle ?? "");
      setPicked(next.services.filter((s) => start && s.packages.includes(start)).map((s) => s.id));
      requestAnimationFrame(() => choicesRef.current?.focus());
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  function toggle(id: string) {
    setPicked(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]);
  }
  function pickOne(kind: ServiceKind, id: string) {
    const others = new Set(catalog?.services.filter((s) => s.kind === kind).map((s) => s.id));
    setPicked([...picked.filter((x) => !others.has(x)), ...(id ? [id] : [])]);
  }

  async function book(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (key: string) => String(form.get(key) ?? "");
    setBusy(true);
    setError("");
    try {
      const { token } = unwrapActionResult(await bookTrip({
        ...basics, children: children || 0, vehicle, items: chosen.map((s) => s.id), total, request, time: text("time"), pickup: text("pickup"),
        fullName: text("fullName"), email: text("email"), phone: text("phone"), agreed: form.get("agreed") === "on", newsletter: form.get("newsletter") === "on", website: text("website"),
      }));
      router.push(`/my-trip/${token}`);
    } catch (e) {
      setError(messageOf(e));
      setBusy(false);
    }
  }

  const lines: [string, number][] = [...(car ? [[vehicleLabel(car.vehicle), car.price] as [string, number]] : []), ...chosen.map((s) => [s.name, priceOf(s)] as [string, number])];

  return (
    <div>
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-6">
        {testMode && <p className="rounded-xl border border-brand-orange-200 bg-brand-orange-50 p-4 text-sm text-slate-800"><strong>Team test.</strong> The companies and prices are made up, and no partner is contacted. Use your own team email address to get the emails.</p>}

        <form onSubmit={loadChoices} className={cardClass}>
          <fieldset>
            <legend className={heading}>Where would you like to start?</legend>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {[{ slug: "", name: "Start from scratch", length: "Choose everything yourself", trip: "" }, ...starts].map((s) => (
                <label key={s.slug} className={optionClass}>
                  <input type="radio" name="start" checked={start === s.slug} onChange={() => { setStart(s.slug); change(s.trip ? { trip: s.trip } : {}); }} className={inputClass} />
                  <span><span className="block text-base font-semibold text-slate-900">{s.name}</span><span className="text-sm text-slate-600">{s.length}{s.slug && ". Change anything you like."}</span></span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <label className={labelClass}>Where to?
              <select required value={basics.trip} onChange={(e) => { if (starts.find((s) => s.slug === start)?.trip !== e.target.value) setStart(""); change({ trip: e.target.value }); }} className={fieldClass}>
                <option value="">Choose a trip</option>
                {builderTrips.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </label>
            <label className={labelClass}>Travel date<input type="date" required value={basics.date} onChange={(e) => change({ date: e.target.value })} className={fieldClass} />{/^20\d\d-\d\d-\d\d$/.test(basics.date) && <span className="mt-2 block text-sm font-normal text-slate-600" role="status">{travelDay(basics.date)}</span>}</label>
            <label className={labelClass}>Ghanaians<input type="number" required min={0} max={60} value={Number.isNaN(basics.residents) ? "" : basics.residents} onChange={(e) => change({ residents: e.target.valueAsNumber })} className={fieldClass} /></label>
            <label className={labelClass}>Non-Ghanaians<input type="number" required min={0} max={60} value={Number.isNaN(basics.visitors) ? "" : basics.visitors} onChange={(e) => change({ visitors: e.target.valueAsNumber })} className={fieldClass} /></label>
          </div>
          <p className="mt-2 text-sm leading-6 text-slate-600">We ask because many sites in Ghana charge different entry fees.</p>
          <label className={`mt-5 sm:max-w-[calc(50%-10px)] ${labelClass}`}>How many of them are under 12?<input type="number" min={0} max={people || 60} value={Number.isNaN(children) ? "" : children} onChange={(e) => setChildren(e.target.valueAsNumber)} className={fieldClass} /></label>
          {children > 0 && <p className="mt-2 text-sm leading-6 text-slate-600" role="status">The total uses adult prices. We’ll tell the partners that children are coming. Ask us about child prices before you pay.</p>}
          <Button type="submit" disabled={busy} className="mt-6 w-full sm:w-auto">{busy && !catalog ? "Checking…" : "See choices and prices"}</Button>
        </form>
        {error && !catalog && <p role="alert" className={errorClass}>{error}</p>}

        {catalog && (
          <>
            <div ref={choicesRef} tabIndex={-1} className="scroll-mt-28 space-y-6 outline-none" aria-label="Your choices">
              <fieldset className={cardClass}>
                <legend className={`float-left ${heading}`}>Transport</legend>
                <div className="clear-both space-y-3 pt-4">
                  {catalog.transport.length === 0 && <p className="text-base leading-7 text-slate-600">No vehicle for this date and group size yet. Ask for one under “Anything else?” and we’ll send you a price.</p>}
                  {catalog.transport.map((o) => (
                    <label key={o.vehicle} className={optionClass}>
                      <input type="radio" name="vehicle" checked={vehicle === o.vehicle} onChange={() => setVehicle(o.vehicle)} className={inputClass} />
                      <span className="min-w-0 flex-1"><span className="block text-base font-semibold text-slate-900">{vehicleLabel(o.vehicle)}</span><span className="text-sm text-slate-600">Up to {o.seats} people. Driver and fuel included.</span>{o.instant && <InstantTag />}</span>
                      <strong className="text-base text-brand-blue-600">{cedis(o.price)}</strong>
                    </label>
                  ))}
                  <label className={optionClass}><input type="radio" name="vehicle" checked={!vehicle} onChange={() => setVehicle("")} className={inputClass} /><span className="text-base font-semibold text-slate-900">{catalog.transport.length ? "I have my own transport" : "Continue without transport"}</span></label>
                </div>
              </fieldset>

              {serviceKinds.map(({ kind, title, hint, pick, none }) => {
                const services = catalog.services.filter((s) => s.kind === kind);
                if (!services.length) return null;
                if (kind === "guide" && hasTour) return (
                  <section key={kind} className={cardClass}>
                    <h2 className={heading}>{title}</h2>
                    <p className="mt-3 text-base leading-7 text-slate-600" role="status">Your tour operator brings their own guide, so you don’t need to pay for another. If you’d still like one, ask under “Anything else?”.</p>
                  </section>
                );
                return (
                  <fieldset key={kind} className={cardClass}>
                    <legend className={`float-left ${heading}`}>{title}</legend>
                    <div className="clear-both space-y-3 pt-2">
                      {hint && <p className="pb-2 text-base text-slate-600">{hint}</p>}
                      {none && <label className={optionClass}><input type="radio" name={kind} checked={!services.some((s) => picked.includes(s.id))} onChange={() => pickOne(kind, "")} className={inputClass} /><span className="text-base font-semibold text-slate-900">{none}</span></label>}
                      {services.map((s) => (
                        <label key={s.id} className={optionClass}>
                          <input type={pick === "one" ? "radio" : "checkbox"} name={kind} checked={picked.includes(s.id)} onChange={() => (pick === "one" ? pickOne(kind, s.id) : toggle(s.id))} className={inputClass} />
                          <span className="min-w-0 flex-1">
                            <span className="block text-base font-semibold text-slate-900">{s.name}</span>
                            {s.description && <span className="block text-sm leading-6 text-slate-600">{s.description}</span>}
                            <span className="block text-sm leading-6 text-slate-600">{unitPriceLabel(s, cedis)}{s.hours ? `. About ${hoursLabel(Number(s.hours))}` : ""}</span>
                            {s.instant && <InstantTag />}
                          </span>
                          <strong className="shrink-0 text-base text-brand-blue-600">{cedis(priceOf(s))}</strong>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                );
              })}

              <div className={cardClass}>
                <label className="block"><span className={heading}>Anything else? (optional)</span>
                  <span className="mt-2 block text-base leading-7 text-slate-600">Tell us about anything that isn’t listed, such as another stop or a birthday surprise. We’ll send you a price, and it’s only added if you say yes. Leave it empty if there’s nothing.</span>
                  <textarea value={request} onChange={(e) => setRequest(e.target.value)} maxLength={1000} rows={3} className={`${fieldClass} h-auto py-3`} />
                </label>
              </div>
            </div>

            <div role="status">{load.tooFull && <p className="rounded-xl border border-brand-orange-200 bg-brand-orange-50 p-4 text-base leading-7 text-slate-800"><strong>This may be too much for one trip.</strong> Your choices take about {hoursLabel(load.hours)}, and there’s time for about {load.room}. Take something off or choose a longer trip. You can still send it, and our team will help you fit it in.</p>}</div>
            <form onSubmit={book} className={cardClass}>
              <h2 className={heading}>Your details</h2>
              <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
              <div className="mt-5 grid gap-5 sm:grid-cols-2">
                {vehicle && <label className={labelClass}>Pickup place<input name="pickup" required minLength={3} maxLength={200} placeholder="Hotel, address or landmark" className={fieldClass} /></label>}
                <label className={labelClass}>Start time<input name="time" type="time" required className={fieldClass} /></label>
                <label className={labelClass}>Full name<input name="fullName" required minLength={2} maxLength={120} autoComplete="name" className={fieldClass} /></label>
                <label className={labelClass}>WhatsApp or phone number<input name="phone" type="tel" required minLength={7} maxLength={30} autoComplete="tel" className={fieldClass} /></label>
                <label className={labelClass}>Email address<input name="email" type="email" required maxLength={254} autoComplete="email" className={fieldClass} /></label>
              </div>
              <label className="mt-5 flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-6 text-slate-700">
                <input name="agreed" type="checkbox" required className="mt-1 h-4 w-4 shrink-0 accent-brand-blue-600" />
                <span>I accept the <Link href="/policies/payment-booking-refunds" target="_blank" className={link}>Payment, Booking & Refund Policy</Link>. TransVista may share my trip details with the partners I’ve chosen, as set out in the <Link href="/privacy" target="_blank" className={link}>Privacy Policy</Link>.</span>
              </label>
              <NewsletterCheckbox className="mt-3" />
              {error && <p role="alert" className={`mt-5 ${errorClass}`}>{error}</p>}
              <Button type="submit" size="lg" disabled={busy || (!lines.length && !realRequest(request))} className="mt-6 w-full sm:w-auto">{busy ? "Sending…" : instant ? `Book and pay for this trip, ${cedis(total)}` : total ? `Request this trip for ${cedis(total)}` : "Send my request"}</Button>
              <p className="mt-3 text-sm leading-6 text-slate-600">{instant
                ? "We keep your places for 30 minutes while you pay. You pay half now and the rest 7 days before you travel, or everything now if you travel within 7 days."
                : "Nothing to pay until every part is confirmed. Then you pay half to hold the trip, and the rest 7 days before you travel."}</p>
            </form>
          </>
        )}
      </div>

      <aside className="h-fit space-y-5 rounded-[28px] border border-slate-200 bg-white p-6 lg:sticky lg:top-28" aria-label="Your total">
        <h2 className={heading}>Your total</h2>
        {!catalog ? <p className="text-base leading-7 text-slate-600">Tell us where, when and how many people. Your choices and total will show here.</p> : (
          <>
            {lines.length ? (
              <ul className="space-y-2 text-base text-slate-700">{lines.map(([name, price]) => <li key={name} className="flex justify-between gap-4"><span>{name}</span><span className="shrink-0 tabular-nums">{cedis(price)}</span></li>)}</ul>
            ) : <p className="text-base text-slate-600">Nothing chosen yet.</p>}
            <div className="border-t border-slate-200 pt-4" aria-live="polite">
              <p className="flex items-baseline justify-between gap-4"><span className="text-base text-slate-700">Total for {people}</span><strong className="text-2xl text-brand-blue-600">{cedis(total)}</strong></p>
              {people > 1 && <p className="mt-1 text-right text-sm text-slate-600">About {cedis(Math.ceil(total / people))} per person</p>}
              {realRequest(request) && <p className="mt-2 text-sm text-slate-600">Plus your request, once we’ve priced it and you agree.</p>}
            </div>
            {(instant || asks.length > 0) && (
              <div className={`rounded-xl p-4 text-sm leading-6 ${instant ? "bg-emerald-50 text-emerald-900" : "bg-slate-50 text-slate-700"}`} role="status">
                {instant ? <><strong>Instant confirmation.</strong> Your trip is confirmed as soon as you pay.</>
                  : <><strong>We’ll check first:</strong> {asks.join(", ")}. Partners have 30 minutes to answer, between 8 am and 6 pm.</>}
              </div>
            )}
          </>
        )}
        <div className="border-t border-slate-200 pt-4">
          <h3 className="text-base font-semibold text-slate-900">Not in the total</h3>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-6 text-slate-600">{notInTotal.map((t) => <li key={t}>{t}</li>)}</ul>
        </div>
      </aside>
    </div>

      {catalog && (
        <div className="sticky bottom-0 z-40 -mx-6 mt-6 border-t border-slate-200 bg-white px-6 py-4 pr-24 lg:hidden" aria-hidden="true">
          <p className="text-xl font-bold text-brand-blue-600">{cedis(total)}</p>
          <p className="text-sm text-slate-600">{instant ? "Confirmed when you pay" : people > 1 ? `About ${cedis(Math.ceil(total / people))} per person` : "Total for 1 person"}</p>
        </div>
      )}
    </div>
  );
}

const InstantTag = () => <span className="mt-1 flex items-center gap-1 text-sm font-semibold text-emerald-800"><Zap className="h-4 w-4" aria-hidden="true" />Instant confirmation</span>;
