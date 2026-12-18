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

export interface FamilyAnnouncementProps {
  firstName: string;
  subject: string;
  /** Plain text. Blank lines start a new paragraph; lines starting "- " are bullets. */
  body: string;
  ctaLabel?: string;
  ctaUrl?: string;
  unsubscribeUrl: string;
}

/** Split the team's plain-text message into paragraphs and bullet lists. */
function blocks(body: string) {
  return body
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => {
      const lines = block.split("\n").map((l) => l.trim());
      const bullets = lines.every((l) => /^[-•*]\s+/.test(l));
      return bullets
        ? { kind: "list" as const, lines: lines.map((l) => l.replace(/^[-•*]\s+/, "")) }
        : { kind: "text" as const, lines };
    });
}

/**
 * FamilyAnnouncement
 *
 * A trip announcement sent from Admin → Community to TransVista Family
 * members. Every copy carries the member's own unsubscribe link.
 */
export default function FamilyAnnouncement({
  firstName,
  subject,
  body,
  ctaLabel,
  ctaUrl,
  unsubscribeUrl,
}: FamilyAnnouncementProps) {
  return (
    <Html>
      <Head />
      <Preview>{subject}</Preview>
      <Body style={main}>
        <Container style={container}>
          <Section style={logoSection}>
            <Img
              src="https://transvistaafrica.com/brand/transvista-logo-horizontal-color-1200w.png"
              alt="TransVista Africa"
              width="200"
              height="42"
              style={{ margin: "0 auto" }}
            />
          </Section>

          <Hr style={hr} />

          <Heading style={heading}>{subject}</Heading>

          <Text style={paragraph}>Hi {firstName},</Text>

          {blocks(body).map((block, i) =>
            block.kind === "list" ? (
              <Section key={i} style={{ margin: "0 0 16px" }}>
                {block.lines.map((line, j) => (
                  <Text key={j} style={listItem}>
                    • {line}
                  </Text>
                ))}
              </Section>
            ) : (
              <Text key={i} style={paragraph}>
                {block.lines.map((line, j) => (
                  <span key={j}>
                    {j > 0 && <br />}
                    {line}
                  </span>
                ))}
              </Text>
            ),
          )}

          {ctaLabel && ctaUrl && (
            <Section style={buttonSection}>
              <Button href={ctaUrl} style={button}>
                {ctaLabel}
              </Button>
            </Section>
          )}

          <Text style={paragraph}>
            Questions? Reply to this email or WhatsApp us on{" "}
            <Link href="https://wa.me/233248442916" style={link}>
              +233 24 844 2916
            </Link>
            .
          </Text>

          <Text style={paragraph}>The TransVista Africa team</Text>

          <Hr style={hr} />

          <Text style={footer}>
            You&apos;re getting this because you joined the TransVista Family at
            transvistaafrica.com.{" "}
            <Link href={unsubscribeUrl} style={link}>
              Unsubscribe
            </Link>
          </Text>
          <Text style={footer}>TransVista Africa Ltd · Accra, Ghana</Text>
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
  borderRadius: "12px",
  margin: "0 auto",
  maxWidth: "600px",
  padding: "40px 32px",
};

const logoSection = { textAlign: "center" as const, marginBottom: "24px" };

const hr = { borderColor: "#E6DECF", margin: "24px 0" };

const heading = {
  color: "#1F2640",
  fontSize: "24px",
  fontWeight: "700",
  lineHeight: "1.3",
  margin: "0 0 16px",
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
  margin: "0 0 6px",
};

const buttonSection = { textAlign: "center" as const, margin: "28px 0 24px" };

const button = {
  backgroundColor: "#1B2A5E",
  borderRadius: "8px",
  color: "#ffffff",
  fontSize: "16px",
  fontWeight: "600",
  padding: "14px 28px",
  textDecoration: "none",
};

const link = { color: "#1B2A5E", textDecoration: "underline" };

const footer = {
  color: "#5B6273",
  fontSize: "13px",
  lineHeight: "1.5",
  margin: "0 0 6px",
  textAlign: "center" as const,
};
