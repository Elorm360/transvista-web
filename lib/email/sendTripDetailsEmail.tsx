import { render } from "@react-email/render";
import TripDetailsEmail, { type TripDetailsEmailProps } from "@/emails/trip-details";
import { resend } from "./resend";

export async function sendTripDetailsEmail({ email, ...props }: TripDetailsEmailProps & { email: string }) {
  const html = await render(<TripDetailsEmail {...props} />);
  const result = await resend.emails.send({
    from: "TransVista Africa <welcome@transvistaafrica.com>",
    to: email,
    subject: `${props.test ? "[Test] " : ""}${props.reference}: who you’ll meet on your trip`,
    html,
  });
  if (result.error) console.error("[sendTripDetailsEmail] Resend error:", result.error);
  return !result.error;
}
