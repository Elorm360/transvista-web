import { familyStatuses, NEWSLETTER_INTEREST, type FamilyStatus } from "@/lib/family/config";

/** Who an announcement goes to. Unsubscribed members are always left out. */
export type FamilyAudience = {
  /** "travellers" = people who joined as travellers or for the newsletter, which promises new trips; "everyone" = all sign-ups. */
  who: "travellers" | "everyone";
  /** Empty = any region. */
  regions: string[];
  /** Also include people who did not answer the region or trip-length question. */
  includeUnknown: boolean;
  /** Empty = any trip length. */
  tripLengths: string[];
  /** Follow-up stages to include. */
  statuses: FamilyStatus[];
};

export const defaultAudience: FamilyAudience = {
  who: "travellers",
  regions: [],
  includeUnknown: true,
  tripLengths: [],
  statuses: ["new", "contacted", "interested", "booked"],
};

export type AudienceMember = {
  email: string;
  interest: string;
  status: string;
  regions: string[];
  tripLength: string | null;
  unsubscribedAt: string | null;
};

/** Tidy an audience that came from the browser. */
export function cleanAudience(input: Partial<FamilyAudience> | null | undefined): FamilyAudience {
  const statusValues = familyStatuses.map((s) => s.value) as string[];
  const list = (v: unknown, max = 12) =>
    Array.isArray(v) ? Array.from(new Set(v.map(String))).slice(0, max) : [];
  const statuses = list(input?.statuses).filter((s) => statusValues.includes(s)) as FamilyStatus[];
  return {
    who: input?.who === "everyone" ? "everyone" : "travellers",
    regions: list(input?.regions),
    includeUnknown: input?.includeUnknown !== false,
    tripLengths: list(input?.tripLengths),
    statuses: statuses.length ? statuses : defaultAudience.statuses,
  };
}

export function inAudience(member: AudienceMember, audience: FamilyAudience) {
  if (!member.email || member.unsubscribedAt) return false;
  if (!audience.statuses.includes(member.status as FamilyStatus)) return false;
  if (audience.who === "travellers" && member.interest !== "Traveler" && member.interest !== NEWSLETTER_INTEREST) return false;

  if (audience.regions.length) {
    const mine = member.regions ?? [];
    const match =
      mine.includes("anywhere") ||
      mine.some((r) => audience.regions.includes(r)) ||
      (mine.length === 0 && audience.includeUnknown);
    if (!match) return false;
  }

  if (audience.tripLengths.length) {
    const mine = member.tripLength;
    const match =
      mine === "any" ||
      (mine ? audience.tripLengths.includes(mine) : audience.includeUnknown);
    if (!match) return false;
  }

  return true;
}

/** First name for "Hi …", falling back to "there". */
export function firstName(fullName: string) {
  const first = fullName.trim().split(/\s+/)[0] ?? "";
  return first.length >= 2 ? first.charAt(0).toUpperCase() + first.slice(1) : "there";
}
