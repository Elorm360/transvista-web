import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { cn } from "@/lib/utils";
import { OrganizationSchema } from "@/components/seo/OrganizationSchema";
import { JsonLd, websiteSchema } from "@/lib/seo/jsonLd";
import { seoConfig } from "@/constants/config/seo";
import { Analytics } from "@vercel/analytics/next";

// Fonts are bundled in app/fonts (licences in app/fonts/LICENSES.txt) instead
// of next/font/google, so a build never depends on reaching Google Fonts.
// A failed Google Fonts download broke the production deploy on 16 Dec 2026.
const geist = localFont({
  src: "./fonts/geist-variable.woff2",
  variable: "--font-sans",
  weight: "100 900",
});

const jakarta = localFont({
  src: "./fonts/plus-jakarta-sans-latin-wght-normal.woff2",
  variable: "--font-jakarta",
  weight: "200 800",
});

const fraunces = localFont({
  src: [
    { path: "./fonts/fraunces-latin-wght-normal.woff2", style: "normal", weight: "100 900" },
    { path: "./fonts/fraunces-latin-wght-italic.woff2", style: "italic", weight: "100 900" },
  ],
  variable: "--font-display",
});

export const viewport: Viewport = {
  themeColor: "#1B2A5E",
};

export const metadata: Metadata = {
  metadataBase: new URL(seoConfig.url),

  title: {
    default: seoConfig.title,
    template: `%s | ${seoConfig.shortTitle}`,
  },

  description: seoConfig.description,

  keywords: seoConfig.keywords,

  authors: [
    {
      name: seoConfig.author,
    },
  ],

  creator: seoConfig.author,

  publisher: seoConfig.author,

  applicationName: seoConfig.shortTitle,

  alternates: {
    canonical: "/",
  },

  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-16.png", sizes: "16x16", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },

  openGraph: {
    type: "website",
    locale: seoConfig.locale,
    url: seoConfig.url,
    siteName: seoConfig.name,
    title: seoConfig.title,
    description: seoConfig.description,
    images: [
      {
        url: seoConfig.openGraphImage,
        width: 1200,
        height: 630,
        alt: "TransVista Africa",
      },
    ],
  },

  twitter: {
    card: "summary_large_image",
    title: seoConfig.title,
    description: seoConfig.description,
    images: [seoConfig.openGraphImage],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={cn("font-sans", geist.variable)}>
      <body className={`${jakarta.variable} ${fraunces.variable} antialiased`}>
        <OrganizationSchema />
        <JsonLd data={websiteSchema()} />
        {children}
        <Analytics />
      </body>
    </html>
  );
}
