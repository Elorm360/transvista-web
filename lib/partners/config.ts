/**
 * Partner types and the extra questions each one is asked.
 *
 * Shared by the public application form (/partners), the server action that
 * validates it, and the admin Partners pipeline, so a question added here
 * shows up everywhere.
 */

export const partnerTypes = [
  {
    value: "tour_guide",
    label: "Tour guide",
    blurb: "You guide visitors at sites, towns, hikes or cultural tours.",
  },
  {
    value: "transport",
    label: "Transport provider",
    blurb: "You own or run cars, vans, buses or coaches with drivers.",
  },
  {
    value: "accommodation",
    label: "Hotel, lodge or guesthouse",
    blurb: "You host travellers overnight and can take groups.",
  },
  {
    value: "attraction",
    label: "Attraction or experience",
    blurb: "A site, park, sanctuary, workshop or activity visitors pay to enjoy.",
  },
  {
    value: "tour_operator",
    label: "Tour operator or agency",
    blurb: "You package and run trips and want to work with us.",
  },
  {
    value: "other",
    label: "Something else",
    blurb: "Food, photography, events, crafts or another service for travellers.",
  },
] as const;

export type PartnerType = (typeof partnerTypes)[number]["value"];

export const partnerTypeValues = partnerTypes.map((t) => t.value) as PartnerType[];

export function partnerTypeLabel(value: string) {
  return partnerTypes.find((t) => t.value === value)?.label ?? value;
}

export type PartnerQuestion = {
  key: string;
  label: string;
  kind: "text" | "number" | "select" | "multi";
  options?: string[];
  placeholder?: string;
  required?: boolean;
};

const experienceOptions = ["Less than 1 year", "1–3 years", "3–5 years", "5–10 years", "More than 10 years"];

export const partnerQuestions: Record<PartnerType, PartnerQuestion[]> = {
  tour_guide: [
    { key: "languages", label: "Languages you guide in", kind: "text", placeholder: "For example: English, Ewe, Twi, French", required: true },
    { key: "areas", label: "Places and tours you guide", kind: "text", placeholder: "For example: Wli Falls, Mount Afadjato, Tafi Atome", required: true },
    { key: "experience", label: "Years of guiding", kind: "select", options: experienceOptions, required: true },
    { key: "certification", label: "Guide licence or certificate (if you have one)", kind: "text", placeholder: "Who issued it, and the year" },
    { key: "day_rate", label: "Your usual fee (GHS)", kind: "text", placeholder: "For example: GHS 300 a day, or per group" },
  ],
  transport: [
    { key: "vehicle_types", label: "Vehicles you have", kind: "multi", options: ["Saloon car", "SUV", "Minivan (7–8 seats)", "Minibus (12–18 seats)", "Bus (20–35 seats)", "Coach (40+ seats)"], required: true },
    { key: "fleet_size", label: "How many vehicles", kind: "number", placeholder: "1", required: true },
    { key: "largest_seats", label: "Seats in your largest vehicle", kind: "number", placeholder: "15" },
    { key: "drivers", label: "Do you provide the drivers?", kind: "select", options: ["Yes, always", "Sometimes", "No, vehicle only"], required: true },
    { key: "insurance", label: "Insurance", kind: "select", options: ["Comprehensive", "Third party", "Not sure"], required: true },
    { key: "rates", label: "Typical prices (GHS)", kind: "text", placeholder: "For example: Accra to Ho, 15-seater, GHS 2,500 return" },
  ],
  accommodation: [
    { key: "property_type", label: "Type of place", kind: "select", options: ["Hotel", "Lodge", "Guesthouse", "Eco-lodge", "Apartment or villa", "Other"], required: true },
    { key: "rooms", label: "Number of rooms", kind: "number", placeholder: "12", required: true },
    { key: "max_guests", label: "Most guests you can host at once", kind: "number", placeholder: "30" },
    { key: "room_rates", label: "Room prices per night (GHS)", kind: "text", placeholder: "For example: GHS 450–800" },
    { key: "group_rate", label: "Do you offer group rates?", kind: "select", options: ["Yes", "Open to discuss", "No"] },
  ],
  attraction: [
    { key: "what_visitors_do", label: "What visitors do there", kind: "text", placeholder: "For example: monkey feeding, guided forest walk", required: true },
    { key: "entry_fees", label: "Entry fees (GHS)", kind: "text", placeholder: "Adults, students, non-Ghanaians, groups", required: true },
    { key: "max_group", label: "Largest group you can take", kind: "number", placeholder: "40" },
    { key: "opening_hours", label: "Opening days and hours", kind: "text", placeholder: "For example: daily, 8am–5pm" },
  ],
  tour_operator: [
    { key: "services", label: "Trips and services you run", kind: "text", placeholder: "For example: Volta tours, airport pickups, school trips", required: true },
    { key: "experience", label: "Years in business", kind: "select", options: experienceOptions, required: true },
    { key: "registered", label: "Is the business registered?", kind: "select", options: ["Yes", "In progress", "No"] },
    { key: "group_size", label: "Usual group size", kind: "text", placeholder: "For example: 10–40 people" },
  ],
  other: [
    { key: "service", label: "What service do you offer?", kind: "text", placeholder: "For example: catering, photography, drumming and dance", required: true },
    { key: "prices", label: "Typical prices (GHS)", kind: "text" },
  ],
};

export const partnerStatuses = [
  { value: "new", label: "New", tone: "orange" },
  { value: "contacted", label: "Contacted", tone: "blue" },
  { value: "verifying", label: "Verifying", tone: "blue" },
  { value: "approved", label: "Approved", tone: "green" },
  { value: "declined", label: "Declined", tone: "neutral" },
] as const;

export type PartnerStatus = (typeof partnerStatuses)[number]["value"];

export function partnerStatusLabel(value: string) {
  return partnerStatuses.find((s) => s.value === value)?.label ?? value;
}

/** Regions shown on the form (Ghana's 16, plus outside Ghana). */
export const partnerRegions = [
  "Greater Accra", "Ashanti", "Central", "Eastern", "Volta", "Oti", "Western", "Western North",
  "Bono", "Bono East", "Ahafo", "Northern", "Savannah", "North East", "Upper East", "Upper West",
  "Outside Ghana",
];

export type PartnerApplicationInput = {
  partnerType: string;
  businessName: string;
  contactName: string;
  phone: string;
  email: string;
  region: string;
  town: string;
  description: string;
  links: string;
  details: Record<string, string>;
  consent: boolean;
  /** Honeypot: hidden from people. */
  website?: string;
};
