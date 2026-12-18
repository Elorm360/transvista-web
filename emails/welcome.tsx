import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Img,
  Link,
  Preview,
  Section,
  Text,
} from "@react-email/components";

import { isPartnerInterest } from "@/lib/waitlist/intent";

interface WelcomeEmailProps {
  /** The recipient's full name */
  fullName: string;
  /** Waitlist interest, used to send traveler vs partner follow-up copy */
  interest?: string;
}

/**
 * WelcomeEmail
 *
 * Sent to new community members after they join the TransVista waitlist.
 * Designed to feel like an extension of the product — same tone, branding,
 * and professionalism as the website.
 */
export default function WelcomeEmail({
  fullName,
  interest = "Traveler",
}: WelcomeEmailProps) {
  const partner = isPartnerInterest(interest);
  const previewText = partner
    ? `Welcome to the TransVista partner community, ${fullName}.`
    : `Welcome to the TransVista Family, ${fullName}!`;

  return (
    <Html>
      <Head />
      <Preview>{previewText}</Preview>

      <Body style={main}>
        <Container style={container}>
          <Section style={logoSection}>
            <Img
              src="https://transvistaafrica.com/brand/transvista-logo-horizontal-color-1200w.png"
              alt="TransVista Africa"
              width="200"
              height="42"
              style={logo}
            />
          </Section>

          <Hr style={hr} />

          <Heading style={heading}>
            Welcome to the TransVista Family!
          </Heading>

          <Text style={paragraph}>Hello {fullName},</Text>

          {partner ? (
            <>
              <Text style={paragraph}>
                Thank you for joining as a partner. You&apos;re on the list for
                TransVista&apos;s travel ecosystem — transport, stays, guides,
                and tourism businesses connected in one trusted network.
              </Text>
              <Text style={paragraph}>
                Partner onboarding is open now. To start working with us on
                group trips, send a full application (about 5 minutes) at{" "}
                <a href="https://www.transvistaafrica.com/partners#apply">
                  transvistaafrica.com/partners
                </a>
                . We call or WhatsApp every applicant within 2 working days.
              </Text>
            </>
          ) : (
            <>
              <Text style={paragraph}>
                Thank you for joining the TransVista Family. We run small,
                well-organised group trips across Ghana: day trips and weekends
                to places like Wli, Tafi Atome, Akosombo and Cape Coast, with
                transport, guides and stays arranged for you.
              </Text>
              <Text style={paragraph}>What happens next:</Text>
              <Text style={listItem}>
                ✓ When a trip opens, you&apos;ll hear first, with the dates, price
                and what&apos;s included.
              </Text>
              <Text style={listItem}>
                ✓ We&apos;ll focus on trips that match the places and times you
                told us about.
              </Text>
              <Text style={listItem}>
                ✓ Want news sooner? Follow our{" "}
                <Link href="https://whatsapp.com/channel/0029VbBchTr0G0XluVpGfy2q" style={link}>
                  WhatsApp Channel
                </Link>
                .
              </Text>
              <Text style={listItem}>
                ✓ Travelling as a private group, church or team? Tell us your
                dates at{" "}
                <Link href="https://www.transvistaafrica.com/plan" style={link}>
                  transvistaafrica.com/plan
                </Link>
                .
              </Text>
            </>
          )}

          {/* CTA Button */}
          <Section style={buttonSection}>
            <Button
              href={
                partner
                  ? "https://www.transvistaafrica.com/partners#apply"
                  : "https://www.transvistaafrica.com/trips"
              }
              style={button}
            >
              {partner ? "Apply to partner" : "See upcoming trips"}
            </Button>
          </Section>

          <Hr style={hr} />

          {/* Footer */}
          <Text style={footerHeading}>Need assistance?</Text>

          <Text style={footer}>
            <Link href="mailto:info@transvistaafrica.com" style={link}>
              info@transvistaafrica.com
            </Link>
          </Text>

          <Text style={footer}>
            <Link href="https://transvistaafrica.com" style={link}>
              www.transvistaafrica.com
            </Link>
          </Text>

          <Text style={footer}>Made with ❤️ in Accra, Ghana</Text>
        </Container>
      </Body>
    </Html>
  );
}

// ─── Styles ───────────────────────────────────────────────

const main = {
  backgroundColor: "#F7F2E8",
  fontFamily:
    '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen, Ubuntu, Cantarell, sans-serif',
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

const logoSection = {
  textAlign: "center" as const,
  marginBottom: "24px",
};

const logo = {
  margin: "0 auto",
};

const hr = {
  borderColor: "#E6DECF",
  margin: "24px 0",
};

const heading = {
  color: "#1F2640",
  fontSize: "24px",
  fontWeight: "700",
  lineHeight: "1.3",
  margin: "0 0 16px",
  textAlign: "left" as const,
};

const paragraph = {
  color: "#3E4558",
  fontSize: "16px",
  lineHeight: "1.6",
  margin: "0 0 16px",
};

const listItem = {
  color: "#3E4558",
  fontSize: "16px",
  lineHeight: "1.6",
  margin: "0 0 8px",
  paddingLeft: "4px",
};

const buttonSection = {
  textAlign: "center" as const,
  margin: "32px 0 24px",
};

const button = {
  backgroundColor: "#1B2A5E",
  borderRadius: "8px",
  color: "#ffffff",
  fontSize: "16px",
  fontWeight: "600",
  padding: "14px 28px",
  textDecoration: "none",
};

const footerHeading = {
  color: "#5B6273",
  fontSize: "14px",
  lineHeight: "1.5",
  margin: "0 0 8px",
  textAlign: "center" as const,
};

const footer = {
  color: "#5B6273",
  fontSize: "14px",
  lineHeight: "1.5",
  margin: "0 0 8px",
  textAlign: "center" as const,
};

const link = {
  color: "#1B2A5E",
  textDecoration: "underline",
};
