import "server-only";
import { render } from "@react-email/render";
import NewsletterEmail from "@/emails/newsletter";
import { firstName } from "@/lib/family/audience";
import { SITE_URL } from "@/lib/family/config";
import { getResend } from "./resend";

/** Welcome a new subscriber, or ask someone who unsubscribed to confirm they want back in. */
export async function sendNewsletterEmail(
  kind: "welcome" | "rejoin",
  member: { fullName: string; email: string; token: string },
) {
  const actionUrl = `${SITE_URL}/unsubscribe?t=${member.token}${kind === "rejoin" ? "&rejoin=1" : ""}`;
  const html = await render(
    <NewsletterEmail kind={kind} firstName={firstName(member.fullName)} actionUrl={actionUrl} />,
  );
  const { error } = await getResend().emails.send({
    from: "TransVista Africa <welcome@transvistaafrica.com>",
    replyTo: "info@transvistaafrica.com",
    to: member.email,
    subject: kind === "welcome" ? "You're on the TransVista Africa newsletter" : "Confirm you want TransVista emails again",
    html,
    ...(kind === "welcome"
      ? {
          headers: {
            "List-Unsubscribe": `<${SITE_URL}/api/unsubscribe?t=${member.token}>`,
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
          },
        }
      : {}),
  });
  if (error) throw new Error(error.message);
}
