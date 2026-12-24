import type { Metadata } from "next";
import { Container } from "@/components/ui/Container";
import { PageHeader } from "@/components/shared/PageHeader";
import { TripBuilder } from "@/components/trip-builder/TripBuilder";
import { tripStarts } from "@/content/tripBuilder";
import { requireTransportAccess } from "@/lib/transport/server";
import { pageMetadata } from "@/lib/seo/pageMetadata";

export const dynamic = "force-dynamic";
export const metadata: Metadata = pageMetadata({
  title: "Build Your Own Ghana Trip",
  description: "Choose your transport, places, food, photos and extras in Ghana, and see the total as you go.",
  path: "/build-trip",
});

export default async function BuildTripPage({ searchParams }: { searchParams: Promise<{ start?: string }> }) {
  const mode = await requireTransportAccess();
  const { start } = await searchParams;
  return (
    <main id="main-content" className="bg-canvas">
      <PageHeader eyebrow="Your trip, your way" title="Build your trip." lead="Choose your transport, places, food and extras. The total changes as you choose, and you pay nothing until every part is confirmed." />
      <section className="py-10 lg:py-14">
        <Container><TripBuilder testMode={mode === "test"} starts={tripStarts} initialStart={tripStarts.some((s) => s.slug === start) ? start! : ""} /></Container>
      </section>
    </main>
  );
}
