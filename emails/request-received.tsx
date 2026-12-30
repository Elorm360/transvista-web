import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Link,
  Preview,
  Section,
  Text,
} from "@react-email/components";

type Detail = {
  label: string;
  value: string;
};

type RequestReceivedEmailProps = {
  fullName: string;
  reference: string;
  title: string;
  intro: string;
  details: Detail[];
  admin?: boolean;
  /** "partner" and "interest" swap the booking wording for their own. */
  variant?: "request" | "partner" | "interest" | "held";
};

export default function RequestReceivedEmail({
  fullName,
  reference,
  title,
  intro,
  details,
  admin = false,
  variant = "request",
}: RequestReceivedEmailProps) {
  const partner = variant === "partner";
  const noun = partner ? "partner application" : "request";
  const preview = admin
    ? `New TransVista ${noun} ${reference}`
    : variant === "held" ? `Pay within 30 minutes to confirm trip ${reference}`
    : `We received your TransVista ${noun} ${reference}`;

  return (
    <Html>
      <Head />
      <Preview>{preview}</Preview>
      <Body style={main}>
        <Container style={container}>
          <Text style={brand}>TRANSVISTA AFRICA</Text>
          <Heading style={heading}>{title}</Heading>
          <Text style={paragraph}>Hello {admin ? "TransVista team" : fullName},</Text>
          <Text style={paragraph}>{intro}</Text>

          <Section style={referenceBox}>
            <Text style={referenceLabel}>
              {partner ? "APPLICATION REFERENCE" : "REQUEST REFERENCE"}
            </Text>
            <Text style={referenceValue}>{reference}</Text>
          </Section>

          <Section style={detailsBox}>
            {details.map((detail) => (
              <Text key={detail.label} style={detailRow}>
                <strong>{detail.label}:</strong> {detail.value}
              </Text>
            ))}
          </Section>

          {admin && partner && (
            <Section style={buttonSection}>
              <Button href="https://www.transvistaafrica.com/admin/partners" style={button}>
                Open Partners in admin
              </Button>
            </Section>
          )}

          {!admin && partner && (
            <>
              <Text style={paragraph}>
                Someone from our partnerships team will call or WhatsApp you
                within 2 working days to talk through your services. Applying is
                free, and TransVista will never ask you to pay to become a
                partner.
              </Text>
              <Section style={buttonSection}>
                <Button href="https://www.transvistaafrica.com/partners" style={button}>
                  How partnering works
                </Button>
              </Section>
            </>
          )}

          {!admin && !partner && (
            <>
              <Text style={paragraph}>
                {variant === "held"
                  ? "Please only pay through the link above, and never pay a driver or guide directly. If you don’t pay in time, we let the places go and you can book again."
                  : variant === "interest"
                  ? "There is nothing to pay now. Please do not make a payment until you have booked and TransVista sends official payment instructions."
                  : "Our team will review the details and respond within 48 hours. Please do not make a payment until TransVista confirms your request and sends official payment instructions."}
              </Text>
              <Section style={buttonSection}>
                <Button
                  href="https://transvistaafrica.com"
                  style={button}
                >
                  Visit TransVista Africa
                </Button>
              </Section>
            </>
          )}

          <Hr style={hr} />
          {!partner && (
          <Text style={footer}>
            <Link
              href="https://transvistaafrica.com/policies/payment-booking-refunds"
              style={link}
            >
              Payment, Booking & Refund Policy
            </Link>
          </Text>
          )}
          <Text style={footer}>
            Questions?{" "}
            <Link href="mailto:info@transvistaafrica.com" style={link}>
              info@transvistaafrica.com
            </Link>
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

const main = {
  backgroundColor: "#F7F2E8",
  fontFamily:
    '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen, Ubuntu, Cantarell, sans-serif',
  padding: "40px 0",
};
const container = {
  backgroundColor: "#ffffff",
  border: "1px solid #E6DECF",
  borderRadius: "16px",
  margin: "0 auto",
  maxWidth: "600px",
  padding: "36px 32px",
};
const brand = {
  color: "#A64B12",
  fontSize: "13px",
  fontWeight: "700",
  letterSpacing: "1.5px",
  margin: "0 0 18px",
};
const heading = {
  color: "#1F2640",
  fontSize: "26px",
  lineHeight: "1.3",
  margin: "0 0 18px",
};
const paragraph = {
  color: "#3E4558",
  fontSize: "16px",
  lineHeight: "1.65",
  margin: "0 0 16px",
};
const referenceBox = {
  backgroundColor: "#EEF0F7",
  borderRadius: "12px",
  margin: "24px 0",
  padding: "18px",
};
const referenceLabel = {
  color: "#5B6273",
  fontSize: "12px",
  fontWeight: "700",
  letterSpacing: "1px",
  margin: "0 0 5px",
};
const referenceValue = {
  color: "#1B2A5E",
  fontSize: "22px",
  fontWeight: "700",
  margin: "0",
};
const detailsBox = {
  border: "1px solid #E6DECF",
  borderRadius: "12px",
  margin: "0 0 24px",
  padding: "18px",
};
const detailRow = {
  color: "#3E4558",
  fontSize: "14px",
  lineHeight: "1.6",
  margin: "0 0 8px",
};
const buttonSection = { margin: "28px 0", textAlign: "center" as const };
const button = {
  backgroundColor: "#F28A2E",
  borderRadius: "999px",
  color: "#131E45",
  fontSize: "15px",
  fontWeight: "700",
  padding: "13px 24px",
  textDecoration: "none",
};
const hr = { borderColor: "#E6DECF", margin: "28px 0 20px" };
const footer = {
  color: "#5B6273",
  fontSize: "13px",
  lineHeight: "1.5",
  margin: "0 0 8px",
  textAlign: "center" as const,
};
const link = { color: "#34478A", textDecoration: "underline" };
