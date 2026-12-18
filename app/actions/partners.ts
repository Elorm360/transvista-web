"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { allowFormSubmission, RATE_LIMIT_MESSAGE } from "@/lib/security/rateLimit";
import { sendRequestEmails } from "@/lib/email/sendRequestEmails";
import { hasAdminArea, NO_ACCESS_MESSAGE, resolveAdminAccess } from "@/lib/auth/access";
import { toActionResult } from "@/lib/actions/result";
import { logAudit } from "@/lib/audit";
import {
  partnerQuestions,
  partnerRegions,
  partnerStatuses,
  partnerTypeLabel,
  partnerTypeValues,
  type PartnerApplicationInput,
  type PartnerStatus,
  type PartnerType,
} from "@/lib/partners/config";
import { cleanPricing, pricingSummary } from "@/lib/partners/pricing";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phonePattern = /^[+\d][\d\s()-]{6,24}$/;

function clean(value: unknown, max = 300) {
  return String(value ?? "").trim().replace(/\s+/g, " ").slice(0, max);
}

/** Multi-line text: keep line breaks, trim each line. */
function cleanBlock(value: unknown, max: number) {
  return String(value ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/\s+/g, " "))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, max);
}

function reference() {
  return `TVPA-${new Date().getUTCFullYear()}-${crypto.randomUUID().replaceAll("-", "").slice(0, 8).toUpperCase()}`;
}

/**
 * Check and tidy an application. Shared by the public form and by the team
 * adding a partner they found themselves (where fewer fields are required).
 */
function validate(input: PartnerApplicationInput, strict: boolean) {
  const partnerType = clean(input.partnerType, 40) as PartnerType;
  if (!partnerTypeValues.includes(partnerType)) throw new Error("Choose what kind of partner you are.");

  const contactName = clean(input.contactName, 120);
  const businessName = clean(input.businessName, 160);
  const phone = clean(input.phone, 30);
  const email = clean(input.email, 254).toLowerCase();
  const region = clean(input.region, 80);
  const town = clean(input.town, 120);
  const description = cleanBlock(input.description, 2000);
  const links = clean(input.links, 500);

  if (contactName.length < 2) throw new Error("Please enter your name (at least 2 letters).");
  if (!phonePattern.test(phone)) throw new Error("Please enter a phone or WhatsApp number we can reach.");
  if (email && !emailPattern.test(email)) throw new Error("Please check the email address.");
  if (!partnerRegions.includes(region)) throw new Error("Choose the region you work in.");
  if (strict && description.length < 20) throw new Error("Tell us a little more about what you offer (a sentence or two).");

  // Only keep the questions that belong to this partner type.
  const details: Record<string, string> = {};
  for (const question of partnerQuestions[partnerType]) {
    const raw = input.details?.[question.key];
    let value = clean(raw, 300);
    if (question.kind === "number" && value) {
      const n = Math.round(Number(value));
      value = Number.isFinite(n) && n >= 0 && n <= 100000 ? String(n) : "";
    }
    if (question.kind === "select" && value && !question.options?.includes(value)) value = "";
    if (question.kind === "multi" && value) {
      value = value
        .split("|")
        .map((v) => v.trim())
        .filter((v) => question.options?.includes(v))
        .join(", ");
    }
    if (strict && question.required && !value) throw new Error(`Please answer: ${question.label}.`);
    if (value) details[question.key] = value;
  }

  const pricing = cleanPricing(input.pricing, partnerType, strict);

  return { partnerType, contactName, businessName, phone, email, region, town, description, links, details, pricing };
}

export type PartnerSubmitResult =
  | { success: true; reference: string; emailSent: boolean }
  | { success: false; message: string };

/** Public: the "Become a partner" form on /partners. */
export async function submitPartnerApplication(input: PartnerApplicationInput): Promise<PartnerSubmitResult> {
  // Bots fill the hidden field; pretend it worked and save nothing.
  if (input.website) return { success: true, reference: "TVPA-RECEIVED", emailSent: true };

  let app: ReturnType<typeof validate>;
  try {
    app = validate(input, true);
  } catch (error) {
    return { success: false, message: error instanceof Error ? error.message : "Please check the form." };
  }
  if (!input.consent) {
    return { success: false, message: "Please agree that we may contact you about your application." };
  }

  if (!(await allowFormSubmission("partner_application", { email: app.email || undefined }))) {
    return { success: false, message: RATE_LIMIT_MESSAGE };
  }

  const ref = reference();
  const supabase = await createClient();
  const { error } = await supabase.from("partner_applications").insert({
    reference: ref,
    partner_type: app.partnerType,
    business_name: app.businessName || null,
    contact_name: app.contactName,
    email: app.email || null,
    phone: app.phone,
    region: app.region,
    town: app.town || null,
    description: app.description,
    links: app.links || null,
    details: app.details,
    pricing: app.pricing,
  });

  if (error) {
    console.error("[submitPartnerApplication] Insert failed:", error);
    return { success: false, message: "We could not save your application. Please try again, or message us on WhatsApp." };
  }

  let emailSent = false;
  try {
    const labels = Object.fromEntries(partnerQuestions[app.partnerType].map((q) => [q.key, q.label]));
    emailSent = await sendRequestEmails({
      variant: "partner",
      fullName: app.contactName,
      email: app.email,
      reference: ref,
      customerTitle: "Your partner application is with us",
      customerIntro:
        "Thank you for applying to partner with TransVista Africa. Here is a copy of what you sent us.",
      adminTitle: "New partner application",
      details: [
        { label: "Partner type", value: partnerTypeLabel(app.partnerType) },
        ...(app.businessName ? [{ label: "Business", value: app.businessName }] : []),
        { label: "Phone / WhatsApp", value: app.phone },
        ...(app.email ? [{ label: "Email", value: app.email }] : []),
        { label: "Location", value: [app.town, app.region].filter(Boolean).join(", ") },
        { label: "About", value: app.description },
        ...Object.entries(app.details).map(([key, value]) => ({ label: labels[key] ?? key, value })),
        ...(app.pricing ? pricingSummary(app.pricing) : []),
        ...(app.links ? [{ label: "Links", value: app.links }] : []),
      ],
    });
  } catch (emailError) {
    console.error("[submitPartnerApplication] Email failed:", emailError);
  }

  // No email given means nothing to deliver, so there is nothing to warn about.
  return { success: true, reference: ref, emailSent: app.email ? emailSent : true };
}

/* ── Admin: Partners pipeline ─────────────────────────────────────────── */

async function requireOperations() {
  if (!(await hasAdminArea("departures"))) throw new Error(NO_ACCESS_MESSAGE);
  const access = await resolveAdminAccess();
  if (access.status !== "ok") throw new Error(NO_ACCESS_MESSAGE);
  return access.access;
}

/** Team: add a partner found through outreach (WhatsApp, calls, visits). */
export async function addPartner(input: PartnerApplicationInput & { status: string; agreedRates: string; notes: string }) {
  return toActionResult(async () => {
    const me = await requireOperations();
    const c = validate(input, false);
    const status = partnerStatuses.some((s) => s.value === input.status) ? (input.status as PartnerStatus) : "contacted";
    const ref = reference();
    const { data, error } = await (await createClient())
      .from("partner_applications")
      .insert({
        reference: ref,
        source: "outreach",
        partner_type: c.partnerType,
        business_name: c.businessName || null,
        contact_name: c.contactName,
        email: c.email || null,
        phone: c.phone,
        region: c.region,
        town: c.town || null,
        description: c.description || null,
        links: c.links || null,
        details: c.details,
        pricing: c.pricing,
        status,
        agreed_rates: cleanBlock(input.agreedRates, 2000) || null,
        notes: cleanBlock(input.notes, 5000) || null,
        added_by: me.memberId,
        updated_by: me.memberId,
      })
      .select("id")
      .single();
    if (error || !data) {
      console.error("[addPartner]", error);
      throw new Error("The partner could not be saved. Please try again.");
    }
    await logAudit("partner.added", `Added partner ${c.businessName || c.contactName} (${partnerTypeLabel(c.partnerType)})`, {
      type: "partner_application",
      id: data.id,
    });
    revalidatePath("/admin/partners");
    return { id: data.id as string, reference: ref };
  });
}

/** Team: move a partner along the pipeline and keep rates and notes. */
export async function updatePartner(
  id: string,
  changes: { status: string; agreedRates: string; notes: string },
) {
  return toActionResult(async () => {
    const me = await requireOperations();
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error("This partner could not be found. Refresh the page.");
    if (!partnerStatuses.some((s) => s.value === changes.status)) throw new Error("Choose a status.");

    const supabase = await createClient();
    const { data: before } = await supabase
      .from("partner_applications")
      .select("status, business_name, contact_name")
      .eq("id", id)
      .maybeSingle();
    if (!before) throw new Error("This partner could not be found. Refresh the page.");

    const { error } = await supabase
      .from("partner_applications")
      .update({
        status: changes.status,
        agreed_rates: cleanBlock(changes.agreedRates, 2000) || null,
        notes: cleanBlock(changes.notes, 5000) || null,
        updated_by: me.memberId,
      })
      .eq("id", id);
    if (error) {
      console.error("[updatePartner]", error);
      throw new Error("The changes could not be saved. Please try again.");
    }

    const name = before.business_name || before.contact_name;
    if (before.status !== changes.status) {
      await logAudit("partner.status_changed", `Moved partner ${name} to ${changes.status}`, {
        type: "partner_application",
        id,
      }, { from: before.status, to: changes.status });
    } else {
      await logAudit("partner.updated", `Updated notes for partner ${name}`, { type: "partner_application", id });
    }
    revalidatePath("/admin/partners");
    return { id };
  });
}

/**
 * Owner only: permanently delete a partner (spam, duplicates, or someone who asked to be removed).
 * The database enforces the same rule. Nothing else references partner records, so nothing is orphaned.
 * The name must be typed back as confirmation; the audit log keeps who deleted whom.
 */
export async function deletePartner(id: string, confirmName: string) {
  return toActionResult(async () => {
    const me = await requireOperations();
    if (me.role !== "owner") throw new Error("Only the Owner can permanently delete a partner.");
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error("This partner could not be found. Refresh the page.");

    const supabase = await createClient();
    const { data: before } = await supabase
      .from("partner_applications")
      .select("reference, partner_type, status, business_name, contact_name")
      .eq("id", id)
      .maybeSingle();
    if (!before) throw new Error("This partner could not be found. It may already have been deleted.");

    const name = before.business_name || before.contact_name;
    const normalise = (value: string) => value.trim().replace(/\s+/g, " ").toLowerCase();
    if (normalise(confirmName) !== normalise(name)) throw new Error(`Type the name exactly as shown (${name}) to confirm.`);

    const { data: deleted, error } = await supabase.from("partner_applications").delete().eq("id", id).select("id");
    if (error) {
      console.error("[deletePartner]", error);
      throw new Error("The partner could not be deleted. Please try again.");
    }
    if (!deleted?.length) throw new Error("The partner could not be deleted. Only the Owner can delete partners.");

    await logAudit("partner.deleted", `Permanently deleted partner ${name} (${before.reference})`, {
      type: "partner_application",
      id,
    }, { reference: before.reference, partnerType: before.partner_type, status: before.status });
    revalidatePath("/admin/partners");
    return { id };
  });
}
