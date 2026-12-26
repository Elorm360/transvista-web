import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Camera, MapPin } from "lucide-react";
import { regions, type Place } from "@/constants/data/regions";
import { nearbyPhotoPlaces } from "@/constants/data/stockPhotos";
import { PhotoCredit } from "@/components/media/PhotoCredit";
import { PhotoPlaceholder } from "@/components/media/PhotoPlaceholder";

function PlaceCard({ place }: { place: Place }) {
  const body = (
    <>
      <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-slate-100">
        {place.image ? (
          <Image
            src={place.image}
            alt={place.imageAlt ?? place.name}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            quality={75}
            style={place.imageFocus ? { objectPosition: place.imageFocus } : undefined}
            className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
          />
        ) : (
          <PhotoPlaceholder label="Photos coming soon" caption={place.name} />
        )}
        <PhotoCredit author={place.photoCredit} />
        {place.photoCredit && nearbyPhotoPlaces.has(place.name) ? (
          <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-slate-800">
            Nearby view
          </span>
        ) : null}
        {place.image && !place.photoCredit ? (
          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-slate-800 backdrop-blur">
            <Camera aria-hidden="true" className="h-3 w-3" />
            Our trip photo
          </span>
        ) : null}
      </div>
      <h4 className="font-display mt-4 text-xl font-semibold tracking-tight text-brand-blue-600">
        {place.name}
      </h4>
      <p className="mt-1.5 text-[15px] leading-7 text-slate-600">{place.description}</p>
      {place.destinationSlug ? (
        <span className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-blue-800">
          Plan a visit
          <ArrowRight
            aria-hidden="true"
            className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1"
          />
        </span>
      ) : null}
    </>
  );

  return (
    <li className="group">
      {place.destinationSlug ? (
        <Link
          href={`/destinations/${place.destinationSlug}`}
          className="block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue-600 focus-visible:ring-offset-4"
        >
          {body}
        </Link>
      ) : (
        body
      )}
    </li>
  );
}

/** Ghana's regions one after another, each with its places and experiences. */
export function RegionDirectory() {
  return (
    <div className="pb-16 lg:pb-24">
      <nav
        aria-label="Jump to a region"
        className="sticky top-16 z-20 border-y border-slate-200 bg-canvas/95 backdrop-blur"
      >
        <ul className="mx-auto flex max-w-7xl gap-2 overflow-x-auto px-6 py-3 lg:px-8">
          {regions.map((region) => (
            <li key={region.id} className="shrink-0">
              <a
                href={`#${region.id}`}
                className="inline-flex rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-brand-blue-300 hover:text-brand-blue-800"
              >
                {region.name}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      {regions.map((region, index) => (
        <section
          key={region.id}
          id={region.id}
          aria-labelledby={`${region.id}-title`}
          className={`scroll-mt-32 py-14 lg:py-20 ${index % 2 === 1 ? "bg-white" : ""}`}
        >
          <div className="mx-auto max-w-7xl px-6 lg:px-8">
            <div className="max-w-3xl">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-brand-orange-800">
                <MapPin aria-hidden="true" className="h-3.5 w-3.5" />
                Region {index + 1} of {regions.length}
              </p>
              <h2
                id={`${region.id}-title`}
                className="font-display mt-3 text-3xl font-semibold tracking-tight text-brand-blue-900 sm:text-4xl"
              >
                {region.name}
              </h2>
              <p className="mt-2 text-lg font-medium text-slate-700">{region.tagline}</p>
              <p className="mt-3 text-[15px] leading-7 text-slate-600">{region.summary}</p>
              {region.ourTrip ? (
                <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-brand-blue-50 px-4 py-2 text-sm font-medium text-brand-blue-900">
                  <span aria-hidden="true" className="h-2 w-2 rounded-full bg-brand-orange-500" />
                  {region.ourTrip.href ? (
                    <Link href={region.ourTrip.href} className="underline-offset-4 hover:underline">
                      {region.ourTrip.label}
                    </Link>
                  ) : (
                    region.ourTrip.label
                  )}
                </p>
              ) : null}
            </div>

            <h3 className="sr-only">Places to visit in {region.name}</h3>
            <ul className="mt-10 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {region.places.map((place) => (
                <PlaceCard key={place.name} place={place} />
              ))}
            </ul>

            {region.experiences.length > 0 || region.destinations.length > 0 ? (
              <div className="mt-10 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h3 className="text-sm font-semibold uppercase tracking-[0.12em] text-slate-500">
                  Experiences in {region.name}
                </h3>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {region.experiences.map((experience) => (
                    <li key={experience.id}>
                      <Link
                        href={`/experiences/${experience.slug}`}
                        className="inline-flex items-center gap-1.5 rounded-full bg-brand-blue-800 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-blue-900"
                      >
                        {experience.name}
                        <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                      </Link>
                    </li>
                  ))}
                  {region.destinations.map((destination) => (
                    <li key={destination.id}>
                      <Link
                        href={`/destinations/${destination.slug}`}
                        className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-brand-blue-300 hover:text-brand-blue-800"
                      >
                        {destination.name} guide
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="mt-10 text-sm text-slate-600">
                We’re planning trips here.{" "}
                <Link href="/plan" className="font-semibold text-brand-blue-800 underline-offset-4 hover:underline">
                  Tell us you’re interested
                </Link>{" "}
                and we’ll shape one around you.
              </p>
            )}
          </div>
        </section>
      ))}
    </div>
  );
}
