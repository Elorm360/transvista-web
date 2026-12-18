import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PayShell } from "@/components/payments/PayShell";
import { isUnsubscribeToken, unsubscribeByToken } from "@/lib/family/unsubscribe";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Email preferences",
  robots: { index: false, follow: false },
};

type Props = { searchParams: Promise<{ t?: string; done?: string; error?: string }> };

async function unsubscribe(formData: FormData) {
  "use server";
  const token = String(formData.get("t") ?? "");
  let found = false;
  try {
    found = await unsubscribeByToken(token);
  } catch {
    redirect(`/unsubscribe?t=${encodeURIComponent(token)}&error=1`);
  }
  redirect(found ? "/unsubscribe?done=1" : "/unsubscribe");
}

export default async function UnsubscribePage({ searchParams }: Props) {
  const { t, done, error } = await searchParams;

  if (done) {
    return (
      <PayShell title="You're unsubscribed">
        <p className="text-body">
          You won&apos;t get TransVista Family trip emails any more. Changed your mind? Email{" "}
          <a href="mailto:info@transvistaafrica.com" className="font-semibold text-indigo underline">info@transvistaafrica.com</a>{" "}
          and we&apos;ll add you back.
        </p>
      </PayShell>
    );
  }

  if (!isUnsubscribeToken(t)) {
    return (
      <PayShell title="This link isn't complete">
        <p className="text-body">
          Please use the Unsubscribe link at the bottom of one of our emails, or email{" "}
          <a href="mailto:info@transvistaafrica.com" className="font-semibold text-indigo underline">info@transvistaafrica.com</a>{" "}
          and we&apos;ll take you off the list.
        </p>
      </PayShell>
    );
  }

  return (
    <PayShell title="Stop TransVista trip emails?">
      <p className="text-body">
        You&apos;ll no longer get emails about new TransVista group trips. Booking emails for trips you&apos;ve
        already booked will still reach you.
      </p>
      {error && (
        <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          Something went wrong. Please try again.
        </p>
      )}
      <form action={unsubscribe} className="mt-6 flex flex-col gap-3 sm:flex-row">
        <input type="hidden" name="t" value={t} />
        <button
          type="submit"
          className="inline-flex h-12 items-center justify-center rounded-full bg-brand-blue-600 px-6 text-sm font-semibold text-white transition hover:bg-brand-blue-700"
        >
          Unsubscribe
        </button>
        <Link
          href="/"
          className="inline-flex h-12 items-center justify-center rounded-full border border-slate-300 px-6 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
        >
          Keep me in the Family
        </Link>
      </form>
    </PayShell>
  );
}
