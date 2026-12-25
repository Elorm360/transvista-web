import { render } from "@react-email/render";
import TripConfirmedEmail, { type TripConfirmedEmailProps } from "@/emails/trip-confirmed";
import { resend } from "./resend";

export async function sendTripConfirmedEmail({ email, ...props }: TripConfirmedEmailProps & { email: string }) {
  const html = await render(<TripConfirmedEmail {...props} />);
  const result = await resend.emails.send({
    from: "TransVista Africa <welcome@transvistaafrica.com>",
    to: email,
    subject: `${props.test ? "[Test] " : ""}${props.reference}: your trip is confirmed`,
    html,
  });
  if (result.error) console.error("[sendTripConfirmedEmail] Resend error:", result.error);
  return !result.error;
}
