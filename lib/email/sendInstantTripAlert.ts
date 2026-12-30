import { resend } from "./resend";

/** Tells the office that a trip was confirmed without asking the partners. Never stops the customer's email. */
export async function sendInstantTripAlert({ reference, trip, when, link }: { reference: string; trip: string; when: string; link: string }) {
  const result = await resend.emails.send({
    from: "TransVista Africa <welcome@transvistaafrica.com>",
    to: "info@transvistaafrica.com",
    subject: `${reference}: paid and confirmed. Tell the partners now`,
    text: `${trip}\n${when}\n\nThis trip uses places our partners keep for us, so nobody has told them yet. Open the trip and press "Tell partner" for each one:\n${link}`,
  }).catch((error) => ({ error }));
  if (result.error) console.error("[sendInstantTripAlert]", result.error);
}
