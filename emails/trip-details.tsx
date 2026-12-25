import { Body, Button, Container, Head, Heading, Hr, Html, Link, Preview, Section, Text } from "@react-email/components";
import { brand, button, buttonSection, container, detailRow, detailsBox, footer, heading, hr, linkStyle, main, noteText, paragraph } from "./styles";

export type TripDetailsEmailProps = {
  fullName: string;
  reference: string;
  /** A made-up trip from the team test. */
  test: boolean;
  link: string;
  trip: string;
  when: string;
  driver: { name: string; car: string; plate: string; phone: string; pickup: string } | null;
  hosts: { items: string; name: string; partner: string; place: string; time: string; phone: string }[];
};

export default function TripDetailsEmail({ fullName, reference, test, link, trip, when, driver, hosts }: TripDetailsEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>Who you’ll meet on trip {reference}</Preview>
      <Body style={main}>
        <Container style={container}>
          <Text style={brand}>TRANSVISTA AFRICA</Text>
          <Heading style={heading}>Who you’ll meet on your trip</Heading>
          {test && <Text style={noteText}>This is a team test. Nobody is travelling, and these people are made up.</Text>}
          <Text style={paragraph}>Hello {fullName},</Text>
          <Text style={paragraph}>Here are the latest details for your trip: {trip}, {when}.</Text>

          {driver && (
            <Section style={detailsBox}>
              <Text style={detailRow}><strong>Your driver: {driver.name}</strong></Text>
              <Text style={detailRow}>{driver.car}, number plate <strong>{driver.plate}</strong>. Check the plate before you get in.</Text>
              <Text style={detailRow}>Pickup: {driver.pickup}</Text>
              <Text style={detailRow}>Phone: {driver.phone}</Text>
            </Section>
          )}
          {hosts.map((h) => (
            <Section key={h.partner} style={detailsBox}>
              <Text style={detailRow}><strong>{h.items}: {h.name}, {h.partner}</strong></Text>
              <Text style={detailRow}>Meet at {h.time}, {h.place}</Text>
              <Text style={detailRow}>Phone: {h.phone}</Text>
            </Section>
          ))}

          <Section style={buttonSection}>
            <Button href={link} style={button}>See my trip</Button>
          </Section>
          <Text style={paragraph}>
            If anything changes, we’ll email you again. Your trip page always has the latest. Please never pay a driver
            or guide directly.
          </Text>

          <Hr style={hr} />
          <Text style={footer}>
            Questions? <Link href="mailto:info@transvistaafrica.com" style={linkStyle}>info@transvistaafrica.com</Link> or +233 24 844 2916
          </Text>
        </Container>
      </Body>
    </Html>
  );
}
