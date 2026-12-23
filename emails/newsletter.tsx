import { Body, Button, Container, Head, Heading, Hr, Html, Img, Link, Preview, Section, Text } from "@react-email/components";
import { brand } from "@/constants/config/brand";

type NewsletterEmailProps = {
  /** "welcome" = just subscribed; "rejoin" = asked to come back after unsubscribing. */
  kind: "welcome" | "rejoin";
  firstName: string;
  /** Welcome: the unsubscribe link. Rejoin: the link that turns emails back on. */
  actionUrl: string;
};

/** Short emails for people who sign up to the newsletter. Signed by the team. */
export default function NewsletterEmail({ kind, firstName, actionUrl }: NewsletterEmailProps) {
  const welcome = kind === "welcome";
  return (
    <Html lang="en">
      <Head />
      <Preview>{welcome ? "Thank you for subscribing to TransVista Africa." : "One tap and you're back on our list."}</Preview>
      <Body style={main}>
        <Container style={container}>
          <Section style={{ textAlign: "center", marginBottom: "24px" }}>
            <Img
              src="https://transvistaafrica.com/brand/transvista-logo-horizontal-color-1200w.png"
              alt="TransVista Africa"
              width="200"
              height="42"
              style={{ margin: "0 auto" }}
            />
          </Section>
          <Hr style={hr} />
          <Heading style={heading}>{welcome ? "You're on the list" : "Get our emails again?"}</Heading>
          <Text style={paragraph}>Hi {firstName},</Text>
          {welcome ? (
            <Text style={paragraph}>
              Thank you for subscribing to our newsletter. We&apos;ll write when we have something worth sharing: new
              group trips, ideas for exploring Ghana and TransVista news.
            </Text>
          ) : (
            <Text style={paragraph}>
              You asked to get TransVista emails again. Because you unsubscribed before, please confirm it&apos;s really
              you. If you didn&apos;t ask for this, ignore this email and nothing will change.
            </Text>
          )}
          <Section style={{ textAlign: "center", margin: "28px 0" }}>
            <Button href={welcome ? "https://www.transvistaafrica.com/trips" : actionUrl} style={button}>
              {welcome ? "See upcoming trips" : "Yes, email me again"}
            </Button>
          </Section>
          <Text style={paragraph}>
            The TransVista Africa Team
            <br />
            {brand.tagline}
          </Text>
          <Hr style={hr} />
          <Text style={footer}>
            WhatsApp {brand.contact.phoneDisplay} ·{" "}
            <Link href="https://www.transvistaafrica.com" style={link}>
              transvistaafrica.com
            </Link>
          </Text>
          {welcome && (
            <Text style={footer}>
              Not for you?{" "}
              <Link href={actionUrl} style={link}>
                Unsubscribe
              </Link>
            </Text>
          )}
        </Container>
      </Body>
    </Html>
  );
}

const main = {
  backgroundColor: "#F7F2E8",
  fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  padding: "40px 0",
};
const container = {
  backgroundColor: "#ffffff",
  border: "1px solid #E6DECF",
  borderRadius: "12px",
  margin: "0 auto",
  maxWidth: "600px",
  padding: "40px 32px",
};
const hr = { borderColor: "#E6DECF", margin: "24px 0" };
const heading = { color: "#1F2640", fontSize: "24px", fontWeight: "700", lineHeight: "1.3", margin: "0 0 16px" };
const paragraph = { color: "#3E4558", fontSize: "16px", lineHeight: "1.6", margin: "0 0 16px" };
const button = {
  backgroundColor: "#1B2A5E",
  borderRadius: "8px",
  color: "#ffffff",
  fontSize: "16px",
  fontWeight: "600",
  padding: "14px 28px",
  textDecoration: "none",
};
const footer = { color: "#5B6273", fontSize: "14px", lineHeight: "1.5", margin: "0 0 8px", textAlign: "center" as const };
const link = { color: "#1B2A5E", textDecoration: "underline" };
