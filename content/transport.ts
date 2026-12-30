/** Trips and vehicles for pre-booked transport. Prices live in the database. */
export const transportTrips = [
  { value: "airport", label: "Airport transfer, Accra", needsDropoff: true },
  { value: "accra-day", label: "Accra, full day (up to 10 hours)", needsDropoff: false },
  { value: "aburi-day", label: "Aburi, day trip from Accra", needsDropoff: false },
  { value: "akosombo-day", label: "Akosombo, day trip from Accra", needsDropoff: false },
  { value: "cape-coast-day", label: "Cape Coast, day trip from Accra", needsDropoff: false },
  { value: "cape-coast-weekend", label: "Cape Coast, 2 days and 1 night", needsDropoff: false },
  { value: "volta-day", label: "Volta Region, day trip from Accra", needsDropoff: false },
  { value: "volta-weekend", label: "Volta Region, 2 days and 1 night", needsDropoff: false },
] as const;

const vehicles: Record<string, string> = {
  saloon: "Saloon car",
  "mini-suv": "Small SUV",
  suv: "Large SUV",
  minibus: "Minibus",
  coach: "30-seat bus",
};

/** Kept as "Silver Toyota RAV4", so the customer reads it in one go. */
export const carColours = ["White", "Silver", "Grey", "Black", "Blue", "Red", "Wine", "Green", "Gold", "Beige", "Brown", "Yellow", "Orange", "Purple"];
export function splitCar(car: string | null | undefined) {
  const [first, ...rest] = (car ?? "").trim().split(/\s+/);
  const colour = carColours.find((c) => c.toLowerCase() === first?.toLowerCase());
  return colour ? { colour, make: rest.join(" ") } : { colour: "", make: (car ?? "").trim() };
}

// Common models in Ghana, smallest first. Anything not listed is left to the partner's own tick.
const models: { size: number; name: string; match: RegExp }[] = [
  { size: 3, name: "a bus", match: /\b(coaster|county|rosa|civilian)\b/i },
  { size: 2, name: "a minibus", match: /\b(hiace|urvan|h[ -]?1|h[ -]?350|sprinter|transit|starex|staria)\b/i },
  { size: 1, name: "an SUV", match: /\b((corolla|yaris) cross|rav[ -]?4|cr[ -]?v|hr[ -]?v|tucson|sportage|santa ?fe|sorento|creta|land ?cruiser|prado|fortuner|highlander|4 ?runner|pajero|patrol|x-?trail|qashqai|duster|vitara|rush|explorer|escape)\b/i },
  { size: 0, name: "a saloon or small car", match: /\b(corolla|camry|avensis|vitz|yaris|belta|elantra|accent|sonata|i ?10|i ?20|civic|accord|sentra|sunny|almera|altima|picanto|morning|rio|cerato|matiz|spark|cruze|swift|dzire|golf|passat)\b/i },
];
const sizes: Record<string, number> = { saloon: 0, "mini-suv": 1, suv: 1, minibus: 2, coach: 3 };
/** What the car is, if we know it is smaller than the one booked. A bigger one is fine. */
export function carTooSmall(make: string, booked: string) {
  const model = models.find((m) => m.match.test(make));
  return model && model.size < (sizes[booked] ?? 0) ? model.name : null;
}

/** Minutes left to answer a job. "now" comes from the server so every screen agrees. */
export const minutesLeft = (iso: string | null, now: number) => (iso ? Math.max(0, Math.ceil((Date.parse(iso) - now) / 60_000)) : null);
export const SOON_MINUTES = 10;
export function answerLabel(iso: string | null, now: number) {
  const left = minutesLeft(iso, now);
  if (left === null) return "asked, no answer yet";
  return left <= 60 ? `asked, ${left} ${left === 1 ? "minute" : "minutes"} left to answer` : `asked, must answer by ${answerBy(iso!)}`;
}

export const vehicleLabel = (value: string) => vehicles[value] ?? value;
export const tripLabel = (value: string) => transportTrips.find((t) => t.value === value)?.label ?? value;
export const cedis = (amount: number) => `GH₵${Number(amount).toLocaleString("en-GB", { maximumFractionDigits: 2 })}`;
export const travelDay = (date: string) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
/** "2:35 pm" in Ghana. */
export const clockTime = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Africa/Accra" });
export const answerBy = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { weekday: "long", hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Africa/Accra" });
