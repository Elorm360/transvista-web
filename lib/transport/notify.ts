import "server-only";
import { cedis, travelDay } from "@/content/transport";
import { tripLabel } from "@/content/tripBuilder";
import { sendTripConfirmedEmail } from "@/lib/email/sendTripConfirmedEmail";
import { sendInstantTripAlert } from "@/lib/email/sendInstantTripAlert";
import { sendTripDetailsEmail } from "@/lib/email/sendTripDetailsEmail";
import { createAdminClient } from "@/lib/supabase/admin";
import { linkOrigin, transportMode, transportRpc, type Driver } from "@/lib/transport/server";
import type { TripHost } from "@/lib/transport/trips";

/** In the team test, only an active team member's own address gets an email. */
export async function mayEmail(email: string) {
  if (transportMode() === "live") return true;
  const { data, error } = await createAdminClient().from("admin_team_members").select("email").eq("status", "active");
  if (error) return false;
  return (data ?? []).some((m) => String(m.email ?? "").trim().toLowerCase() === email.trim().toLowerCase());
}

type Confirmed = { token: string; reference: string; name: string; email: string; trip: string; date: string; time: string; people: number; total: number; due: number; paid: number; instant: boolean };

/**
 * Tells customers whose trip has just been confirmed, once each. Call it after
 * anything that can confirm a trip. It never throws, so a failed email never
 * undoes a partner's answer; the next change tries again.
 */
export async function emailConfirmedTrips() {
  try {
    const test = transportMode() !== "live";
    const trips = await transportRpc<Confirmed[]>("trip_claim_confirmed", { p_test: test });
    if (!trips.length) return;
    const origin = await linkOrigin();
    await Promise.all(trips.map(async (t) => {
      try {
        if (!(await mayEmail(t.email))) return;
        const sent = await sendTripConfirmedEmail({
          fullName: t.name, email: t.email, reference: t.reference, test, link: `${origin}/my-trip/${t.token}`,
          trip: tripLabel(t.trip), when: `${travelDay(t.date)}, ${t.time}`, people: t.people, total: cedis(t.total),
          due: t.due > 0 ? cedis(t.due) : null, full: t.due >= t.total, paid: t.paid > 0 ? cedis(t.paid) : null,
        });
        if (!sent) throw new Error("Resend refused the email");
        // Nobody was asked first, so the team has to tell the partners.
        if (t.instant && !test) await sendInstantTripAlert({ reference: t.reference, trip: tripLabel(t.trip), when: `${travelDay(t.date)}, ${t.time}`, link: `${origin}/admin/custom-trips` });
      } catch (error) {
        console.error("[emailConfirmedTrips]", t.reference, error);
        await transportRpc("trip_unclaim_confirmed", { p_token: t.token });
      }
    }));
  } catch (error) {
    console.error("[emailConfirmedTrips]", error);
  }
}

type Details = {
  token: string; reference: string; name: string; email: string; trip: string; date: string; time: string;
  pickup: string | null; driver: Driver | null; hosts: TripHost[];
};

/**
 * Tells customers who they will meet, once they have paid and every partner has
 * filled in their part, and again if a partner changes it. Never throws.
 */
export async function emailTripDetails() {
  try {
    const test = transportMode() !== "live";
    const trips = await transportRpc<Details[]>("trip_claim_details", { p_test: test });
    if (!trips.length) return;
    const origin = await linkOrigin();
    await Promise.all(trips.map(async (t) => {
      try {
        if (!(await mayEmail(t.email))) return;
        const d = t.driver;
        const sent = await sendTripDetailsEmail({
          fullName: t.name, email: t.email, reference: t.reference, test, link: `${origin}/my-trip/${t.token}`,
          trip: tripLabel(t.trip), when: `${travelDay(t.date)}, ${t.time}`,
          driver: d && { name: d.name, car: d.car ?? "", plate: d.plate, phone: d.phone ?? "", pickup: `${t.time}, ${t.pickup ?? ""}` },
          hosts: t.hosts.map((h) => ({ items: h.items, partner: h.partner, name: h.name ?? "", place: h.place ?? "", time: h.time ?? "", phone: h.phone ?? "" })),
        });
        if (!sent) throw new Error("Resend refused the email");
      } catch (error) {
        console.error("[emailTripDetails]", t.reference, error);
        await transportRpc("trip_unclaim_details", { p_token: t.token });
      }
    }));
  } catch (error) {
    console.error("[emailTripDetails]", error);
  }
}

/** After a payment: an instant trip is now confirmed, and partners may already have said who is coming. */
export async function emailPaidTrips() {
  await emailConfirmedTrips();
  await emailTripDetails();
}
