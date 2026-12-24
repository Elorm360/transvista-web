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

export const vehicleLabel = (value: string) => vehicles[value] ?? value;
export const tripLabel = (value: string) => transportTrips.find((t) => t.value === value)?.label ?? value;
export const cedis = (amount: number) => `GH₵${Number(amount).toLocaleString("en-GB", { maximumFractionDigits: 2 })}`;
export const travelDay = (date: string) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
export const answerBy = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { weekday: "long", hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Africa/Accra" });
