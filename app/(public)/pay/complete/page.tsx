import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, Clock, XCircle } from "lucide-react";
import { PayShell } from "@/components/payments/PayShell";
import { brand } from "@/constants/config/brand";
import { checkPayment, formatAmount, isPayToken } from "@/lib/payments/paystack";
import { emailTripDetails } from "@/lib/transport/notify";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Payment status",
  robots: { index: false, follow: false },
};

// Paystack sends people back here with ?reference=…&trxref=… and, for a trip
// they built themselves, ?trip=… so they can go back to it.
type Props = { searchParams: Promise<{ reference?: string; trxref?: string; trip?: string }> };

export default async function PaymentCompletePage({ searchParams }: Props) {
  const params = await searchParams;
  const payment = (params.reference ?? params.trxref ?? "").trim();
  const result = /^TVPAY-[A-Z0-9-]{8,40}$/.test(payment) ? await checkPayment(payment) : null;

  if (!result || !result.ok) {
    return (
      <PayShell title="We could not find this payment">
        <p className="text-body">
          If money left your account, don’t worry: we will match it to your booking. Please contact us on{" "}
          <a className="font-semibold text-indigo underline" href={brand.contact.phoneHref}>{brand.contact.phoneDisplay}</a>{" "}
          with your booking reference.
        </p>
      </PayShell>
    );
  }

  const { status, receipt, amount, currency, reference } = result.data;
  const trip = typeof params.trip === "string" && isPayToken(params.trip) ? params.trip : null;
  const tripButton = trip && (
    <Link href={`/my-trip/${trip}`} className="mt-6 inline-flex h-12 items-center justify-center rounded-full bg-indigo px-[26px] text-base font-semibold text-ivory">Back to my trip</Link>
  );
  if (status === "success") {
    // Partners may have filled everything in before the customer paid.
    if (trip) await emailTripDetails();
    return (
      <PayShell title="Payment received. Thank you!">
        <CheckCircle2 className="h-12 w-12 text-success" aria-hidden />
        <p className="mt-4 text-body">
          We have received <strong>{formatAmount(currency, amount)}</strong> for booking <strong>{reference}</strong>.
          {receipt ? <> Your receipt number is <strong>{receipt}</strong>.</> : null} Paystack has also emailed you a
          payment receipt.
        </p>
        <p className="mt-4 text-body">
          {trip ? "Your trip page shows what you have paid." : "Booked in the TransVista app? Go back to it to see your updated trip."} Questions?{" "}
          <Link href="/contact" className="font-semibold text-indigo underline">Contact us</Link>.
        </p>
        {tripButton}
      </PayShell>
    );
  }

  if (status === "failed") {
    return (
      <PayShell title="The payment did not go through">
        <XCircle className="h-12 w-12 text-red-600" aria-hidden />
        <p className="mt-4 text-body">
          You have not been charged for booking <strong>{reference}</strong>. Please go back to your payment link and
          try again, or use a different Mobile Money number or card.
        </p>
        {tripButton}
      </PayShell>
    );
  }

  return (
    <PayShell title="We’re waiting for your payment">
      <Clock className="h-12 w-12 text-sunrise-text" aria-hidden />
      <p className="mt-4 text-body">
        We have not received the payment for booking <strong>{reference}</strong> yet. If you chose Mobile Money,
        approve the prompt on your phone, then{" "}
        <Link href={`/pay/complete?reference=${encodeURIComponent(payment)}${trip ? `&trip=${trip}` : ""}`} className="font-semibold text-indigo underline">
          check again
        </Link>
        .
      </p>
    </PayShell>
  );
}
