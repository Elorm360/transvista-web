import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PayShell } from "@/components/payments/PayShell";
import { AutoRefresh } from "@/components/transport/AutoRefresh";
import { PhoneLink } from "@/components/transport/PhoneLink";
import { TripFacts } from "@/components/transport/TripFacts";
import { cedis } from "@/content/transport";
import { isUuid, requireTransportAccess, transportRpc, type BookingView } from "@/lib/transport/server";
import { whatsappLink } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Your transport booking", robots: { index: false, follow: false }, referrer: "no-referrer" };

const copy: Record<BookingView["status"], { title: string; body: string }> = {
  searching: { title: "We’re confirming your vehicle", body: "We’ve asked a transport partner. They usually answer between 8 am and 6 pm. This page updates by itself, so keep the link." },
  accepted: { title: "Your vehicle is confirmed", body: "We’ll contact you with how to pay the deposit. Please don’t pay anyone else." },
  no_partner: { title: "We’re still looking", body: "Our usual partners can’t take this trip. Our team is looking for another vehicle and will contact you." },
  cancelled: { title: "This booking is cancelled", body: "If you didn’t expect this, please message us." },
  completed: { title: "Thank you for travelling with us", body: "We hope the trip went well." },
};

export default async function TransportBookingPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  await requireTransportAccess();
  if (!isUuid(token)) notFound();
  const b = await transportRpc<BookingView | null>("transport_booking_view", { p_token: token });
  if (!b) notFound();

  return (
    <PayShell title={copy[b.status].title}>
      {["searching", "no_partner", "accepted"].includes(b.status) && <AutoRefresh />}
      {b.isTest && <p className="mb-4 text-sm font-semibold text-brand-orange-800">Test booking</p>}
      <p className="mb-6 text-base leading-7 text-body" role="status">{copy[b.status].body}</p>
      <TripFacts trip={b} extra={[["Price", cedis(b.price)], ["Reference", b.reference]]} />
      {b.status === "accepted" && (
        <div className="mt-6">
          <h2 className="font-display text-xl font-semibold text-ink">Your driver</h2>
          {b.driver ? (
            <p className="mt-2 text-base leading-7 text-body">{b.driver.name}, {b.driver.car && `${b.driver.car}, `}number plate <strong>{b.driver.plate}</strong>.{b.driver.phone && <> Phone <PhoneLink phone={b.driver.phone} />.</>} Check the number plate before you get in.</p>
          ) : (
            <p className="mt-2 text-base leading-7 text-body">The driver’s name and number plate will appear here before your trip.</p>
          )}
        </div>
      )}
      <a href={whatsappLink(`Hello TransVista Africa, I have a question about my transport booking ${b.reference}.`)} target="_blank" rel="noopener noreferrer" className="mt-6 inline-flex h-12 items-center justify-center rounded-full border border-indigo px-6 text-base font-semibold text-indigo transition-colors hover:bg-indigo hover:text-ivory">Ask us on WhatsApp</a>
    </PayShell>
  );
}
