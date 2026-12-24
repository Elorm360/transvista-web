import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Lock } from "lucide-react";
import { PayShell } from "@/components/payments/PayShell";
import { brand } from "@/constants/config/brand";
import { formatAmount, isPayToken, quotePayment, startPayment } from "@/lib/payments/paystack";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Pay for your trip",
  robots: { index: false, follow: false },
};

type Props = {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ error?: string }>;
};

async function pay(formData: FormData) {
  "use server";
  const token = String(formData.get("token") ?? "");
  if (!isPayToken(token)) notFound();
  const started = await startPayment(token);
  if (!started.ok) redirect(`/pay/${token}?error=${encodeURIComponent(started.error)}`);
  redirect(started.data.url);
}

export default async function PayPage({ params, searchParams }: Props) {
  const { token } = await params;
  const { error } = await searchParams;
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
          <dt className="text-body/70">Trip</dt>
          <dd className="font-semibold text-ink">{q.title}</dd>
        </div>
        <div>
          <dt className="text-body/70">Booking reference</dt>
          <dd className="font-semibold text-ink">{q.reference}</dd>
        </div>
        {q.total !== null && (
          <div>
            <dt className="text-body/70">Trip total</dt>
            <dd className="font-semibold text-ink">{formatAmount(q.currency, Number(q.total))}</dd>
          </div>
        )}
        <div>
          <dt className="text-body/70">Paid so far</dt>
          <dd className="font-semibold text-ink">{formatAmount(q.currency, q.amountPaid)}</dd>
        </div>
      </dl>

      {q.payable ? (
        <form action={pay} className="mt-6">
          <input type="hidden" name="token" value={token} />
          <p className="text-sm font-semibold uppercase tracking-wider text-sunrise-text">Amount due now</p>
          <p className="mt-1 font-display text-4xl font-semibold text-ink">{formatAmount(q.currency, q.amountDue)}</p>
          <p className="mt-3 text-body">
            Pay with MTN MoMo, Telecel Cash, AirtelTigo Money or a Visa or Mastercard card on Paystack’s secure page.
          </p>
          {error && (
            <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>
          )}
          <button
            type="submit"
            className="mt-6 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-sunrise px-[26px] text-base font-semibold text-indigo-deep transition-colors hover:bg-sunrise-hover sm:w-auto"
          >
            Pay {formatAmount(q.currency, q.amountDue)}
          </button>
          <p className="mt-4 flex items-center gap-2 text-sm text-body/80">
            <Lock className="h-4 w-4" aria-hidden /> Secured by Paystack. TransVista never sees your card or PIN.
          </p>
        </form>
      ) : (
        <p className="mt-6 text-body">{q.reason}</p>
      )}

      <p className="mt-8 text-sm text-body/80">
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

