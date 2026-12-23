"use server";

import { randomUUID } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { allowFormSubmission, RATE_LIMIT_MESSAGE } from "@/lib/security/rateLimit";
import { sendAdminNotification } from "@/lib/email/sendAdminNotification";
import { sendNewsletterEmail } from "@/lib/email/sendNewsletterEmail";
import { sendRejoinLinkIfUnsubscribed } from "@/lib/family/rejoin";
import { NEWSLETTER_INTEREST } from "@/lib/family/config";

export type NewsletterResult = {
  status: "joined" | "already" | "confirm" | "error";
  message?: string;
};

/** Footer newsletter form: name and email only, saved to the Community list. */
export async function joinNewsletter(input: {
  fullName: string;
  email: string;
  /** Honeypot: hidden from people, so any value means a bot. */
  website?: string;
}): Promise<NewsletterResult> {
  if (String(input.website ?? "").trim()) return { status: "joined" };

  const fullName = String(input.fullName ?? "").trim().replace(/\s+/g, " ");
  const email = String(input.email ?? "").trim().toLowerCase();
  if (!fullName || fullName.length > 120) return { status: "error", message: "Please enter your name." };
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { status: "error", message: "Please enter a valid email address." };
  }
  if (!(await allowFormSubmission("newsletter", { email }))) {
    return { status: "error", message: RATE_LIMIT_MESSAGE };
  }

  // Made here because the public can add a sign-up but not read it back, and
  // the welcome email needs the unsubscribe link.
  const token = randomUUID();
  const { error } = await (await createClient()).from("leads").insert({
    full_name: fullName,
    email,
    country: "—",
    interest: NEWSLETTER_INTEREST,
    source: "newsletter",
    unsubscribe_token: token,
  });

  if (error?.code === "23505") {
    return { status: (await sendRejoinLinkIfUnsubscribed(email)) ? "confirm" : "already" };
  }
  if (error) {
    console.error("[joinNewsletter] Insert failed:", { code: error.code, message: error.message });
    return { status: "error", message: "We couldn't sign you up just now. Please try again." };
  }

  // The sign-up is saved; a failed email must not turn it into an error.
  const results = await Promise.allSettled([
    sendNewsletterEmail("welcome", { fullName, email, token }),
    sendAdminNotification({ fullName, email, country: "Not asked", interest: NEWSLETTER_INTEREST }),
  ]);
  for (const r of results) if (r.status === "rejected") console.error("[joinNewsletter] Email failed:", r.reason);

  return { status: "joined" };
}
