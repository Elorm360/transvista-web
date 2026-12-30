import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PayBox } from "@/components/payments/PayBox";
import { PayShell } from "@/components/payments/PayShell";
import { brand } from "@/constants/config/brand";
import { formatAmount, isPayToken, quotePayment } from "@/lib/payments/paystack";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Pay for your trip",
  robots: { index: false, follow: false },
};

type Props = {
  params: Promise<{ token: string }>;
};

export default async function PayPage({ params }: Props) {
  const { token } = await params;
  if (!isPayToken(token)) notFound();

  const quote = await quotePayment(token);
  if (!quote.ok) {
    return (
      <PayShell title="This payment link is not valid">
        <p className="text-body">
          Please use the latest link in your payment email, or contact us on{" "}
          <a className="font-semibold text-indigo underline" href={brand.contact.phoneHref}>{brand.contact.phoneDisplay}</a>.
        </p>
      </PayShell>
    );
  }

  const q = quote.data;
  return (
    <PayShell title={q.payable ? `Hi ${q.name}, pay for your trip` : "Nothing to pay online right now"}>
      {q.test && <p className="mb-4 text-sm font-semibold text-brand-orange-800">Test payment. No real money is taken.</p>}
      <dl className="grid gap-3 rounded-2xl bg-ivory p-5 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-body">Trip</dt>
          <dd className="font-semibold text-ink">{q.title}</dd>
        </div>
        <div>
          <dt className="text-body">Booking reference</dt>
          <dd className="font-semibold text-ink">{q.reference}</dd>
        </div>
        {q.total !== null && (
          <div>
            <dt className="text-body">Trip total</dt>
            <dd className="font-semibold text-ink">{formatAmount(q.currency, Number(q.total))}</dd>
          </div>
        )}
        <div>
          <dt className="text-body">Paid so far</dt>
          <dd className="font-semibold text-ink">{formatAmount(q.currency, q.amountPaid)}</dd>
        </div>
      </dl>

      {q.payable ? (
        <div className="mt-6">
          <p className="text-sm font-semibold uppercase tracking-wider text-sunrise-text">Amount due now</p>
          <p className="mt-1 font-display text-4xl font-semibold text-ink">{formatAmount(q.currency, q.amountDue)}</p>
          <PayBox token={token} amount={q.amountDue} label={formatAmount(q.currency, q.amountDue)} test={q.test} startOpen />
        </div>
      ) : (
        <p className="mt-6 text-body">{q.reason}</p>
      )}

      <p className="mt-8 text-sm text-body">
        {q.kind === "plan" ? (
          <Link href={`/my-trip/${token}`} className="font-semibold text-indigo underline">Back to your trip</Link>
        ) : (
          <>
            Prefer to pay by transfer? Use the Mobile Money details in your payment email, or{" "}
            <Link href="/contact" className="font-semibold text-indigo underline">contact us</Link>.
          </>
        )}
      </p>
    </PayShell>
  );
}

