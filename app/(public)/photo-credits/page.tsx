import type { Metadata } from "next";
import Image from "next/image";
import { Container } from "@/components/ui/Container";
import { PageHeader } from "@/components/shared/PageHeader";
import { stockPhotos } from "@/constants/data/stockPhotos";
import { pageMetadata } from "@/lib/seo/pageMetadata";

export const metadata: Metadata = pageMetadata({
  title: "Photo credits",
  description: "The photographers whose pictures we use while we take our own.",
  path: "/photo-credits",
});

const linkClass = "font-medium text-brand-blue-800 underline underline-offset-4";

export default function PhotoCreditsPage() {
  return (
    <main id="main-content" className="bg-canvas">
      <PageHeader
        eyebrow="Thank you"
        title="Photo credits"
        lead="We use these pictures from Wikimedia Commons while we take our own."
      />
      <section className="py-12 lg:py-16">
        <Container>
          <ul className="grid gap-x-8 gap-y-8 sm:grid-cols-2">
            {stockPhotos.map((photo) => (
              <li key={photo.src} className="flex gap-4">
                <div className="relative h-20 w-28 shrink-0 overflow-hidden rounded-xl bg-slate-100">
                  <Image src={photo.src} alt="" fill sizes="112px" quality={75} className="object-cover" />
                </div>
                <div className="min-w-0 text-sm leading-6 text-slate-600">
                  <p className="font-semibold text-slate-900">{photo.alt}</p>
                  <p className="break-words">
                    <a href={photo.source} target="_blank" rel="noopener noreferrer" className={linkClass}>
                      “{photo.title}”
                    </a>{" "}
                    by {photo.author},{" "}
                    <a href={photo.licenceUrl} target="_blank" rel="noopener noreferrer" className={linkClass}>
                      {photo.licence}
                    </a>
                    . {photo.changes} by us.
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </Container>
      </section>
    </main>
  );
}
