"use client";

import { useId, useState } from "react";
import { joinNewsletter, type NewsletterResult } from "@/app/actions/newsletter";
import { footerContent } from "@/content/footer";
import { track } from "@/lib/analytics";

const fieldClass =
  "mt-1.5 h-12 w-full rounded-xl border border-white/40 bg-white/10 px-4 text-base text-ivory focus:border-gold focus:outline-none focus-visible:ring-2 focus-visible:ring-gold";

export function NewsletterSignup() {
  const id = useId();
  const copy = footerContent.newsletter;
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<NewsletterResult | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setBusy(true);
    setResult(null);
    try {
      const r = await joinNewsletter({
        fullName: String(data.get("fullName") ?? ""),
        email: String(data.get("email") ?? ""),
        website: String(data.get("website") ?? ""),
      });
      if (r.status === "joined") track("community_join", { interest: "Newsletter" });
      setResult(r);
    } catch {
      setResult({ status: "error", message: copy.error });
    } finally {
      setBusy(false);
    }
  }

  const done = result && result.status !== "error" ? copy[result.status] : null;

  return (
    <div>
      <div role="status">
        {done && (
          <div className="rounded-2xl border border-white/20 bg-white/10 p-5">
            <p className="font-semibold text-ivory">{done.title}</p>
            <p className="mt-1 text-sm leading-6 text-ivory/85">{done.body}</p>
          </div>
        )}
      </div>
      {!done && (
        <form onSubmit={submit}>
          {/* Honeypot: hidden from people; bots that fill every field reveal themselves. */}
          <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor={`${id}-name`} className="text-sm font-medium text-ivory">{copy.nameLabel}</label>
              <input id={`${id}-name`} name="fullName" required maxLength={120} autoComplete="name" className={fieldClass} />
            </div>
            <div>
              <label htmlFor={`${id}-email`} className="text-sm font-medium text-ivory">{copy.emailLabel}</label>
              <input id={`${id}-email`} name="email" type="email" required maxLength={254} autoComplete="email" className={fieldClass} />
            </div>
          </div>
          {result?.status === "error" && (
            <p role="alert" className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{result.message ?? copy.error}</p>
          )}
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex h-12 shrink-0 items-center justify-center rounded-full bg-brand-orange-600 px-7 text-sm font-semibold text-brand-blue-700 transition hover:bg-brand-orange-700 disabled:opacity-60"
            >
              {busy ? copy.busy : copy.submit}
            </button>
            <p className="text-sm leading-6 text-ivory/75">
              {copy.note}{" "}
              <a href="/privacy" className="underline underline-offset-2 hover:text-gold">Privacy Policy</a>
            </p>
          </div>
        </form>
      )}
    </div>
  );
}
