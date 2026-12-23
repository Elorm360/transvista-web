import { Container } from "@/components/ui/Container";
import { Logo } from "./Logo";
import { NewsletterSignup } from "./NewsletterSignup";

import {
  SiFacebook,
  SiInstagram,
  SiTiktok,
  SiX,
  SiYoutube,
} from "react-icons/si";
import { FaLinkedin, FaWhatsapp } from "react-icons/fa";
import type { IconType } from "react-icons";
import { Mail, MapPin, Phone } from "lucide-react";

import { footerContent, type SocialPlatformKey } from "@/content/footer";

const SOCIAL_ICONS: Partial<Record<SocialPlatformKey, IconType>> = {
  linkedin: FaLinkedin,
  facebook: SiFacebook,
  instagram: SiInstagram,
  tiktok: SiTiktok,
  youtube: SiYoutube,
  x: SiX,
};

/**
 * Footer
 *
 * The final chapter of the homepage.
 *
 * Four-column layout: brand, explore, contact, socials.
 * Indigo Deep background with the reversed logo, Gold column headings and
 * Ivory links (brand/WEBSITE.md, Step 5).
 * Only subtle link color transitions — no bouncing, rotating, or flashy animations.
 */
export function Footer() {
  return (
    <footer className="relative overflow-hidden bg-brand-blue-700 pt-14 text-ivory/85 lg:pt-20">
      <Container>
        <div className="mb-12 overflow-hidden rounded-[28px] border border-white/10 bg-white/[0.06] lg:mb-16">
          <div className="grid items-center gap-6 p-6 sm:p-8 lg:grid-cols-[1fr_auto] lg:gap-10 lg:p-10">
            <div className="flex items-start gap-4 sm:gap-5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-whatsapp text-white shadow-lg shadow-whatsapp/20 sm:h-14 sm:w-14">
                <FaWhatsapp className="h-7 w-7 sm:h-8 sm:w-8" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold">
                  {footerContent.community.eyebrow}
                </p>
                <h3 className="font-display mt-2 text-xl font-semibold tracking-tight text-ivory sm:text-2xl">
                  {footerContent.community.title}
                </h3>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-ivory/85 sm:text-base">
                  {footerContent.community.description}
                </p>
              </div>
            </div>

            <a
              href={footerContent.community.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Follow the official TransVista Africa WhatsApp Channel"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-brand-blue-700 transition-colors duration-200 hover:bg-ivory"
            >
              <FaWhatsapp className="h-5 w-5 text-whatsapp-darker" aria-hidden="true" />
              {footerContent.community.cta}
              <span aria-hidden="true">↗</span>
            </a>
          </div>

          <div
            id="newsletter"
            className="grid scroll-mt-24 gap-6 border-t border-white/10 p-6 sm:p-8 lg:grid-cols-[2fr_3fr] lg:gap-10 lg:p-10"
          >
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold">
                {footerContent.newsletter.eyebrow}
              </p>
              <h3 className="font-display mt-2 text-xl font-semibold tracking-tight text-ivory sm:text-2xl">
                {footerContent.newsletter.title}
              </h3>
              <p className="mt-2 text-sm leading-6 text-ivory/85 sm:text-base">
                {footerContent.newsletter.description}
              </p>
            </div>
            <NewsletterSignup />
          </div>
        </div>

        {/* ── Grid: Brand + Explore + Contact + Stay Connected ── */}
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* Column 1 — Brand */}
          <div>
            <Logo variant="reversed" className="shrink-0" imageClassName="h-12 w-auto" />

            <p className="font-display mt-4 text-lg font-semibold text-ivory">
              {footerContent.brand.tagline}
            </p>

            <p className="mt-3 text-sm leading-6 text-ivory/75">
              {footerContent.brand.mission}
            </p>
          </div>

          {/* Column 2 — Explore */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-[0.16em] text-gold">
              {footerContent.columns[0].heading}
            </h4>

            <ul className="mt-3 space-y-0.5">
              {footerContent.columns[0].links.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href || "#"}
                    className="inline-flex min-h-11 items-center rounded-full text-sm text-ivory/85 transition-colors duration-200 ease-out hover:text-gold"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3 — Contact */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-[0.16em] text-gold">
              Contact
            </h4>

            <ul className="mt-3 space-y-0.5">
              <li>
                <a
                  href={footerContent.contact.phoneHref}
                  className="flex min-h-11 items-center gap-3 rounded-full text-sm text-ivory/85 transition-colors duration-200 ease-out hover:text-gold"
                >
                  <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {footerContent.contact.phone}
                </a>
              </li>

              <li>
                <a
                  href={footerContent.contact.whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-11 items-center gap-3 rounded-full text-sm text-ivory/85 transition-colors duration-200 ease-out hover:text-whatsapp-light"
                >
                  <FaWhatsapp className="h-4 w-4" aria-hidden="true" />
                  WhatsApp support
                </a>
              </li>

              <li>
                <a
                  href={footerContent.contact.emailHref}
                  className="flex min-h-11 items-center gap-3 rounded-full text-sm text-ivory/85 transition-colors duration-200 ease-out hover:text-gold"
                >
                  <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {footerContent.contact.email}
                </a>
              </li>

              <li className="flex min-h-11 items-center gap-3 text-sm text-ivory/85">
                <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                {footerContent.contact.location}
              </li>
            </ul>
          </div>

          {/* Column 4 — Stay Connected */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-[0.16em] text-gold">
              Stay Connected
            </h4>

            <div className="mt-5 flex flex-wrap items-center gap-1">
              {footerContent.socials.map((social) => {
                const Icon = SOCIAL_ICONS[social.key];
                if (!Icon) return null;
                return (
                  <a
                    key={social.label}
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Follow TransVista Africa on ${social.label}`}
                    className={"flex h-11 w-11 items-center justify-center text-ivory/85 transition-colors duration-200 hover:text-gold"}
                  >
                    <Icon size={22} aria-hidden="true" />
                  </a>
                );
              })}
            </div>
          </div>
        </div>

        {/* ── Bottom Bar ── */}
        <div className="mt-12 flex flex-col gap-3 border-t border-white/10 py-6 lg:flex-row lg:items-center lg:justify-between">
          <p className="text-sm text-ivory/70">
            {footerContent.bottom.copyright}
          </p>

          <p className="text-sm text-ivory/70">
            {footerContent.bottom.builtWith}
          </p>
        </div>

        {/* ── Legal Links ── */}
        <div className="pb-8">
          <div className="flex flex-wrap gap-x-6">
            {footerContent.bottom.links.map((link) => (
              link.href && !link.comingSoon ? (
                <a
                  key={link.label}
                  href={link.href}
                  className="inline-flex min-h-11 items-center text-sm text-ivory/70 transition-colors hover:text-gold"
                >
                  {link.label}
                </a>
              ) : (
                <span key={link.label} className="text-sm text-ivory/60">
                  {link.label}
                  {link.comingSoon && (
                    <span className="ml-1.5 text-xs uppercase tracking-wider text-ivory/60">
                      Coming Soon
                    </span>
                  )}
                </span>
              )
            ))}
          </div>
        </div>
      </Container>
    </footer>
  );
}
