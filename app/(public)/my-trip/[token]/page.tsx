import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PayShell } from "@/components/payments/PayShell";
import { AutoRefresh } from "@/components/transport/AutoRefresh";
import { QuoteAnswer } from "@/components/trip-builder/QuoteAnswer";
import { cedis, travelDay, vehicleLabel } from "@/content/transport";
import { quantityLabel, tripLabel } from "@/content/tripBuilder";
import { isUuid, requireTransportAccess, transportRpc } from "@/lib/transport/server";
import type { PlanState, TripView } from "@/lib/transport/trips";
import { whatsappLink } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Your trip", robots: { index: false, follow: false }, referrer: "no-referrer" };

const copy: Record<PlanState, { title: string; body: string }> = {
  waiting: { title: "We’re confirming your trip", body: "We’re asking each partner. They usually answer between 8 am and 6 pm. This page updates by itself, so keep the link." },
  attention: { title: "We’re working on your trip", body: "Our team is sorting out one or more parts and will contact you. You can see each part below." },
  quoted: { title: "We have a price for you", body: "Please say yes or no below. Nothing is added unless you say yes." },
  confirmed: { title: "Your trip is confirmed", body: "Every part is confirmed. We’ll contact you with how to pay the deposit. Please don’t pay anyone else." },
  cancelled: { title: "This trip is cancelled", body: "If you didn’t expect this, please message us." },
  completed: { title: "Thank you for travelling with us", body: "We hope you had a great time." },
};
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
  const row = "flex items-start justify-between gap-4 py-3";

  return (
    <PayShell title={copy[t.state].title}>
      {open && <AutoRefresh />}
      {t.isTest && <p className="mb-4 text-sm font-semibold text-brand-orange-800">Test trip</p>}
      <p className="text-base leading-7 text-body" role="status">{copy[t.state].body}</p>

      {quotes.map((q) => (
        <div key={q.id} className="mt-6 rounded-2xl border border-brand-orange-200 bg-brand-orange-50 p-5">
          <p className="text-base font-semibold text-ink">{q.name}: {cedis(q.price)}</p>
          <p className="mt-1 text-sm text-body">Your total would become {cedis(t.total + q.price)}.</p>
          <QuoteAnswer token={token} itemId={q.id} name={q.name} />
        </div>
      ))}

      <h2 className="mt-8 font-display text-xl font-semibold text-ink">{tripLabel(t.trip)}</h2>
      <p className="mt-1 text-base text-body">{travelDay(t.date)}, {t.time}. {t.people} {t.people === 1 ? "person" : "people"}.</p>
      <ul className="mt-4 divide-y divide-slate-200 border-y border-slate-200">
        {t.transport && (
          <li className={row}>
            <div><p className="text-base font-semibold text-ink">{vehicleLabel(t.transport.vehicle)}</p>
              <p className="text-sm text-slate-600">Pickup: {t.transport.pickup}</p>
              {open && <p className="text-sm text-slate-600">{rideState[t.transport.status]}</p>}
              {t.transport.driver && <p className="mt-1 text-sm leading-6 text-body">Driver: {t.transport.driver.name}, number plate <strong>{t.transport.driver.plate}</strong>, <a className="font-semibold text-indigo underline" href={`tel:${t.transport.driver.phone.replace(/[^+\d]/g, "")}`}>{t.transport.driver.phone}</a>. Check the plate before you get in.</p>}
            </div>
            <p className="shrink-0 text-base font-semibold text-ink">{cedis(t.transport.price)}</p>
          </li>
        )}
        {items.map((i) => (
          <li key={i.id} className={row}>
            <div><p className="text-base font-semibold text-ink">{i.name}</p>
              <p className="text-sm text-slate-600">{[quantityLabel(i.quantity, i.unitLabel), open ? itemState[i.state] : ""].filter(Boolean).join(". ")}</p></div>
            <p className="shrink-0 text-base font-semibold text-ink">{cedis(i.price)}</p>
          </li>
        ))}
        <li className={row}><p className="text-base font-semibold text-ink">Total</p><p className="shrink-0 text-right"><strong className="text-xl text-ink">{cedis(t.total)}</strong>{t.people > 1 && t.total > 0 && <span className="block text-sm text-slate-600">About {cedis(Math.ceil(t.total / t.people))} per person</span>}</p></li>
      </ul>
      {t.request && <p className="mt-4 text-base leading-7 text-body"><strong>You also asked for:</strong> {t.request}</p>}
      <p className="mt-4 text-sm text-slate-600">Reference {t.reference}</p>
      <a href={whatsappLink(`Hello TransVista Africa, I have a question about my trip ${t.reference}.`)} target="_blank" rel="noopener noreferrer" className="mt-6 inline-flex h-12 items-center justify-center rounded-full border border-indigo px-6 text-base font-semibold text-indigo transition-colors hover:bg-indigo hover:text-ivory">Change something or ask us</a>
    </PayShell>
  );
}
