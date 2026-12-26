import { brand } from "@/constants/config/brand";
import { whatsappLink } from "@/lib/whatsapp";

export interface FooterColumnLink {
  label: string;
  href?: string;
  isDisabled?: boolean;
  comingSoon?: boolean;
}

export type SocialPlatformKey =
  | "linkedin"
  | "facebook"
  | "instagram"
  | "tiktok"
  | "youtube"
  | "x";

export interface SocialLink {
  label: string;
  key: SocialPlatformKey;
  href: string;
}

export interface FooterContent {
  brand: {
    tagline: string;
    mission: string;
  };
  columns: Array<{
    heading: string;
    links: FooterColumnLink[];
  }>;
  contact: {
    phone: string;
    phoneHref: string;
    email: string;
    emailHref: string;
    location: string;
    whatsappHref: string;
  };
  newsletter: {
    eyebrow: string;
    title: string;
    description: string;
    nameLabel: string;
    emailLabel: string;
    submit: string;
    busy: string;
    note: string;
    error: string;
    joined: { title: string; body: string };
    already: { title: string; body: string };
    confirm: { title: string; body: string };
  };
  community: {
    eyebrow: string;
    title: string;
    description: string;
    href: string;
    cta: string;
  };
  socials: SocialLink[];
  bottom: {
    copyright: string;
    builtWith: string;
    links: FooterColumnLink[];
  };
}

const socialPlatforms: Array<{
  label: string;
  key: SocialPlatformKey;
}> = [
  { label: "LinkedIn", key: "linkedin" },
  { label: "Facebook", key: "facebook" },
  { label: "Instagram", key: "instagram" },
  { label: "TikTok", key: "tiktok" },
  { label: "YouTube", key: "youtube" },
  { label: "X", key: "x" },
];

export const footerContent: FooterContent = {
  brand: {
    tagline: brand.tagline,
    mission:
      "Thoughtfully coordinating trusted travel experiences across Ghana.",
  },

  columns: [
    {
      heading: "Explore",
      links: [
        { label: "Explore Ghana", href: "/destinations" },
        { label: "Accra", href: "/destinations/accra" },
        { label: "Cape Coast & Elmina", href: "/destinations/cape-coast" },
        { label: "Volta Region", href: "/destinations/volta-region" },
        { label: "Contact", href: "/contact" },
        { label: "How It Works", href: "/#how-it-works" },
        { label: "Upcoming Trips", href: "/trips" },
        { label: "Past Events", href: "/past-events" },
        { label: "Plan My Trip", href: "/plan" },
        { label: "Become a Partner", href: "/partners" },
      ],
    },
  ],

  contact: {
    phone: brand.contact.phoneDisplay,
    phoneHref: brand.contact.phoneHref,
    email: brand.contact.email,
    emailHref: `mailto:${brand.contact.email}`,
    location: "Accra, Ghana",
    whatsappHref: whatsappLink(
      "Hi TransVista Africa, I would like help planning my trip.",
    ),
  },

  newsletter: {
    eyebrow: "Newsletter",
    title: "Get our newsletter",
    description: "New group trips, ideas for exploring Ghana and TransVista news, by email.",
    nameLabel: "Your name",
    emailLabel: "Email address",
    submit: "Subscribe",
    busy: "Subscribing…",
    note: "Unsubscribe any time.",
    error: "We couldn't sign you up just now. Please try again.",
    joined: { title: "You're on the list", body: "Thank you for subscribing. We'll email you when there's news to share." },
    already: { title: "You're already on our list", body: "This email is already signed up, so there's nothing else to do." },
    confirm: {
      title: "Check your inbox",
      body: "You unsubscribed before, so we've emailed you a link to confirm you want our emails again.",
    },
  },

  community: {
    eyebrow: "Travel updates on WhatsApp",
    title: "Join the TransVista community",
    description:
      "Get new group-trip announcements, Ghana travel inspiration and useful planning updates directly from our official channel.",
    href: brand.socials.whatsappChannel,
    cta: "Follow our WhatsApp Channel",
  },

  // Only platforms with a real profile URL are shown.
  socials: socialPlatforms.flatMap(({ label, key }) => {
    const href: string = brand.socials[key];
    return href ? [{ label, key, href }] : [];
  }),

  bottom: {
    copyright: `© ${new Date().getFullYear()} TransVista Africa Ltd. All rights reserved.`,
    builtWith: "Built with ❤️ in Ghana.",
    links: [
      {
        label: "Payment, Booking & Refund Policy",
        href: "/policies/payment-booking-refunds",
      },
      { label: "Privacy Policy", href: "/privacy" },
      { label: "Terms of Service", href: "/terms" },
      { label: "Cookies", href: "/privacy#cookies" },
      { label: "Photo Credits", href: "/photo-credits" },
    ],
  },
};
