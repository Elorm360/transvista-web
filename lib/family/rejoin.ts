import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendNewsletterEmail } from "@/lib/email/sendNewsletterEmail";
import { isUnsubscribeToken } from "./unsubscribe";

/**
 * Someone signed up with an email we already have. If that person had
 * unsubscribed, email them a link to come back, so nobody else can turn their
 * emails on. Returns true when a link was sent.
 */
export async function sendRejoinLinkIfUnsubscribed(email: string): Promise<boolean> {
  try {
    const { data, error } = await createAdminClient()
      .from("leads")
      .select("full_name, email, unsubscribe_token, unsubscribed_at")
      .eq("email", email)
      .maybeSingle();
    if (error) throw error;
    if (!data?.unsubscribed_at) return false;
    await sendNewsletterEmail("rejoin", {
      fullName: data.full_name,
      email: data.email,
      token: data.unsubscribe_token,
    });
    return true;
  } catch (error) {
    console.error("[sendRejoinLinkIfUnsubscribed]", error);
    return false;
  }
}

/** Turn emails back on for the member who owns this token. True if one was found. */
export async function rejoinByToken(token: string): Promise<boolean> {
  if (!isUnsubscribeToken(token)) return false;
  const { data, error } = await createAdminClient()
    .from("leads")
    .update({ unsubscribed_at: null })
    .eq("unsubscribe_token", token)
    .select("id");
  if (error) {
    console.error("[rejoinByToken]", error);
    throw new Error("We couldn't update your email preferences. Please try again.");
  }
  return (data?.length ?? 0) > 0;
}
