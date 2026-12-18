/**
 * Structured pricing for partner applications.
 *
 * Partners fill in a price list (rows) plus business terms. The same config
 * drives the public form, the server-side check, the emails and the admin
 * Partners panel. Stored in partner_applications.pricing (jsonb).
 */

import type { PartnerType } from "@/lib/partners/config";

export type PriceLine = {
  /** What is being priced, e.g. "Entry: non-Ghanaian adult" or "Canopy walk". */
  item: string;
  /** How it's charged, e.g. "per person", "per night". */
  unit: string;
  /** Price in GHS; null means "not offered / not given". */
  amount: number | null;
  /** Short extra detail: duration, route, minimum age, what's included. */
  note: string;
};

export type PartnerPricing = {
  lines: PriceLine[];
  /** Prices change with each request, so the partner quotes per trip. */
  quoteOnly: boolean;
  /** Are the prices listed what the public pays, or a rate for TransVista? */
  priceBasis: "public" | "trade" | "";
  /** What the partner offers TransVista on top. */
  partnerOffer: "none" | "discount" | "commission" | "discuss" | "";
  offerPercent: number | null;
  /** Group pricing: from how many people, and what changes. */
  groupFrom: number | null;
  groupOffer: string;
  /** Free places for group leaders / guides: 1 free per N paying. */
  freePlaceEvery: number | null;
  /** Who counts as a child (attractions, accommodation). */
  childAges: string;
  includes: string;
  excludes: string;
  payment: "on_arrival" | "deposit" | "invoice" | "discuss" | "";
  depositPercent: number | null;
  paymentMethods: string[];
  /** yyyy-mm-dd, or "" when not given. */
  validUntil: string;
  seasonal: boolean;
};

export type PricingConfig = {
  title: string;
  intro: string;
  /** Rows shown ready to fill; the partner just types the amount. */
  presets: Array<Pick<PriceLine, "item" | "unit"> & { hint?: string }>;
  /** Units offered in the dropdown for this partner type. */
  units: string[];
  /** Label and examples for rows the partner adds themselves. */
  extraTitle: string;
  extraHint: string;
  itemPlaceholder: string;
  notePlaceholder: string;
  showChildAges: boolean;
  showFreePlaces: boolean;
  includesPlaceholder: string;
  excludesPlaceholder: string;
};

export const MAX_PRICE_LINES = 20;
export const MAX_AMOUNT = 1_000_000;

export const priceBasisOptions = [
  { value: "public", label: "What anyone pays (public prices)" },
  { value: "trade", label: "Special rates for TransVista (trade rates)" },
] as const;

export const partnerOfferOptions = [
  { value: "none", label: "No, these are our best prices" },
  { value: "discount", label: "Yes, a discount for TransVista groups" },
  { value: "commission", label: "Yes, a commission on what TransVista books" },
  { value: "discuss", label: "Open to discuss" },
] as const;

export const paymentOptions = [
  { value: "on_arrival", label: "Pay on the day" },
  { value: "deposit", label: "Deposit before, balance on the day" },
  { value: "invoice", label: "Invoice after the trip" },
  { value: "discuss", label: "Open to discuss" },
] as const;

export const paymentMethodOptions = ["Cash", "Mobile money", "Bank transfer", "Card"];

const common = {
  includesPlaceholder: "For example: guide, safety gear, drinking water",
  excludesPlaceholder: "For example: food, tips, photography",
};

export const pricingConfig: Record<PartnerType, PricingConfig> = {
  attraction: {
    title: "Entry tickets and experiences",
    intro: "Enter the price for each ticket type. Leave a box empty if it doesn't apply. Then add any activities or extras visitors pay for.",
    presets: [
      { item: "Entry: Ghanaian adult", unit: "per person" },
      { item: "Entry: Ghanaian child or student", unit: "per person" },
      { item: "Entry: non-Ghanaian adult", unit: "per person" },
      { item: "Entry: non-Ghanaian child or student", unit: "per person" },
    ],
    units: ["per person", "per group", "per hour", "per session", "per camera", "per vehicle"],
    extraTitle: "Activities and extras",
    extraHint: "Things visitors can pay for on top of entry, such as a canopy walk, guided tour, boat ride or filming fee.",
    itemPlaceholder: "For example: Canopy walk",
    notePlaceholder: "For example: 45 minutes, age 8+",
    showChildAges: true,
    showFreePlaces: true,
    includesPlaceholder: "For example: site guide, entry to the museum",
    excludesPlaceholder: "For example: canopy walk, filming, food",
  },
  tour_guide: {
    title: "Your guiding fees",
    intro: "Enter your usual fees. Leave a box empty if you don't offer it.",
    presets: [
      { item: "Half day (up to 4 hours)", unit: "per group" },
      { item: "Full day", unit: "per group" },
      { item: "Each extra day on a multi-day trip", unit: "per day" },
    ],
    units: ["per group", "per person", "per day", "per hour", "per site"],
    extraTitle: "Other fees",
    extraHint: "For example: a hike up Mount Afadjato, a town walking tour, or an overnight allowance.",
    itemPlaceholder: "For example: Mount Afadjato hike",
    notePlaceholder: "For example: up to 15 people",
    showChildAges: false,
    showFreePlaces: false,
    ...common,
    includesPlaceholder: "For example: guiding in English and Ewe",
    excludesPlaceholder: "For example: my transport and meals, site entry fees",
  },
  transport: {
    title: "Your vehicle rates",
    intro: "Add a row for each vehicle and type of trip you price. Say whether it's a day rate, a one-way trip or a return trip.",
    presets: [],
    units: ["per day", "per one-way trip", "per return trip", "per km", "per hour"],
    extraTitle: "Vehicles and routes",
    extraHint: "One row for each vehicle and route you often do.",
    itemPlaceholder: "For example: Coach (45 seats), Accra to Cape Coast",
    notePlaceholder: "For example: 2 days, driver sleeps over",
    showChildAges: false,
    showFreePlaces: false,
    includesPlaceholder: "For example: driver, fuel, tolls, air conditioning",
    excludesPlaceholder: "For example: driver's food and lodging on overnight trips",
  },
  accommodation: {
    title: "Your room rates",
    intro: "Add a row for each room type. Enter the price per night.",
    presets: [
      { item: "Standard double room", unit: "per room per night" },
      { item: "Twin room (2 beds)", unit: "per room per night" },
    ],
    units: ["per room per night", "per person per night", "per bed per night", "per night (whole place)"],
    extraTitle: "More rooms and extras",
    extraHint: "For example: family room, dormitory bed, extra mattress, dinner.",
    itemPlaceholder: "For example: Family room (4 people)",
    notePlaceholder: "For example: breakfast included",
    showChildAges: true,
    showFreePlaces: true,
    includesPlaceholder: "For example: breakfast, Wi-Fi, parking",
    excludesPlaceholder: "For example: dinner, laundry",
  },
  tour_operator: {
    title: "Your trips and packages",
    intro: "Add the trips you sell most, with the price per person and what it covers.",
    presets: [],
    units: ["per person", "per group", "per person per day"],
    extraTitle: "Packages",
    extraHint: "One row for each trip or package.",
    itemPlaceholder: "For example: 2-day Volta tour",
    notePlaceholder: "For example: minimum 10 people, transport and lodging",
    showChildAges: false,
    showFreePlaces: true,
    ...common,
  },
  other: {
    title: "Your prices",
    intro: "Add what you charge for. One row for each service.",
    presets: [],
    units: ["per person", "per group", "per event", "per hour", "per day", "per item"],
    extraTitle: "Services",
    extraHint: "For example: lunch per person, drumming and dance per performance, photography per day.",
    itemPlaceholder: "For example: Local lunch",
    notePlaceholder: "For example: minimum 20 plates",
    showChildAges: false,
    showFreePlaces: false,
    ...common,
  },
};

export function emptyPricing(type: PartnerType): PartnerPricing {
  return {
    lines: pricingConfig[type].presets.length
      ? pricingConfig[type].presets.map((p) => ({ item: p.item, unit: p.unit, amount: null, note: "" }))
      : // No standard rows for this type: start with two blank ones to fill in.
        [0, 1].map(() => ({ item: "", unit: pricingConfig[type].units[0], amount: null, note: "" })),
    quoteOnly: false,
    priceBasis: "",
    partnerOffer: "",
    offerPercent: null,
    groupFrom: null,
    groupOffer: "",
    freePlaceEvery: null,
    childAges: "",
    includes: "",
    excludes: "",
    payment: "",
    depositPercent: null,
    paymentMethods: [],
    validUntil: "",
    seasonal: false,
  };
}

const text = (v: unknown, max: number) => String(v ?? "").trim().replace(/\s+/g, " ").slice(0, max);
const pick = <T extends string>(v: unknown, allowed: readonly T[]): T | "" => (allowed.includes(v as T) ? (v as T) : "");

function num(v: unknown, max: number, decimals = 0): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(String(v).replace(/[, ]/g, ""));
  if (!Number.isFinite(n) || n < 0 || n > max) return null;
  const f = 10 ** decimals;
  return Math.round(n * f) / f;
}

/**
 * Check and tidy pricing sent from the browser. Throws a friendly message when
 * `strict` (the public form) and nothing usable was given.
 */
export function cleanPricing(input: unknown, type: PartnerType, strict: boolean): PartnerPricing | null {
  if (!input || typeof input !== "object") {
    if (strict) throw new Error("Please add at least one price, or tick that you quote for each trip.");
    return null;
  }
  const raw = input as Record<string, unknown>;
  const units = pricingConfig[type].units;

  const lines: PriceLine[] = (Array.isArray(raw.lines) ? raw.lines : [])
    .slice(0, MAX_PRICE_LINES)
    .map((l) => {
      const line = (l ?? {}) as Record<string, unknown>;
      const unit = text(line.unit, 40);
      return {
        item: text(line.item, 120),
        unit: units.includes(unit) ? unit : units[0],
        amount: num(line.amount, MAX_AMOUNT, 2),
        note: text(line.note, 160),
      };
    })
    // Keep rows that say something; drop empty preset rows.
    .filter((l) => l.item && l.amount !== null);

  const methods = Array.isArray(raw.paymentMethods) ? raw.paymentMethods.map(String).filter((m) => paymentMethodOptions.includes(m)) : [];
  const validUntil = /^\d{4}-\d{2}-\d{2}$/.test(String(raw.validUntil ?? "")) ? String(raw.validUntil) : "";
  const partnerOffer = pick(raw.partnerOffer, partnerOfferOptions.map((o) => o.value));
  const payment = pick(raw.payment, paymentOptions.map((o) => o.value));

  const pricing: PartnerPricing = {
    lines,
    quoteOnly: raw.quoteOnly === true,
    priceBasis: pick(raw.priceBasis, priceBasisOptions.map((o) => o.value)),
    partnerOffer,
    offerPercent: partnerOffer === "discount" || partnerOffer === "commission" ? num(raw.offerPercent, 100, 1) : null,
    groupFrom: num(raw.groupFrom, 1000),
    groupOffer: text(raw.groupOffer, 160),
    freePlaceEvery: pricingConfig[type].showFreePlaces ? num(raw.freePlaceEvery, 1000) : null,
    childAges: pricingConfig[type].showChildAges ? text(raw.childAges, 80) : "",
    includes: text(raw.includes, 300),
    excludes: text(raw.excludes, 300),
    payment,
    depositPercent: payment === "deposit" ? num(raw.depositPercent, 100) : null,
    paymentMethods: methods,
    validUntil,
    seasonal: raw.seasonal === true,
  };

  if (strict) {
    if (!pricing.lines.length && !pricing.quoteOnly) {
      throw new Error("Please add at least one price with an amount, or tick that you quote for each trip.");
    }
    if (pricing.lines.length && !pricing.priceBasis) {
      throw new Error("Please say whether your prices are public prices or rates for TransVista.");
    }
  }

  const hasAnything = pricing.lines.length || pricing.quoteOnly || pricing.priceBasis || pricing.partnerOffer || pricing.payment || pricing.includes || pricing.excludes;
  return hasAnything ? pricing : null;
}

export const ghs = (amount: number) =>
  `GHS ${amount.toLocaleString("en-GB", { minimumFractionDigits: Number.isInteger(amount) ? 0 : 2, maximumFractionDigits: 2 })}`;

const labelOf = <T extends { value: string; label: string }>(list: readonly T[], v: string) => list.find((o) => o.value === v)?.label ?? "";

/** Plain-language summary rows for emails and the admin panel. */
export function pricingSummary(p: PartnerPricing): Array<{ label: string; value: string }> {
  const rows: Array<{ label: string; value: string }> = [];
  for (const l of p.lines) {
    rows.push({ label: l.item, value: `${l.amount !== null ? ghs(l.amount) : "—"} ${l.unit}${l.note ? ` (${l.note})` : ""}` });
  }
  if (p.quoteOnly) rows.push({ label: "Pricing", value: "Quotes for each trip" });
  if (p.priceBasis) rows.push({ label: "These prices are", value: labelOf(priceBasisOptions, p.priceBasis) });
  if (p.partnerOffer) {
    rows.push({ label: "Offer to TransVista", value: `${labelOf(partnerOfferOptions, p.partnerOffer)}${p.offerPercent !== null ? `: ${p.offerPercent}%` : ""}` });
  }
  if (p.groupFrom || p.groupOffer) rows.push({ label: "Group price", value: [p.groupFrom ? `From ${p.groupFrom} people` : "", p.groupOffer].filter(Boolean).join(": ") });
  if (p.freePlaceEvery) rows.push({ label: "Free places", value: `1 free for every ${p.freePlaceEvery} paying` });
  if (p.childAges) rows.push({ label: "Child prices apply to", value: p.childAges });
  if (p.includes) rows.push({ label: "Price includes", value: p.includes });
  if (p.excludes) rows.push({ label: "Not included", value: p.excludes });
  if (p.payment) rows.push({ label: "Payment", value: `${labelOf(paymentOptions, p.payment)}${p.depositPercent !== null ? ` (${p.depositPercent}% deposit)` : ""}` });
  if (p.paymentMethods.length) rows.push({ label: "Accepts", value: p.paymentMethods.join(", ") });
  if (p.validUntil || p.seasonal) {
    rows.push({ label: "Valid", value: [p.validUntil ? `Until ${new Date(`${p.validUntil}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}` : "", p.seasonal ? "prices change by season" : ""].filter(Boolean).join(", ") });
  }
  return rows;
}
