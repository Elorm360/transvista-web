import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo/pageMetadata";
import { JsonLd, breadcrumbSchema, experienceSchema } from "@/lib/seo/jsonLd";
import { notFound } from "next/navigation";
import { ExperienceDetail } from "@/components/experiences/ExperienceDetail";
import {
  experiences,
  getExperienceBySlug,
} from "@/constants/data/experiences";
import { getDestinationById } from "@/constants/data/destinations";

type ExperiencePageProps = {
  params: Promise<{
    slug: string;
  }>;
};

export function generateStaticParams() {
  return experiences.map((experience) => ({ slug: experience.slug }));
}

export async function generateMetadata({
  params,
}: ExperiencePageProps): Promise<Metadata> {
  const { slug } = await params;
  const experience = getExperienceBySlug(slug);

  if (!experience) {
    return { title: "Experience" };
  }

  return pageMetadata({
    title: experience.name,
    description: experience.description,
    path: `/experiences/${experience.slug}`,
    // A link preview can't show a photographer's credit, so only use our own.
    ...(experience.photoCredit ? {} : { image: experience.image, imageAlt: experience.imageAlt }),
  });
}

export default async function ExperiencePage({
  params,
}: ExperiencePageProps) {
  const { slug } = await params;
  const experience = getExperienceBySlug(slug);

  if (!experience) {
    notFound();
  }

  const destination = getDestinationById(experience.destinationId);

  return (
    <>
      <JsonLd
        data={[
          experienceSchema(experience, destination),
          breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Experiences", path: "/experiences" },
            { name: experience.name, path: `/experiences/${experience.slug}` },
          ]),
        ]}
      />
      <ExperienceDetail experience={experience} destination={destination} />
    </>
  );
}
