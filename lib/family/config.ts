/**
 * TransVista Family: travel preferences asked on the sign-up form, and the
 * follow-up stages the team uses in Admin → Community. Shared by the form,
 * the server actions and the admin screens so the options never drift.
 */

export type Option = { value: string; label: string };

export const familyRegions: Option[] = [
  { value: "volta", label: "Volta (Wli, Tafi Atome, Afadjato)" },
  { value: "eastern", label: "Eastern (Akosombo, Aburi, Boti)" },
  { value: "central", label: "Central (Cape Coast, Kakum, Elmina)" },
  { value: "accra_ada", label: "Accra & Ada" },
  { value: "ashanti", label: "Ashanti (Kumasi)" },
  { value: "western", label: "Western beaches" },
  { value: "north", label: "The North (Mole)" },
  { value: "anywhere", label: "Anywhere new" },
];

export const familyTripLengths: Option[] = [
  { value: "day", label: "Day trips" },
  { value: "weekend", label: "Weekends (1–2 nights)" },
  { value: "longer", label: "Longer trips (3+ nights)" },
  { value: "any", label: "Any of these" },
];

export const familyTravelTimes: Option[] = [
  { value: "weekends", label: "Any weekend" },
  { value: "holidays", label: "Public holidays" },
  { value: "easter", label: "Easter" },
  { value: "midyear", label: "Mid-year (Jun–Aug)" },
  { value: "christmas", label: "Christmas & New Year" },
];

export const familyTravelWith: Option[] = [
  { value: "solo", label: "Just me" },
  { value: "friends", label: "Friends" },
  { value: "partner", label: "My partner" },
  { value: "family", label: "Family with children" },
  { value: "group", label: "Church or club group" },
  { value: "work", label: "Work team" },
];

export const familyBudgets: Option[] = [
  { value: "under_500", label: "Under GHS 500" },
  { value: "500_1000", label: "GHS 500 – 1,000" },
  { value: "1000_2000", label: "GHS 1,000 – 2,000" },
  { value: "over_2000", label: "Over GHS 2,000" },
];

export const familyStatuses = [
  { value: "new", label: "New" },
  { value: "contacted", label: "Contacted" },
  { value: "interested", label: "Interested" },
  { value: "booked", label: "Booked" },
  { value: "not_interested", label: "Not interested" },
] as const;

export type FamilyStatus = (typeof familyStatuses)[number]["value"];

export function familyStatusLabel(value: string) {
  return familyStatuses.find((s) => s.value === value)?.label ?? value;
}

export function labelFor(options: Option[], value: string | null | undefined) {
  if (!value) return "";
  return options.find((o) => o.value === value)?.label ?? value;
}

export function labelsFor(options: Option[], values: string[] | null | undefined) {
  return (values ?? []).map((v) => labelFor(options, v)).filter(Boolean);
}

/** Keep only values that are real options (and no duplicates). */
export function pickValues(options: Option[], values: unknown, max = 12): string[] {
  if (!Array.isArray(values)) return [];
  const allowed = new Set(options.map((o) => o.value));
  return Array.from(new Set(values.map(String).filter((v) => allowed.has(v)))).slice(0, max);
}

export function pickValue(options: Option[], value: unknown): string | null {
  const v = String(value ?? "");
  return options.some((o) => o.value === v) ? v : null;
}

/** Interest saved for people who only signed up to the newsletter. */
export const NEWSLETTER_INTEREST = "Newsletter";

export const WHATSAPP_CHANNEL_URL = "https://whatsapp.com/channel/0029VbBchTr0G0XluVpGfy2q";
export const SITE_URL = "https://www.transvistaafrica.com";
