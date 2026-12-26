import data from "./stock-photos.json";

/**
 * Borrowed photos that fill a spot until TransVista has its own.
 *
 * Every one is from Wikimedia Commons under a licence that allows commercial
 * use (CC0, CC BY or CC BY-SA). The licences require the photographer's name,
 * so keep `PhotoCredit` on the photo and the /photo-credits page linked.
 *
 * To replace one with our own photo, see docs/PHOTOS.md. Our own always wins.
 */
export type StockPhoto = {
  src: string;
  alt: string;
  author: string;
  title: string;
  licence: string;
  licenceUrl: string;
  source: string;
  changes: string;
};

const photos = data as Record<string, StockPhoto>;

/** Which borrowed photo stands in for which place or page. */
const uses = {
  places: {
    "Elmina Castle": "elmina-castle",
    "Assin Manso Slave River": "assin-manso",
    "Hans Cottage Botel": "hans-cottage-crocodile",
    "Anomabo & the coast": "anomabo",
    "Tafi Atome Monkey Sanctuary": "tafi-atome",
    "Kente weaving villages": "kente-weaving",
    "Keta Lagoon": "keta-lagoon",
    "Jamestown & the lighthouse": "jamestown-lighthouse",
    // Ghana has no clear right to publish photos of modern monuments, so these
    // two show the city around them until we have permission or our own photo.
    "Independence Square": "accra-view",
    "Kwame Nkrumah Memorial Park": "accra-coast",
    "Makola Market": "makola-market",
    "Labadi Beach": "labadi-beach",
    "Shai Hills": "shai-hills",
    "Aburi Botanical Gardens": "aburi-gardens",
    "Boti Falls": "boti-falls",
    "Manhyia Palace Museum": "manhyia-palace-museum",
    "Kejetia Market": "kejetia-market",
    "Bonwire kente village": "bonwire-kente",
    "Lake Bosomtwe": "lake-bosomtwe",
    "Nzulezo stilt village": "nzulezo",
    "Busua & Butre": "busua-beach",
    "Ankasa Conservation Area": "ankasa",
    "Cape Three Points": "cape-three-points",
    "Mole National Park": "mole-elephants",
    "Larabanga Mosque": "larabanga-mosque",
    "Paga crocodile ponds": "paga-crocodile-pond",
    Tamale: "tamale",
  },
  destinations: {
    accra: "accra-jamestown",
    kumasi: "kumasi-market-roofs",
    "mole-national-park": "mole-elephant",
  },
  experiences: {
    "accra-city-culture": "jamestown-lighthouse",
    "kumasi-ashanti-culture": "ashanti-brass-beads",
    "mole-wildlife-safari": "mole-elephants",
  },
} satisfies Record<string, Record<string, string>>;

export function stockPhotoFor(kind: keyof typeof uses, key: string): StockPhoto | undefined {
  const id = (uses[kind] as Record<string, string>)[key];
  return id ? photos[id] : undefined;
}

/** Places whose stand-in photo shows the area nearby, not the place itself. */
export const nearbyPhotoPlaces = new Set(["Independence Square", "Kwame Nkrumah Memorial Park"]);

export const stockPhotos: StockPhoto[] = Object.values(photos);
