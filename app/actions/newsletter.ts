"use server";

import { allowFormSubmission, RATE_LIMIT_MESSAGE } from "@/lib/security/rateLimit";
import { subscribeToNewsletter, type SubscribeStatus } from "@/lib/family/subscribe";

export type NewsletterResult = {
  status: SubscribeStatus;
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

  const status = await subscribeToNewsletter({ fullName, email }, "newsletter");
  return status === "error"
    ? { status, message: "We couldn't sign you up just now. Please try again." }
    : { status };
}
