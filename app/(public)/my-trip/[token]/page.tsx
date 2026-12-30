import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PayBox } from "@/components/payments/PayBox";
import { PayShell } from "@/components/payments/PayShell";
import { AutoRefresh } from "@/components/transport/AutoRefresh";
import { PhoneLink } from "@/components/transport/PhoneLink";
import { TripRoute } from "@/components/trip-builder/TripRoute";
import { QuoteAnswer } from "@/components/trip-builder/QuoteAnswer";
import { cedis, clockTime, travelDay, vehicleLabel } from "@/content/transport";
import { quantityLabel, tripLabel } from "@/content/tripBuilder";
import { isUuid, requireTransportAccess, transportRpc } from "@/lib/transport/server";
import type { PlanState, TripView } from "@/lib/transport/trips";
import { whatsappLink } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Your trip", robots: { index: false, follow: false }, referrer: "no-referrer" };

const copy: Record<PlanState, { title: string; body: string }> = {
  held: { title: "Pay to confirm your trip", body: "Your trip is confirmed as soon as your payment goes through." },
  waiting: { title: "We’re confirming your trip", body: "We’re asking each partner. They usually answer between 8 am and 6 pm. This page updates by itself, so keep the link." },
  attention: { title: "We’re working on your trip", body: "Our team is sorting out one or more parts and will contact you. You can see each part below." },
  quoted: { title: "We have a price for you", body: "Please say yes or no below. Nothing is added unless you say yes." },
  confirmed: { title: "Your trip is confirmed", body: "Every part is confirmed. Please pay only here on this page, never to a driver or guide." },
  cancelled: { title: "This trip is cancelled", body: "If you didn’t expect this, please message us." },
  completed: { title: "Thank you for travelling with us", body: "We hope you had a great time." },
};
const released = { title: "We’ve let these places go", body: "We kept them for 30 minutes and no payment arrived. You can book the trip again. If you have just paid, your payment will show here by itself." };
const itemState = { ours: "We’ll arrange this", asked: "Waiting for the partner", confirmed: "Confirmed", changing: "We’re finding another option", quoted: "" };
const rideState = { searching: "Waiting for the partner", accepted: "Confirmed", no_partner: "We’re finding another vehicle", cancelled: "", completed: "" };

export default async function MyTripPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  await requireTransportAccess();
  if (!isUuid(token)) notFound();
  const t = await transportRpc<TripView | null>("trip_view", { p_token: token });
  if (!t) notFound();

  const open = !["cancelled", "completed"].includes(t.state);
  const items = t.items.filter((i) => i.state !== "quoted");
  const quotes = open ? t.items.filter((i) => i.state === "quoted") : [];
  const fullDue = t.due > 0 && t.due >= t.total - t.paid;
  const balance = Math.max(t.total - t.paid, 0);
  const driver = t.transport?.driver ?? null;
  const showPeople = ["confirmed", "completed"].includes(t.state) && (t.transport !== null || t.hosts.length > 0);
  const words = t.released ? released : copy[t.state];
  const row = "flex items-start justify-between gap-4 py-3";

  return (
    <PayShell title={words.title}>
      {(open || t.released) && <AutoRefresh />}
      {t.isTest && <p className="mb-4 text-sm font-semibold text-brand-orange-800">Test trip</p>}
      <p className="text-base leading-7 text-body" role="status">{t.state === "held" && t.heldUntil && <>We’re keeping your places until <strong className="text-ink">{clockTime(t.heldUntil)}</strong>. </>}{words.body}</p>
      {t.released && <Link href="/build-trip" className="mt-6 inline-flex h-12 items-center justify-center rounded-full bg-indigo px-6 text-base font-semibold text-ivory">Book again</Link>}

      {quotes.map((q) => (
        <div key={q.id} className="mt-6 rounded-2xl border border-brand-orange-200 bg-brand-orange-50 p-5">
          <p className="text-base font-semibold text-ink">{q.name}: {cedis(q.price)}</p>
          <p className="mt-1 text-sm text-body">Your total would become {cedis(t.total + q.price)}.</p>
          <QuoteAnswer token={token} itemId={q.id} name={q.name} />
        </div>
      ))}

      {t.due > 0 && (
        <section className="mt-6 rounded-2xl border border-brand-orange-200 bg-brand-orange-50 p-5" aria-label="Payment">
          <p className="text-base font-semibold text-ink">{t.paid > 0 ? "Left to pay" : t.state === "held" ? (fullDue ? "Pay now to confirm" : "Pay the deposit to confirm") : fullDue ? "Pay now to hold your trip" : "Pay the deposit to hold your trip"}</p>
          <p className="mt-1 font-display text-3xl font-semibold text-ink">{cedis(t.due)}</p>
          <p className="mt-1 text-sm leading-6 text-body">{t.paid > 0 ? "Due 7 days before you travel. You can pay it any time before then." : fullDue ? "You travel within 7 days, so the full amount is due now." : `The other ${cedis(balance - t.due)} is due 7 days before you travel.`} Pay with Mobile Money or a card.</p>
          <PayBox token={token} amount={t.due} label={cedis(t.due)} test={t.isTest} />
        </section>
      )}
      {t.state === "confirmed" && t.paid > 0 && balance === 0 && <p className="mt-6 rounded-2xl bg-ivory p-5 text-base font-semibold text-ink">Paid in full. Thank you!</p>}

      {showPeople && (
        <section className="mt-8" aria-labelledby="who">
          <h2 id="who" className="font-display text-xl font-semibold text-ink">Who you’ll meet</h2>
          {t.paid <= 0 && <p className="mt-1 text-base leading-7 text-body">Phone numbers appear here once you have paid.</p>}
          <ul className="mt-3 divide-y divide-slate-200 rounded-2xl bg-ivory px-5">
            {t.transport && (
              <li className="py-4 text-base leading-7 text-body">
                <p className="font-semibold text-ink">Your driver{driver && `: ${driver.name}`}</p>
                {driver ? (
                  <>
                    <p>{driver.car ? `${driver.car}, number plate ` : "Number plate "}<strong className="text-ink">{driver.plate}</strong>. Check the plate before you get in.</p>
                    <p>Picks you up at {t.transport.time} from {t.transport.pickup}.</p>
                    {driver.phone && <p>Phone <PhoneLink phone={driver.phone} /></p>}
                  </>
                ) : <p>The driver’s name, car and number plate will appear here before your trip.</p>}
              </li>
            )}
            {t.hosts.map((h) => (
              <li key={h.partner} className="py-4 text-base leading-7 text-body">
                <p className="font-semibold text-ink">{h.items}: {h.name ? `${h.name}, ${h.partner}` : h.partner}</p>
                {h.name ? <p>Meet at {h.time}, {h.place}.</p> : <p>Who you’ll meet, where and when will appear here before your trip.</p>}
                {h.phone && <p>Phone <PhoneLink phone={h.phone} /></p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {open && t.transport && t.transport.status !== "cancelled" && (
        <section className="mt-8" aria-labelledby="route">
          <h2 id="route" className="font-display text-xl font-semibold text-ink">Your route</h2>
          <p className="mb-3 mt-1 text-base leading-7 text-body">See your stops on a map, with driving times.</p>
          <TripRoute token={token} />
        </section>
      )}

      <h2 className="mt-8 font-display text-xl font-semibold text-ink">{tripLabel(t.trip)}</h2>
      <p className="mt-1 text-base text-body">{travelDay(t.date)}, {t.time}. {t.people} {t.people === 1 ? "person" : "people"}{t.children > 0 && `, including ${t.children} ${t.children === 1 ? "child" : "children"}`}.</p>
      <ul className="mt-4 divide-y divide-slate-200 border-y border-slate-200">
        {t.transport && (
          <li className={row}>
            <div><p className="text-base font-semibold text-ink">{vehicleLabel(t.transport.vehicle)}</p>
              <p className="text-sm text-slate-600">Pickup: {t.transport.pickup}</p>
              {open && <p className="text-sm text-slate-600">{t.state === "held" ? "Kept for you" : rideState[t.transport.status]}</p>}
            </div>
            <p className="shrink-0 text-base font-semibold text-ink">{cedis(t.transport.price)}</p>
          </li>
        )}
        {items.map((i) => (
          <li key={i.id} className={row}>
            <div><p className="text-base font-semibold text-ink">{i.name}</p>
              <p className="text-sm text-slate-600">{[quantityLabel(i.quantity, i.unitLabel), !open ? "" : t.state === "held" && i.state === "confirmed" ? "Kept for you" : itemState[i.state]].filter(Boolean).join(". ")}</p></div>
            <p className="shrink-0 text-base font-semibold text-ink">{cedis(i.price)}</p>
          </li>
        ))}
        <li className={row}><p className="text-base font-semibold text-ink">Total</p><p className="shrink-0 text-right"><strong className="text-xl text-ink">{cedis(t.total)}</strong>{t.people > 1 && t.total > 0 && <span className="block text-sm text-slate-600">About {cedis(Math.ceil(t.total / t.people))} per person</span>}</p></li>
        {t.paid > 0 && <li className={row}><p className="text-base text-ink">Paid</p><p className="shrink-0 text-base font-semibold text-ink">{cedis(t.paid)}</p></li>}
      </ul>
      {t.request && <p className="mt-4 text-base leading-7 text-body"><strong>You also asked for:</strong> {t.request}</p>}
      <p className="mt-4 text-sm text-slate-600">Reference {t.reference}</p>
      <a href={whatsappLink(`Hello TransVista Africa, I have a question about my trip ${t.reference}.`)} target="_blank" rel="noopener noreferrer" className="mt-6 inline-flex h-12 items-center justify-center rounded-full border border-indigo px-6 text-base font-semibold text-indigo transition-colors hover:bg-indigo hover:text-ivory">Change something or ask us</a>
    </PayShell>
  );
}
