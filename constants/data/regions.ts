import { destinations, type Destination } from "./destinations";
import { experiences, type Experience } from "./experiences";
import { stockPhotoFor } from "./stockPhotos";

/**
 * Ghana's regions, in the order the Destinations page shows them, with the
 * places worth visiting in each.
 *
 * Photos: `image` is always our own. A place without one shows a borrowed,
 * credited photo from stockPhotos.ts until we have shot it ourselves.
 */

export type Place = {
  name: string;
  description: string;
  /** Our own photo, or null while we don't have one yet. */
  image: string | null;
  imageAlt?: string;
  /** Photographer, when the photo is borrowed. Filled in below. */
  photoCredit?: string;
  /** CSS object-position so the subject stays in frame, e.g. "50% 20%". */
  imageFocus?: string;
  /** Slug of the destination page that covers this place, if any. */
  destinationSlug?: string;
};

export type Region = {
  id: string;
  name: string;
  tagline: string;
  summary: string;
  /** A trip TransVista has already run here, shown as proof. */
  ourTrip?: { label: string; href?: string };
  /** Destination ids whose pages belong to this region. */
  destinationIds: string[];
  places: Place[];
};

const regionsData: Region[] = [
  {
    id: "central-region",
    name: "Central Region",
    tagline: "Castles, rainforest canopy and the Atlantic coast.",
    summary:
      "Ghana’s heritage coast. Walk Cape Coast and Elmina castles with context, cross the Kakum canopy, and slow down in the fishing towns and beaches between them.",
    ourTrip: {
      label: "Our Central Region Heritage & Adventure trip, November 2026",
      href: "/past-events/central-region-heritage-adventure-2026",
    },
    destinationIds: ["cape-coast", "kakum"],
    places: [
      {
        name: "Cape Coast Castle",
        description: "The castle museum, the dungeons and the Door of Return, with a guide who gives the history its weight.",
        image: "/images/destinations/cape-coast.jpg",
        imageAlt: "Cannons on the walls of Cape Coast Castle at sunset, on a TransVista trip",
        destinationSlug: "cape-coast",
      },
      {
        name: "Elmina Castle",
        description: "St George’s Castle, the oldest European building in sub-Saharan Africa, beside Elmina’s busy fishing harbour.",
        image: null,
        destinationSlug: "cape-coast",
      },
      {
        name: "Kakum National Park",
        description: "Rainforest walks and the famous canopy walkway, seven bridges high above the forest floor.",
        image: "/images/destinations/kakum-national-park.jpg",
        imageAlt: "The Kakum canopy walkway high in the rainforest, on the TransVista Central Region trip",
        destinationSlug: "kakum-national-park",
      },
      {
        name: "Assin Manso Slave River",
        description: "The Ancestral Slave River Park, where captives took their last bath before the march to the coast.",
        image: null,
      },
      {
        name: "Hans Cottage Botel",
        description: "A lakeside stop between Cape Coast and Kakum, known for its crocodiles and quiet lunches.",
        image: null,
      },
      {
        name: "Anomabo & the coast",
        description: "Fort William, palm-lined beaches and fishing villages along the Cape Coast road.",
        image: null,
      },
    ],
  },
  {
    id: "volta-region",
    name: "Volta Region",
    tagline: "Waterfalls, mountains and villages near the Togo border.",
    summary:
      "Green highlands, Ghana’s highest peak and its tallest waterfall. The Volta is where our first group trip went, and it is still one of our favourites.",
    ourTrip: { label: "Our first group trip: Mount Afadjato and Wli Falls, October 2025" },
    destinationIds: ["volta-region"],
    places: [
      {
        name: "Wli Falls",
        description: "Ghana’s tallest waterfall, reached by a forest walk, with a cool pool to wade into at the bottom.",
        image: "/images/places/wli-falls.jpg",
        imageAlt: "Travellers in the pool below Wli Falls on the TransVista Volta trip",
        imageFocus: "50% 30%",
        destinationSlug: "volta-region",
      },
      {
        name: "Mount Afadjato",
        description: "Ghana’s highest peak. A steep, rewarding climb with views over the Volta highlands and into Togo.",
        image: "/images/places/mount-afadjato.jpg",
        imageAlt: "TransVista travellers at the summit sign on Mount Afadjato",
        imageFocus: "50% 0%",
        destinationSlug: "volta-region",
      },
      {
        name: "Volta highlands",
        description: "Ridges, valleys and mountain villages around Amedzofe and Mount Gemi.",
        image: "/images/places/volta-highlands.jpg",
        imageAlt: "The Volta highlands seen from the trail on the TransVista Volta trip",
        imageFocus: "50% 40%",
        destinationSlug: "volta-region",
      },
      {
        name: "Tafi Atome Monkey Sanctuary",
        description: "Mona monkeys in a community-protected forest, with village guides.",
        image: null,
      },
      {
        name: "Kente weaving villages",
        description: "Ewe kente at Agotime Kpetoe and Agbozume, woven by hand on traditional looms.",
        image: null,
      },
      {
        name: "Keta Lagoon",
        description: "Fort Prinzenstein, the lagoon and the sea on either side of a narrow strip of land.",
        image: null,
      },
    ],
  },
  {
    id: "greater-accra",
    name: "Greater Accra",
    tagline: "The capital: food, music and where most journeys begin.",
    summary:
      "Most trips start in Accra. Give it a few days for Jamestown, the markets, the galleries and the food before heading out to the regions.",
    destinationIds: ["accra"],
    places: [
      {
        name: "Jamestown & the lighthouse",
        description: "Old Accra’s fishing harbour, boxing gyms and the red-and-white lighthouse.",
        image: null,
        destinationSlug: "accra",
      },
      {
        name: "Independence Square",
        description: "Black Star Square and the Independence Arch, Ghana’s parade ground by the sea.",
        image: null,
        destinationSlug: "accra",
      },
      {
        name: "Kwame Nkrumah Memorial Park",
        description: "The mausoleum and museum of Ghana’s first president.",
        image: null,
        destinationSlug: "accra",
      },
      {
        name: "Makola Market",
        description: "Accra’s biggest market: fabrics, food, beads and everything in between.",
        image: null,
        destinationSlug: "accra",
      },
      {
        name: "Labadi Beach",
        description: "The city’s best-known beach, busiest at weekends with music and food.",
        image: null,
        destinationSlug: "accra",
      },
      {
        name: "Shai Hills",
        description: "A reserve an hour from the city with baboons, antelope and caves.",
        image: null,
      },
    ],
  },
  {
    id: "eastern-region",
    name: "Eastern Region",
    tagline: "Botanical gardens, waterfalls and the Volta Lake.",
    summary:
      "Close to Accra and easy to combine with a Volta trip. Cool hills at Aburi, waterfalls, and the dam and bridge at Akosombo.",
    destinationIds: [],
    places: [
      {
        name: "Adomi Bridge & Akosombo",
        description: "The arched bridge over the Volta River and the dam that created Lake Volta.",
        image: "/images/places/adomi-bridge.jpg",
        imageAlt: "The Adomi Bridge over the Volta River, photographed on a TransVista trip",
        imageFocus: "50% 45%",
      },
      {
        name: "Aburi Botanical Gardens",
        description: "Cool air, old trees and a peaceful walk in the hills above Accra.",
        image: null,
      },
      {
        name: "Boti Falls",
        description: "Twin waterfalls and the Umbrella Rock nearby.",
        image: null,
      },
    ],
  },
  {
    id: "ashanti-region",
    name: "Ashanti Region",
    tagline: "The Asante kingdom’s living heartland.",
    summary:
      "Kumasi and the villages around it: royal history, kente, wood carving and Ghana’s largest natural lake.",
    destinationIds: ["kumasi"],
    places: [
      {
        name: "Manhyia Palace Museum",
        description: "The story of the Asante kings, told in the former royal palace.",
        image: null,
        destinationSlug: "kumasi",
      },
      {
        name: "Kejetia Market",
        description: "One of West Africa’s biggest markets, in the centre of Kumasi.",
        image: null,
        destinationSlug: "kumasi",
      },
      {
        name: "Bonwire kente village",
        description: "Where Asante kente is woven, with weavers at work.",
        image: null,
        destinationSlug: "kumasi",
      },
      {
        name: "Lake Bosomtwe",
        description: "A crater lake surrounded by hills, an easy day trip from Kumasi.",
        image: null,
        destinationSlug: "kumasi",
      },
    ],
  },
  {
    id: "western-region",
    name: "Western Region",
    tagline: "Quiet beaches, forts and rainforest.",
    summary:
      "Ghana’s greenest coast, further from Accra and worth the journey for its beaches, villages and forest.",
    destinationIds: [],
    places: [
      {
        name: "Nzulezo stilt village",
        description: "A village built on stilts over a lake, reached by canoe.",
        image: null,
      },
      {
        name: "Busua & Butre",
        description: "Surf, beaches and Fort Batenstein above the bay.",
        image: null,
      },
      {
        name: "Ankasa Conservation Area",
        description: "Ghana’s wettest rainforest, rich in birds and butterflies.",
        image: null,
      },
      {
        name: "Cape Three Points",
        description: "The southernmost point of Ghana, with its lighthouse and forest.",
        image: null,
      },
    ],
  },
  {
    id: "northern-ghana",
    name: "Northern Ghana",
    tagline: "Savannah, wildlife and ancient mosques.",
    summary:
      "The Northern, Savannah and Upper East regions: elephants at Mole, Sudanese-style mosques and a very different side of Ghana.",
    destinationIds: ["mole"],
    places: [
      {
        name: "Mole National Park",
        description: "Ghana’s largest wildlife park, with walking and jeep safaris among elephants.",
        image: null,
        destinationSlug: "mole-national-park",
      },
      {
        name: "Larabanga Mosque",
        description: "One of the oldest mosques in West Africa, built of mud and timber.",
        image: null,
      },
      {
        name: "Paga crocodile ponds",
        description: "Sacred crocodiles near the Burkina Faso border.",
        image: null,
      },
      {
        name: "Tamale",
        description: "The north’s main city and the gateway to Mole.",
        image: null,
      },
    ],
  },
];

export type RegionWithContent = Region & {
  destinations: Destination[];
  experiences: Experience[];
};

function withStockPhoto(place: Place): Place {
  const stock = place.image ? undefined : stockPhotoFor("places", place.name);
  return stock
    ? { ...place, image: stock.src, imageAlt: stock.alt, photoCredit: stock.author }
    : place;
}

/** Regions with their destination pages and experiences attached. */
export const regions: RegionWithContent[] = regionsData.map((region) => ({
  ...region,
  places: region.places.map(withStockPhoto),
  destinations: region.destinationIds
    .map((id) => destinations.find((item) => item.id === id))
    .filter((item): item is Destination => Boolean(item)),
  experiences: experiences.filter((item) =>
    region.destinationIds.includes(item.destinationId),
  ),
}));

export function getRegionForDestination(destinationId: string) {
  return regions.find((region) => region.destinationIds.includes(destinationId));
}
