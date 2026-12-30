import { render } from "@react-email/render";
import { resend } from "./resend";
import RequestReceivedEmail from "@/emails/request-received";

type EmailDetail = {
  label: string;
  value: string;
};

type SendRequestEmailsInput = {
  fullName: string;
  email: string;
  reference: string;
  customerTitle: string;
  customerIntro: string;
  adminTitle: string;
  details: EmailDetail[];
  /** "partner" for partner applications, "interest" for planned packages, "held" when the customer has to pay now. */
  variant?: "request" | "partner" | "interest" | "held";
  /** Team test: marks the email as a test and does not email the office. */
  test?: boolean;
};

export async function sendRequestEmails({
  fullName,
  email,
  reference,
  customerTitle,
  customerIntro,
  adminTitle,
  details,
  variant = "request",
  test = false,
}: SendRequestEmailsInput) {
  const partner = variant === "partner";
  // A partner may apply without an email address; the team is still told.
  const sendToApplicant = Boolean(email);
  const customerHtml = await render(
    <RequestReceivedEmail
      fullName={fullName}
      reference={reference}
      title={customerTitle}
      intro={test ? `This is a team test. Nobody is travelling. ${customerIntro}` : customerIntro}
      details={details}
      variant={variant}
    />,
  );
  const adminHtml = await render(
    <RequestReceivedEmail
      fullName={fullName}
      reference={reference}
      title={adminTitle}
      intro={
        partner
          ? `${fullName} applied to become a TransVista partner. Call or WhatsApp them within 2 working days, then update the application in Admin → Partners.`
          : `${fullName} submitted a new request. Review it in the TransVista admin dashboard.`
      }
      details={details}
      variant={variant}
      admin
    />,
  );

  const results = await Promise.allSettled([
    sendToApplicant
      ? resend.emails.send({
          from: "TransVista Africa <welcome@transvistaafrica.com>",
          to: email,
          subject: partner
            ? `${reference} — we received your partner application`
            : `${test ? "[Test] " : ""}${reference} — ${variant === "held" ? "pay to confirm your trip" : "we received your request"}`,
          html: customerHtml,
        })
      : Promise.reject(new Error("No applicant email")),
    test ? null : resend.emails.send({
      from: "TransVista Africa <welcome@transvistaafrica.com>",
      to: "info@transvistaafrica.com",
      subject: partner ? `New partner application: ${reference}` : `New request: ${reference}`,
      html: adminHtml,
    }),
  ]);

  const customerResult = results[0];
  return (
    customerResult.status === "fulfilled" &&
    !customerResult.value.error
  );
}
