import "server-only";
import { randomUUID } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { sendAdminNotification } from "@/lib/email/sendAdminNotification";
import { sendNewsletterEmail } from "@/lib/email/sendNewsletterEmail";
import { NEWSLETTER_INTEREST } from "./config";
import { sendRejoinLinkIfUnsubscribed } from "./rejoin";

export type SubscribeStatus = "joined" | "already" | "confirm" | "error";

/**
 * Saves a newsletter sign-up to the Community list and sends the welcome
 * email. Callers check the name, email and rate limit first. Never throws.
 */
export async function subscribeToNewsletter(
  person: { fullName: string; email: string },
  source: "newsletter" | "booking",
): Promise<SubscribeStatus> {
  const { fullName, email } = person;
  try {
    // Made here because the public can add a sign-up but not read it back, and
    // the welcome email needs the unsubscribe link.
    const token = randomUUID();
    const { error } = await (await createClient()).from("leads").insert({
      full_name: fullName,
      email,
      country: "—",
      interest: NEWSLETTER_INTEREST,
      source,
      unsubscribe_token: token,
    });

    if (error?.code === "23505") {
      return (await sendRejoinLinkIfUnsubscribed(email)) ? "confirm" : "already";
    }
    if (error) {
      console.error("[subscribeToNewsletter] Insert failed:", { code: error.code, message: error.message });
      return "error";
    }

    // The sign-up is saved; a failed email must not turn it into an error.
    const results = await Promise.allSettled([
      sendNewsletterEmail("welcome", { fullName, email, token }),
      sendAdminNotification({ fullName, email, country: "Not asked", interest: NEWSLETTER_INTEREST }),
    ]);
    for (const r of results) if (r.status === "rejected") console.error("[subscribeToNewsletter] Email failed:", r.reason);
    return "joined";
  } catch (error) {
    console.error("[subscribeToNewsletter]", error);
    return "error";
  }
}
