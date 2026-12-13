/**
 * Our own photographs from past events, keyed by event slug. The first
 * photo is the event's cover on the Past Events page.
 */
export type EventPhoto = { src: string; alt: string };

export const eventPhotos: Record<string, EventPhoto[]> = {
  "central-region-heritage-adventure-2026": [
    {
      src: "/images/destinations/kakum-national-park.jpg",
      alt: "The TransVista group crossing the Kakum canopy walkway",
    },
    {
      src: "/images/destinations/cape-coast.jpg",
      alt: "Cannons on the walls of Cape Coast Castle at sunset",
    },
    {
      src: "/images/experiences/kakum-canopy-walk-original.jpg",
      alt: "A traveller on the Kakum canopy walkway",
    },
    {
      src: "/images/experiences/cape-coast-heritage-original.jpg",
      alt: "The Door of Return at Cape Coast Castle",
    },
  ],
};

export function getEventPhotos(slug: string): EventPhoto[] {
  return eventPhotos[slug] ?? [];
}
