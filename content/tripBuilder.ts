import { transportTrips, tripLabel } from "@/content/transport";

/** Build-your-own trips. Prices and choices live in the database. */
export type ServiceKind = "place" | "guide" | "tour" | "food" | "media" | "stay" | "extra";
export type TripService = {
  id: string; kind: ServiceKind; name: string; description: string | null; packages: string[];
  unit: "person" | "group"; unitLabel: string | null; covers: number | null; hours: number | null; price: number; priceVisitor: number | null;
  /** Can be confirmed as soon as the customer pays. */
  instant: boolean;
};

export const builderTrips = transportTrips.filter((t) => t.value !== "airport");
export { tripLabel };

/** Order on the page. `pick: "one"` shows a "no thanks" choice. */
export const serviceKinds: { kind: ServiceKind; title: string; short: string; hint?: string; pick: "one" | "many"; none?: string }[] = [
  { kind: "place", title: "Places and activities", short: "Places", hint: "Pick as many as you like. We’ll tell you if the day is too full.", pick: "many" },
  { kind: "tour", title: "Tour operator", short: "Tour", hint: "A local company that runs the tour for you, with their own guide.", pick: "one", none: "No tour operator" },
  { kind: "guide", title: "Guide", short: "Guide", pick: "one", none: "No guide" },
  { kind: "food", title: "Food", short: "Food", pick: "many" },
  { kind: "media", title: "Photos and video", short: "Photos", pick: "one", none: "No photographer" },
  { kind: "stay", title: "Place to stay", short: "Stay", pick: "one", none: "I’ll arrange my own" },
  { kind: "extra", title: "Extras", short: "Extras", pick: "many" },
];
export const kindTitle = (kind: string) => serviceKinds.find((k) => k.kind === kind)?.title ?? kind;

/** Rough time for activities on each trip, after the drive there and back. */
const activityHours: Record<string, number> = {
  "accra-day": 8, "aburi-day": 6, "akosombo-day": 5.5, "cape-coast-day": 5, "cape-coast-weekend": 12, "volta-day": 5, "volta-weekend": 12,
};
/** How full a trip is. Hours are rounded to the nearest half. */
export function dayLoad(trip: string, items: { hours: number | null }[]) {
  const hours = Math.round(items.reduce((sum, i) => sum + Number(i.hours ?? 0), 0) * 2) / 2;
  const room = dayRoom(trip);
  return { hours, room, tooFull: hours > room };
}
/** Hours for activities on this trip. */
export const dayRoom = (trip: string) => activityHours[trip] ?? 24;
export const hoursLabel = (hours: number) => `${hours} ${hours === 1 ? "hour" : "hours"}`;

/** Ready-made starting points. The slug matches trip_services.packages. */
export const tripStarts = [
  { slug: "accra-highlights", name: "Accra Highlights", length: "1 day", trip: "accra-day" },
  { slug: "volta-weekend", name: "Volta Weekend", length: "2 days, 1 night", trip: "volta-weekend" },
  { slug: "kakum-cape-coast-castle", name: "Kakum & Cape Coast Castle", length: "1 day", trip: "cape-coast-day" },
];

/** "No" or "nothing" is not a request, so it must not hold up a trip. */
export const realRequest = (text: string) =>
  /^(no+|none|nope|nah|nil|null|n\/?a|not applicable|nothing( else| more)?|not( really)?|that(['’]s| is) (all|it)|no thing)?[\s,]*(for now|at the moment)?[\s,]*(thanks|thank you)?[\s.!,-]*$/i.test(text.trim()) ? "" : text.trim();

/** Weekdays a partner keeps places for us, matching the database. */
export const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const heldLabel = (perDay: number, days: number[] | null) => `${perDay} a day${days ? `, ${days.map((d) => weekdays[d]).join(", ")} only` : ""}`;

export const notInTotal = [
  "Shopping, tips and personal spending",
  "Food and drinks you haven’t chosen here",
  "Getting to your pickup place",
  "Extra hours with the vehicle or photographer. We agree the price with you first.",
];

const quantity = (s: TripService, people: number) => (s.unit === "person" ? people : s.covers ? Math.ceil(people / s.covers) : 1);

/** Must match private.trip_line in the database, which checks the total again. */
export function servicePrice(s: TripService, residents: number, visitors: number) {
  return s.unit === "person"
    ? residents * s.price + visitors * (s.priceVisitor ?? s.price)
    : quantity(s, residents + visitors) * s.price;
}

export function quantityLabel(count: number, unitLabel: string) {
  if (unitLabel === "group") return "";
  return `${count} ${count === 1 ? unitLabel : unitLabel === "person" ? "people" : `${unitLabel}s`}`;
}

export function unitPriceLabel(s: TripService, money: (n: number) => string) {
  if (s.unit === "person") {
    return s.priceVisitor !== null && s.priceVisitor !== s.price
      ? `${money(s.price)} per Ghanaian, ${money(s.priceVisitor)} per non-Ghanaian`
      : `${money(s.price)} per person`;
  }
  const label = s.unitLabel ?? "group";
  return s.covers ? `${money(s.price)} per ${label}, for up to ${s.covers} people` : `${money(s.price)} for the group`;
}
