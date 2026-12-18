"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { SubmissionSuccess } from "@/components/forms/SubmissionSuccess";
import { submitPartnerApplication } from "@/app/actions/partners";
import { track } from "@/lib/analytics";
import {
  partnerQuestions,
  partnerRegions,
  partnerTypes,
  type PartnerQuestion,
  type PartnerType,
} from "@/lib/partners/config";
import { cn } from "@/lib/utils";
import { emptyPricing, type PartnerPricing } from "@/lib/partners/pricing";
import { PricingEditor } from "@/components/partners/PricingEditor";

const fieldClass =
  "mt-2 h-[52px] w-full rounded-xl border border-border bg-white px-4 text-base text-brand-blue-600 outline-none transition placeholder:text-slate-500 focus:border-sunrise focus:ring-[3px] focus:ring-sunrise/40";
const areaClass =
  "mt-2 min-h-28 w-full rounded-xl border border-border bg-white px-4 py-3 text-base text-brand-blue-600 outline-none transition placeholder:text-slate-500 focus:border-sunrise focus:ring-[3px] focus:ring-sunrise/40";

export function PartnerApplicationForm({ initialType = "" }: { initialType?: string }) {
  const [partnerType, setPartnerType] = useState<PartnerType | "">(
    partnerTypes.some((t) => t.value === initialType) ? (initialType as PartnerType) : "",
  );
  const [pricing, setPricing] = useState<PartnerPricing | null>(() =>
    partnerTypes.some((t) => t.value === initialType) ? emptyPricing(initialType as PartnerType) : null,
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ reference: string; emailSent: boolean } | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!partnerType) {
      setError("Choose what kind of partner you are.");
      document.getElementById("partner-type")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    const form = new FormData(event.currentTarget);
    const details: Record<string, string> = {};
    for (const question of partnerQuestions[partnerType]) {
      details[question.key] =
        question.kind === "multi"
          ? form.getAll(`d_${question.key}`).map(String).join("|")
          : String(form.get(`d_${question.key}`) || "");
    }

    setSubmitting(true);
    try {
      const result = await submitPartnerApplication({
        partnerType,
        businessName: String(form.get("businessName") || ""),
        contactName: String(form.get("contactName") || ""),
        phone: String(form.get("phone") || ""),
        email: String(form.get("email") || ""),
        region: String(form.get("region") || ""),
        town: String(form.get("town") || ""),
        description: String(form.get("description") || ""),
        links: String(form.get("links") || ""),
        details,
        pricing,
        consent: form.get("consent") === "yes",
        website: String(form.get("website") || ""),
      });
      if (result.success) {
        track("partner_apply", { type: partnerType });
        setDone({ reference: result.reference, emailSent: result.emailSent });
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        setError(result.message);
      }
    } catch {
      setError("Something went wrong. Please try again, or message us on WhatsApp.");
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <SubmissionSuccess
        title="Your application is with TransVista"
        reference={done.reference}
        intro="Thank you for applying to partner with us. Applying is free, and we will never ask you to pay to become a partner."
        emailSent={done.emailSent}
        steps={[
          "Application received. If you gave an email address, a copy is on its way.",
          "Within 2 working days, someone from our team calls or WhatsApps you.",
          "We confirm your details, and visit or check references where needed.",
          "We agree rates and terms, then start including you in our trips.",
        ]}
      />
    );
  }

  const questions = partnerType ? partnerQuestions[partnerType] : [];

  return (
    <form onSubmit={handleSubmit} className="space-y-8" noValidate>
      <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />

      <Section number="1" title="What kind of partner are you?">
        <fieldset id="partner-type">
          <legend className="sr-only">Partner type</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {partnerTypes.map((type) => (
              <label
                key={type.value}
                className={cn(
                  "flex cursor-pointer gap-3 rounded-2xl border bg-white p-4 transition hover:border-brand-orange-300",
                  partnerType === type.value
                    ? "border-brand-orange-500 ring-2 ring-brand-orange-200"
                    : "border-slate-200",
                )}
              >
                <input
                  type="radio"
                  name="partnerType"
                  value={type.value}
                  checked={partnerType === type.value}
                  onChange={() => {
                    setPartnerType(type.value);
                    setPricing(emptyPricing(type.value));
                  }}
                  className="mt-1 h-4 w-4 accent-brand-orange-600"
                />
                <span>
                  <span className="block text-base font-semibold text-brand-blue-600">{type.label}</span>
                  <span className="mt-1 block text-sm leading-6 text-slate-600">{type.blurb}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      </Section>

      <Section number="2" title="Your contact details">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Your name" required>
            <input name="contactName" required autoComplete="name" className={fieldClass} />
          </Field>
          <Field label="Business name (if you have one)">
            <input name="businessName" autoComplete="organization" className={fieldClass} />
          </Field>
          <Field label="Phone or WhatsApp number" required>
            <input
              name="phone"
              type="tel"
              required
              autoComplete="tel"
              placeholder="024 000 0000"
              className={fieldClass}
            />
          </Field>
          <Field label="Email (optional)">
            <input name="email" type="email" autoComplete="email" placeholder="you@example.com" className={fieldClass} />
          </Field>
          <Field label="Region you work in" required>
            <select name="region" required defaultValue="" className={fieldClass}>
              <option value="" disabled>
                Select a region
              </option>
              {partnerRegions.map((region) => (
                <option key={region} value={region}>
                  {region}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Town or city">
            <input name="town" placeholder="For example: Hohoe" className={fieldClass} />
          </Field>
        </div>
      </Section>

      <Section number="3" title="About what you offer">
        {partnerType ? (
          <div className="grid gap-5 sm:grid-cols-2">
            {questions.map((question) => (
              <Question key={`${partnerType}-${question.key}`} question={question} />
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-5 text-sm leading-6 text-slate-600">
            Choose your partner type above to see the questions for you.
          </p>
        )}
        <Field label="Tell us about yourself and your services" required>
          <textarea
            name="description"
            required
            className={areaClass}
            placeholder="What you do, who you usually work with, and anything that makes you stand out."
          />
        </Field>
        <Field label="Website, Facebook, Instagram or Google Maps link (optional)">
          <input name="links" className={fieldClass} placeholder="https://" />
        </Field>
      </Section>

      <Section number="4" title="Your prices">
        {partnerType && pricing ? (
          <PricingEditor type={partnerType} value={pricing} onChange={setPricing} />
        ) : (
          <p className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-5 text-sm leading-6 text-slate-600">
            Choose your partner type above to see the price list for you.
          </p>
        )}
      </Section>

      <div className="rounded-[28px] border border-slate-200 bg-white p-6 sm:p-8">
        <label className="flex gap-3 text-sm leading-6 text-slate-700">
          <input type="checkbox" name="consent" value="yes" required className="mt-1 h-4 w-4 accent-brand-orange-600" />
          <span>
            TransVista Africa may contact me about this application and keep these details to review it. See our{" "}
            <Link href="/privacy" className="font-semibold text-brand-blue-700 underline underline-offset-2">
              privacy policy
            </Link>
            .
          </span>
        </label>

        {error && (
          <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
            {error}
          </p>
        )}

        <Button type="submit" size="lg" disabled={submitting} className="mt-6 w-full sm:w-auto">
          {submitting ? "Sending your application…" : "Send my application"}
        </Button>
        <p className="mt-3 text-sm text-slate-500">Applying is free. We reply within 2 working days.</p>
      </div>
    </form>
  );
}

function Section({ number, title, children }: { number: string; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[28px] border border-slate-200 bg-white p-6 sm:p-8">
      <div className="flex items-center gap-3">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-blue-600 text-sm font-bold text-white">
          {number}
        </span>
        <h2 className="font-display text-xl font-semibold text-brand-blue-600 sm:text-2xl">{title}</h2>
      </div>
      <div className="mt-6 space-y-5">{children}</div>
    </section>
  );
}

function Field({ label, required = false, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <label className="block text-sm font-semibold text-slate-800">
      {label}
      {required && (
        <span className="text-red-700" aria-hidden="true">
          {" "}*
        </span>
      )}
      {children}
    </label>
  );
}

function Question({ question }: { question: PartnerQuestion }) {
  const name = `d_${question.key}`;
  if (question.kind === "multi") {
    return (
      <fieldset className="sm:col-span-2">
        <legend className="text-sm font-semibold text-slate-800">
          {question.label}
          {question.required && <span className="text-red-700" aria-hidden="true"> *</span>}
        </legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          {question.options?.map((option) => (
            <label
              key={option}
              className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:border-brand-orange-300"
            >
              <input type="checkbox" name={name} value={option} className="h-4 w-4 accent-brand-orange-600" />
              {option}
            </label>
          ))}
        </div>
      </fieldset>
    );
  }
  if (question.kind === "select") {
    return (
      <Field label={question.label} required={question.required}>
        <select name={name} defaultValue="" className={fieldClass}>
          <option value="">Select</option>
          {question.options?.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </Field>
    );
  }
  return (
    <Field label={question.label} required={question.required}>
      <input
        name={name}
        type={question.kind === "number" ? "number" : "text"}
        min={question.kind === "number" ? 0 : undefined}
        inputMode={question.kind === "number" ? "numeric" : undefined}
        placeholder={question.placeholder}
        className={fieldClass}
      />
    </Field>
  );
}
