import { createClient } from "@/lib/supabase/server";

export interface CommunityMember {
  /** Unique row id */
  id: string;
  /** The member's full name */
  fullName: string;
  /** The member's email address */
  email: string;
  /** The member's phone number (may be null) */
  phone: string | null;
  /** The member's country */
  country: string;
  /** The member's interest/role */
  interest: string;
  /** When they joined (ISO string) */
  createdAt: string;
  /** Follow-up stage: new, contacted, interested, booked, not_interested */
  status: string;
  notes: string | null;
  regions: string[];
  tripLength: string | null;
  travelTimes: string[];
  travelWith: string | null;
  budget: string | null;
  statusChangedAt: string | null;
  lastEmailedAt: string | null;
  unsubscribedAt: string | null;
}

/**
 * getCommunityMembers
 *
 * Fetches every community member from the leads table,
 * sorted newest first, with all fields needed for display.
 *
 * @returns Array of CommunityMember objects
 */
export async function getCommunityMembers(): Promise<CommunityMember[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("leads")
    .select(
      "id, full_name, email, phone, country, interest, created_at, status, notes, regions, trip_length, travel_times, travel_with, budget, status_changed_at, last_emailed_at, unsubscribed_at",
    )
    .order("created_at", { ascending: false });

  if (error) {
    console.error("[getCommunityMembers] Supabase error:", error);
    // Throw so app/admin/error.tsx shows an error instead of an empty list.
    throw new Error("Community members could not be loaded.");
  }

  return (data ?? []).map((row) => ({
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone ?? null,
    country: row.country ?? "—",
    interest: row.interest ?? "—",
    createdAt: row.created_at,
    status: row.status ?? "new",
    notes: row.notes ?? null,
    regions: row.regions ?? [],
    tripLength: row.trip_length ?? null,
    travelTimes: row.travel_times ?? [],
    travelWith: row.travel_with ?? null,
    budget: row.budget ?? null,
    statusChangedAt: row.status_changed_at ?? null,
    lastEmailedAt: row.last_emailed_at ?? null,
    unsubscribedAt: row.unsubscribed_at ?? null,
  }));
}
