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

export type TripConfirmedEmailProps = {
  fullName: string;
  reference: string;
  /** A made-up trip from the team test. */
  test: boolean;
  link: string;
  trip: string;
  when: string;
  people: number;
  total: string;
  /** What to pay now, or null when nothing is due. */
  due: string | null;
  /** True when the whole amount is due, not only the deposit. */
  full: boolean;
};

export default function TripConfirmedEmail({ fullName, reference, test, link, trip, when, people, total, due, full }: TripConfirmedEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>Every part of your trip {reference} is confirmed</Preview>
      <Body style={main}>
        <Container style={container}>
          <Text style={brand}>TRANSVISTA AFRICA</Text>
          <Heading style={heading}>Your trip is confirmed</Heading>
          {test && <Text style={noteText}>This is a team test. Nobody is travelling, and no real money is taken.</Text>}
          <Text style={paragraph}>Hello {fullName},</Text>
          <Text style={paragraph}>
            Every part of your trip is confirmed.{" "}
            {due
              ? full
                ? `Please pay the full amount, ${due}, to hold it.`
                : `Please pay the deposit, ${due}, to hold it. The rest is due 7 days before you travel.`
              : "There is nothing to pay right now."}
          </Text>

          <Section style={detailsBox}>
            <Text style={detailRow}><strong>Trip:</strong> {trip}</Text>
            <Text style={detailRow}><strong>When:</strong> {when}</Text>
            <Text style={detailRow}><strong>People:</strong> {people}</Text>
            <Text style={detailRow}><strong>Total:</strong> {total}</Text>
            <Text style={detailRow}><strong>Reference:</strong> {reference}</Text>
          </Section>

          <Section style={buttonSection}>
            <Button href={link} style={button}>{due ? "See my trip and pay" : "See my trip"}</Button>
          </Section>
          <Text style={paragraph}>
            Keep this link private: anyone who has it can see your trip. Please only pay through this link, and never
            pay a driver or guide directly.
          </Text>

          <Hr style={hr} />
          <Text style={footer}>
            <Link href="https://www.transvistaafrica.com/policies/payment-booking-refunds" style={linkStyle}>Payment, Booking & Refund Policy</Link>
          </Text>
          <Text style={footer}>
            Questions? <Link href="mailto:info@transvistaafrica.com" style={linkStyle}>info@transvistaafrica.com</Link> or +233 24 844 2916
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
const noteText = {
  backgroundColor: "#FEF4EA",
  borderRadius: "8px",
  color: "#7E3810",
  fontSize: "14px",
  lineHeight: "1.6",
  margin: "16px 0 0",
  padding: "12px",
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
const linkStyle = { color: "#34478A", textDecoration: "underline" };
