import type { Metadata } from "next";
import { BadgeCheck, CalendarCheck2, Handshake, MessageCircle, PhoneCall, Users } from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import { pageMetadata } from "@/lib/seo/pageMetadata";
import { Container } from "@/components/ui/Container";
import { PageHeader } from "@/components/shared/PageHeader";
import { PartnerApplicationForm } from "@/components/partners/PartnerApplicationForm";
import { partnerTypes } from "@/lib/partners/config";
import { whatsappLink } from "@/lib/whatsapp";

export const metadata: Metadata = pageMetadata({
  title: "Become a TransVista Partner",
  description:
    "Tour guides, transport providers, lodges, attractions and tour operators: apply to work with TransVista Africa on group trips across Ghana. Free to apply, reply within 2 working days.",
  path: "/partners",
});

const benefits = [
  {
    icon: Users,
    title: "Groups, not one-offs",
    body: "We bring planned groups of travellers on set dates, so you can prepare and earn from full bookings.",
  },
  {
    icon: CalendarCheck2,
    title: "Bookings agreed in advance",
    body: "You get the date, group size and what's needed ahead of time, with one TransVista contact for the trip.",
  },
  {
    icon: Handshake,
    title: "Clear rates, in writing",
    body: "We agree your prices and terms with you before we sell anything, and pay on the terms we agree.",
  },
  {
    icon: BadgeCheck,
    title: "Shown to our travellers",
    body: "Approved partners are featured in our trip plans, on social media and, with your OK, on our website.",
  },
];

const steps = [
  { icon: MessageCircle, title: "Apply", body: "Fill in the form below. It takes about 5 minutes and is free." },
  { icon: PhoneCall, title: "We get in touch", body: "Someone from our team calls or WhatsApps you within 2 working days." },
  { icon: BadgeCheck, title: "We verify", body: "We confirm your details and, where needed, visit or check references." },
  { icon: Handshake, title: "We agree and start", body: "We agree rates and terms, then start including you in our trips." },
];

const faqs = [
  {
    q: "Does it cost anything to become a partner?",
    a: "No. Applying and partnering are free. TransVista will never ask you to pay to become a partner.",
  },
  {
    q: "Do I need a registered business?",
    a: "No. Independent guides and drivers are welcome. Tell us about any licence, certificate or registration you have, and we'll talk through what's needed for the work.",
  },
  {
    q: "How do bookings and payments work?",
    a: "When a trip needs your service, we confirm the date, group size and price with you in advance. Payment follows the terms we agree together before the first booking.",
  },
  {
    q: "I applied. What happens now?",
    a: "Keep your phone close. We call or WhatsApp you within 2 working days. If you haven't heard from us, message us on WhatsApp with your application reference.",
  },
];

type PartnersPageProps = {
  searchParams: Promise<{ type?: string | string[] }>;
};

export default async function PartnersPage({ searchParams }: PartnersPageProps) {
  const params = await searchParams;
  const initialType = (Array.isArray(params.type) ? params.type[0] : params.type) ?? "";

  return (
    <main id="main-content" className="bg-canvas">
      <PageHeader
        eyebrow="Partner with TransVista"
        title="Grow with the groups we bring to Ghana’s best places."
        lead="We work with local guides, drivers, lodges, attractions and tour operators to run safe, well-organised group trips. If you serve travellers, we’d like to hear from you."
      >
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <a
            href="#apply"
            className="inline-flex h-12 items-center justify-center rounded-full bg-brand-orange-600 px-7 text-base font-semibold text-brand-blue-700 transition hover:bg-brand-orange-700"
          >
            Apply to partner
          </a>
          <a
            href={whatsappLink("Hi TransVista Africa, I'd like to partner with you. Can we talk?")}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-brand-blue-200 bg-white px-7 text-base font-semibold text-brand-blue-700 transition hover:bg-brand-blue-50"
          >
            <FaWhatsapp className="h-5 w-5 text-[#25D366]" aria-hidden="true" />
            Ask us on WhatsApp
          </a>
        </div>
      </PageHeader>

      <section className="py-14 lg:py-20">
        <Container>
          <h2 className="font-display text-3xl font-semibold text-brand-blue-600 sm:text-4xl">Who we work with</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {partnerTypes.map((type) => (
              <a
                key={type.value}
                href={`?type=${type.value}#apply`}
                className="group rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-brand-orange-300 hover:shadow-sm"
              >
                <h3 className="text-lg font-semibold text-brand-blue-600">{type.label}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{type.blurb}</p>
                <span className="mt-3 inline-block text-sm font-semibold text-brand-orange-800 group-hover:underline">
                  Apply as {type.label.toLowerCase()} →
                </span>
              </a>
            ))}
          </div>
        </Container>
      </section>

      <section className="border-y border-slate-200/80 bg-sand py-14 lg:py-20">
        <Container>
          <h2 className="font-display text-3xl font-semibold text-brand-blue-600 sm:text-4xl">What you get</h2>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {benefits.map(({ icon: Icon, title, body }) => (
              <div key={title}>
                <Icon className="h-7 w-7 text-brand-orange-600" aria-hidden="true" />
                <h3 className="mt-3 text-lg font-semibold text-brand-blue-600">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{body}</p>
              </div>
            ))}
          </div>

          <h2 className="font-display mt-16 text-3xl font-semibold text-brand-blue-600 sm:text-4xl">How it works</h2>
          <ol className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map(({ icon: Icon, title, body }, index) => (
              <li key={title} className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-blue-600 text-sm font-bold text-white">
                    {index + 1}
                  </span>
                  <Icon className="h-5 w-5 text-brand-blue-500" aria-hidden="true" />
                </div>
                <h3 className="mt-4 text-lg font-semibold text-brand-blue-600">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{body}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      <section id="apply" className="scroll-mt-24 py-14 lg:py-20">
        <Container>
          <div className="mx-auto max-w-4xl">
            <h2 className="font-display text-3xl font-semibold text-brand-blue-600 sm:text-4xl">Apply to partner</h2>
            <p className="mt-3 text-lg leading-8 text-slate-600">
              It takes about 5 minutes. Fields marked * are required.
            </p>
            <div className="mt-8">
              <PartnerApplicationForm key={initialType} initialType={initialType} />
            </div>
          </div>
        </Container>
      </section>

      <section className="border-t border-slate-200/80 bg-sand py-14 lg:py-20">
        <Container>
          <div className="mx-auto max-w-3xl">
            <h2 className="font-display text-3xl font-semibold text-brand-blue-600 sm:text-4xl">Questions partners ask</h2>
            <div className="mt-8 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
              {faqs.map((faq) => (
                <details key={faq.q} className="group p-5">
                  <summary className="cursor-pointer list-none text-base font-semibold text-brand-blue-600">
                    {faq.q}
                  </summary>
                  <p className="mt-3 text-sm leading-6 text-slate-600">{faq.a}</p>
                </details>
              ))}
            </div>
          </div>
        </Container>
      </section>
    </main>
  );
}
