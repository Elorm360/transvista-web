import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo/pageMetadata";
import { RegionDirectory } from "@/components/destinations/RegionDirectory";
import { PageHeader } from "@/components/shared/PageHeader";

export const metadata: Metadata = pageMetadata({
  title: "Ghana Destinations",
  description:
    "Explore Ghana region by region: Central Region castles and Kakum, Volta waterfalls and Mount Afadjato, Accra, Kumasi, the Western coast and the north.",
  path: "/destinations",
});

export default function DestinationsPage() {
  return (
    <main id="main-content" className="bg-canvas">
      <PageHeader
        eyebrow="Explore Ghana"
        title="Ghana, region by region."
        lead="Every region and the places worth visiting in it. Pick a region, then let TransVista shape the journey around your dates, budget and pace."
      />
      <RegionDirectory />
    </main>
  );
}
