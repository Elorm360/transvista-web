import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PayShell } from "@/components/payments/PayShell";
import { isUnsubscribeToken, unsubscribeByToken } from "@/lib/family/unsubscribe";
import { rejoinByToken } from "@/lib/family/rejoin";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Email preferences",
  robots: { index: false, follow: false },
};

type Props = { searchParams: Promise<{ t?: string; done?: string; error?: string; rejoin?: string }> };

async function unsubscribe(formData: FormData) {
  "use server";
  const token = String(formData.get("t") ?? "");
  let found = false;
  try {
    found = await unsubscribeByToken(token);
  } catch {
    redirect(`/unsubscribe?t=${encodeURIComponent(token)}&error=1`);
  }
  redirect(found ? `/unsubscribe?t=${encodeURIComponent(token)}&done=1` : "/unsubscribe");
}

async function rejoin(formData: FormData) {
  "use server";
  const token = String(formData.get("t") ?? "");
  let found = false;
  try {
    found = await rejoinByToken(token);
  } catch {
    redirect(`/unsubscribe?t=${encodeURIComponent(token)}&rejoin=1&error=1`);
  }
  redirect(found ? "/unsubscribe?rejoin=done" : "/unsubscribe");
}

export default async function UnsubscribePage({ searchParams }: Props) {
  const { t, done, error, rejoin: rejoinStep } = await searchParams;

  if (rejoinStep === "done") {
    return (
      <PayShell title="Welcome back">
        <p className="text-body">You&apos;ll get TransVista emails again. You can unsubscribe at any time.</p>
      </PayShell>
    );
  }

  if (rejoinStep && isUnsubscribeToken(t)) {
    return (
      <PayShell title="Get our emails again?">
        <p className="text-body">We&apos;ll email you about new group trips and TransVista news.</p>
        {error && (
          <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            Something went wrong. Please try again.
          </p>
        )}
        <form action={rejoin} className="mt-6">
          <input type="hidden" name="t" value={t} />
          <button type="submit" className="inline-flex h-12 items-center justify-center rounded-full bg-brand-blue-600 px-6 text-sm font-semibold text-white transition hover:bg-brand-blue-700">
            Yes, email me again
          </button>
        </form>
      </PayShell>
    );
  }

  if (done) {
    return (
      <PayShell title="You're unsubscribed">
        <p className="text-body">
          You won&apos;t get TransVista Family trip emails any more.
        </p>
        {isUnsubscribeToken(t) && (
          <Link
            href={`/unsubscribe?t=${t}&rejoin=1`}
            className="mt-5 inline-flex min-h-11 items-center text-sm font-semibold text-indigo underline"
          >
            Changed your mind? Get our emails again
          </Link>
        )}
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
