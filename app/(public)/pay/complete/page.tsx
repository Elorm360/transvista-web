import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, Clock, XCircle } from "lucide-react";
import { PayShell } from "@/components/payments/PayShell";
import { brand } from "@/constants/config/brand";
import { checkPayment, formatAmount } from "@/lib/payments/paystack";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Payment status",
  robots: { index: false, follow: false },
};

// Paystack sends people back here with ?reference=…&trxref=…
type Props = { searchParams: Promise<{ reference?: string; trxref?: string }> };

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
  if (status === "success") {
    return (
      <PayShell title="Payment received. Thank you!">
        <CheckCircle2 className="h-12 w-12 text-success" aria-hidden />
        <p className="mt-4 text-body">
          We have received <strong>{formatAmount(currency, amount)}</strong> for booking <strong>{reference}</strong>.
          {receipt ? <> Your receipt number is <strong>{receipt}</strong>.</> : null} Paystack has also emailed you a
          payment receipt.
        </p>
        <p className="mt-4 text-body">
          Booked in the TransVista app? Go back to it to see your updated trip. Questions?{" "}
          <Link href="/contact" className="font-semibold text-indigo underline">Contact us</Link>.
        </p>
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
      </PayShell>
    );
  }

  return (
    <PayShell title="We’re waiting for your payment">
      <Clock className="h-12 w-12 text-sunrise-text" aria-hidden />
      <p className="mt-4 text-body">
        We have not received the payment for booking <strong>{reference}</strong> yet. If you chose Mobile Money,
        approve the prompt on your phone, then{" "}
        <Link href={`/pay/complete?reference=${encodeURIComponent(payment)}`} className="font-semibold text-indigo underline">
          check again
        </Link>
        .
      </p>
    </PayShell>
  );
}
