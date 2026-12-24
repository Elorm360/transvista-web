import type { Metadata } from "next";
import { Container } from "@/components/ui/Container";
import { PageHeader } from "@/components/shared/PageHeader";
import { BookTransport } from "@/components/transport/BookTransport";
import { requireTransportAccess } from "@/lib/transport/server";
import { pageMetadata } from "@/lib/seo/pageMetadata";

export const dynamic = "force-dynamic";
export const metadata: Metadata = pageMetadata({
  title: "Book a Car or Bus with a Driver",
  description: "Book a car, minibus or bus with a driver in Ghana. See the price first, and pay only after your ride is confirmed.",
  path: "/transport",
});

export default async function TransportPage() {
  const mode = await requireTransportAccess();
  return (
    <main id="main-content" className="bg-canvas">
      <PageHeader eyebrow="Transport" title="Book a car or bus with a driver." lead="See your price now. We confirm a vehicle with one of our partners, and you pay only after that." />
      <section className="py-10 lg:py-14">
        <Container>
          <div className="mx-auto max-w-3xl"><BookTransport testMode={mode === "test"} /></div>
        </Container>
      </section>
    </main>
  );
}
