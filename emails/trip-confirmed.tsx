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
import { brand, button, buttonSection, container, detailRow, detailsBox, footer, heading, hr, linkStyle, main, noteText, paragraph } from "./styles";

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
  /** What has been paid already, for trips confirmed by the payment itself. */
  paid: string | null;
};

export default function TripConfirmedEmail({ fullName, reference, test, link, trip, when, people, total, due, full, paid }: TripConfirmedEmailProps) {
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
            {paid
              ? due
                ? `We have received ${paid}. Thank you! The rest, ${due}, is due 7 days before you travel.`
                : `We have received ${paid}, so your trip is paid in full. Thank you!`
              : due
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
            <Button href={link} style={button}>{due && !paid ? "See my trip and pay" : "See my trip"}</Button>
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
