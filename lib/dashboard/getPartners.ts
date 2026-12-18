import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { PartnerPricing } from "@/lib/partners/pricing";

export type PartnerRecord = {
  id: string;
  reference: string;
  partnerType: string;
  businessName: string | null;
  contactName: string;
  email: string | null;
  phone: string;
  region: string;
  town: string | null;
  description: string | null;
  links: string | null;
  details: Record<string, string>;
  pricing: PartnerPricing | null;
  source: "website" | "outreach";
  status: "new" | "contacted" | "verifying" | "approved" | "declined";
  agreedRates: string | null;
  notes: string | null;
  statusChangedAt: string;
  createdAt: string;
  updatedAt: string;
};

/** Partner applications and partners added by the team (operations team only; the database checks). */
export async function getPartners(): Promise<PartnerRecord[]> {
  const { data, error } = await (await createClient())
    .from("partner_applications")
    .select(
      "id, reference, partner_type, business_name, contact_name, email, phone, region, town, description, links, details, pricing, source, status, agreed_rates, notes, status_changed_at, created_at, updated_at",
    )
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) {
    console.error("[getPartners]", error);
    throw new Error("Partners could not be loaded. Refresh the page to try again.");
  }
  return (data ?? []).map((row) => ({
    id: row.id,
    reference: row.reference,
    partnerType: row.partner_type,
    businessName: row.business_name,
    contactName: row.contact_name,
    email: row.email,
    phone: row.phone,
    region: row.region,
    town: row.town,
    description: row.description,
    links: row.links,
    details: (row.details ?? {}) as Record<string, string>,
    pricing: (row.pricing ?? null) as PartnerPricing | null,
    source: row.source,
    status: row.status,
    agreedRates: row.agreed_rates,
    notes: row.notes,
    statusChangedAt: row.status_changed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}
