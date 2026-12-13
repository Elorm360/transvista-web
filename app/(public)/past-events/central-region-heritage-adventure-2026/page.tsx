import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, MapPin, MessageSquareText } from "lucide-react";
import { pageMetadata } from "@/lib/seo/pageMetadata";
import { Container } from "@/components/ui/Container";
import { PageHeader } from "@/components/shared/PageHeader";
import { pastEvents } from "@/lib/events/past-events";
import { getEventPhotos } from "@/lib/events/eventPhotos";
import { createPublicClient } from "@/lib/supabase/public";

// Cached and refreshed every 5 minutes; admin event changes refresh it immediately.
export const revalidate = 300;

type EventRecord = {
  title: string; region: string; summary: string; description: string | null;
  start_date: string; pickup_location: string | null; price_amount: number | string;
  currency: string; itinerary: Array<{ title: string; detail: string }>;
};

async function getEvent(): Promise<{ event: EventRecord | null; allowStaticFallback: boolean }> {
  const supabase = createPublicClient();
  const { data, error } = await supabase.from("travel_events").select("status,title,region,summary,description,start_date,pickup_location,price_amount,currency,itinerary")
    .eq("slug", "central-region-heritage-adventure-2026").maybeSingle();
  if (error) {
    console.error("[CentralRegionPastEvent]", error);
    return { event: null, allowStaticFallback: true };
  }
  // No visible row may mean the event is no longer public under RLS; do not revive it.
  if (!data || data.status !== "completed") return { event: null, allowStaticFallback: false };
  return { event: data as EventRecord, allowStaticFallback: false };
}
function dateLabel(value: string) {
  return new Date(value + "T12:00:00").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}
function money(value: number | string, currency: string) {
  return new Intl.NumberFormat("en-GH", { style: "currency", currency, maximumFractionDigits: 2 }).format(Number(value));
}

export async function generateMetadata(): Promise<Metadata> {
  const { event, allowStaticFallback } = await getEvent();
  if (!event && !allowStaticFallback) return pageMetadata({ title: "Event unavailable", description: "This event is not currently listed in the public archive.", path: "/past-events" });
  return pageMetadata({
    title: (event?.title ?? "Central Region Heritage & Adventure") + " — Past Event",
    description: event?.summary ?? "A look back at TransVista's Central Region Heritage & Adventure Day Trip on 14 November 2026.",
    path: "/past-events/central-region-heritage-adventure-2026",
  });
}

export default async function CentralRegionPastEventPage() {
  const { event, allowStaticFallback } = await getEvent();
  if (!event && !allowStaticFallback) notFound();
  const fallback = pastEvents[0];
  const photos = getEventPhotos(fallback.slug);
  const title = event?.title ?? fallback.title;
  const summary = event?.summary ?? fallback.summary;
  const date = event ? dateLabel(event.start_date) : fallback.dateLabel;
  const pickup = event?.pickup_location ?? fallback.pickup;
  const itinerary = event?.itinerary?.length ? event.itinerary : fallback.destinations.map((destination) => ({ title: destination, detail: "" }));
  const price = event ? money(event.price_amount, event.currency) + " per person" : fallback.originalPriceLabel;

  return (
    <main id="main-content" className="bg-canvas">
      <PageHeader eyebrow={"Past event · " + (event?.region ?? fallback.region)} title={title} lead={event?.description ?? "A day of rainforest discovery, coastal heritage and shared experiences, organised by TransVista Africa."}>
        <div className="mt-7 flex flex-wrap gap-x-6 gap-y-3 text-sm font-medium text-slate-700">
          <span className="inline-flex items-center gap-2"><CalendarDays className="h-4 w-4 text-brand-orange-800" />{date}</span>
          <span className="inline-flex items-center gap-2"><MapPin className="h-4 w-4 text-brand-orange-800" />Departed from {pickup}</span>
        </div>
      </PageHeader>
      <section className="py-12 lg:py-16"><Container>
        <div className="grid gap-10 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-orange-800">The journey</p>
            <h2 className="font-display mt-3 text-3xl font-semibold text-brand-blue-600">A group experience across the Central Region</h2>
            <p className="mt-4 max-w-2xl text-base leading-7 text-slate-600">{summary}</p>
            <ol className="mt-8 space-y-4">
              {itinerary.map((stop, index) => <li key={stop.title} className="flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-5"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-blue-950 text-sm font-semibold text-white">{String(index + 1).padStart(2, "0")}</span><div><h3 className="font-semibold text-slate-900">{stop.title}</h3>{stop.detail && <p className="mt-1 text-sm leading-6 text-slate-600">{stop.detail}</p>}</div></li>)}
            </ol>
          </div>
          <aside className="h-fit rounded-3xl border border-slate-200 bg-white p-7 shadow-sm sm:p-8">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-orange-800">Event record</p>
            <dl className="mt-5 space-y-4 text-sm"><div><dt className="text-slate-500">Original package price</dt><dd className="mt-1 font-semibold text-slate-900">{price}</dd></div><div><dt className="text-slate-500">Departure point</dt><dd className="mt-1 font-semibold text-slate-900">{pickup}</dd></div><div><dt className="text-slate-500">Experience</dt><dd className="mt-1 font-semibold text-slate-900">Day trip · Group experience</dd></div></dl>
            <div className="mt-7 border-t border-slate-200 pt-6"><h3 className="font-display text-xl font-semibold text-brand-blue-600">Were you part of this journey?</h3><p className="mt-2 text-sm leading-6 text-slate-600">Your feedback helps us improve transport, organisation, itinerary planning and the overall experience. Responses are private and are not published as testimonials.</p><Link href={fallback.feedbackHref} className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-brand-orange-600 px-5 py-3.5 text-sm font-semibold text-brand-blue-700 transition hover:bg-brand-orange-700">Share event feedback <MessageSquareText className="h-4 w-4" /></Link></div>
            <Link href="/past-events" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-brand-blue-800 hover:text-brand-orange-800"><ArrowLeft className="h-4 w-4" />Back to Past Events</Link>
          </aside>
        </div>
        {photos.length ? (
          <section aria-labelledby="event-photos" className="mt-14">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-orange-800">From the day</p>
            <h2 id="event-photos" className="font-display mt-3 text-3xl font-semibold text-brand-blue-600">Event photographs</h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {photos.map((photo, index) => (
                <figure key={photo.src} className={`relative overflow-hidden rounded-2xl bg-slate-100 ${index === 0 ? "aspect-[4/3] sm:col-span-2 lg:row-span-2 lg:aspect-auto" : index === 1 && photos.length === 4 ? "aspect-[4/3] lg:col-span-2 lg:aspect-[8/3]" : "aspect-[4/3]"}`}>
                  <Image src={photo.src} alt={photo.alt} fill sizes={index < 2 ? "(max-width: 1024px) 100vw, 50vw" : "(max-width: 640px) 100vw, 25vw"} quality={75} className="object-cover" />
                </figure>
              ))}
            </div>
          </section>
        ) : null}
      </Container></section>
    </main>
  );
}
