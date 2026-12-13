import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CalendarDays, Compass } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { Section } from "@/components/ui/Section";
import { Reveal } from "@/components/motion/Reveal";
import { pastEvents } from "@/lib/events/past-events";

export function FeaturedTrip() {
  const latestEvent = pastEvents[0];

  return (
    <Section id="featured-trip">
      <Container>
        <Reveal>
          <div className="overflow-hidden rounded-[20px] border border-border bg-white shadow-[0_8px_30px_rgba(19,30,69,0.08)]">
            <div className="grid lg:grid-cols-[0.8fr_1.2fr]">
              <div className="relative isolate flex min-h-[320px] flex-col justify-between overflow-hidden bg-brand-blue-600 p-8 text-ivory sm:p-10 lg:min-h-[420px]">
                {/* Our own photo from the Central Region trip. */}
                <Image
                  src="/images/destinations/kakum-national-park.jpg"
                  alt="The TransVista group crossing the Kakum canopy walkway on the Central Region trip"
                  fill
                  sizes="(max-width: 1024px) 100vw, 40vw"
                  quality={75}
                  className="-z-20 object-cover object-[72%_50%]"
                />
                <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-indigo-deep/90 via-indigo-deep/30 to-indigo-deep/10" />
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-sunrise text-indigo-deep">
                  <Compass className="h-6 w-6" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-semibold uppercase tracking-[0.16em] text-gold">TransVista experiences</p>
                  <p className="font-display mt-3 text-3xl font-semibold text-ivory [text-shadow:0_2px_12px_rgba(0,0,0,0.35)]">Journeys worth remembering.</p>
                </div>
              </div>

              <div className="p-7 sm:p-10 lg:p-12">
                <p className="text-[13px] font-semibold uppercase tracking-[0.16em] text-brand-orange-800">
                  {latestEvent ? "Our latest past event" : "Our event archive"}
                </p>
                <h2 className="font-display mt-4 text-3xl font-semibold tracking-tight text-brand-blue-600 sm:text-4xl">
                  {latestEvent ? latestEvent.title : "Explore TransVista past events"}
                </h2>
                <p className="mt-4 max-w-2xl text-base leading-7 text-slate-600">
                  {latestEvent
                    ? "Explore the route, destinations and details from our completed Central Region group experience. Attendees can also share private feedback to help us improve."
                    : "Explore completed group experiences organised by TransVista across Ghana."}
                </p>
                {latestEvent && (
                  <div className="mt-7 flex items-center gap-3 text-sm text-slate-700">
                    <CalendarDays className="h-5 w-5 text-brand-orange-800" aria-hidden="true" />
                    {latestEvent.dateLabel}
                  </div>
                )}
                <Link
                  href="/past-events"
                  className="mt-8 inline-flex h-12 items-center justify-center gap-2 rounded-full bg-sunrise px-[26px] text-base font-semibold text-indigo-deep transition-colors hover:bg-sunrise-hover"
                >
                  Explore Past Events
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </Container>
    </Section>
  );
}
