import "server-only";
import { cedis, travelDay } from "@/content/transport";
import { tripLabel } from "@/content/tripBuilder";
import { sendTripConfirmedEmail } from "@/lib/email/sendTripConfirmedEmail";
import { createAdminClient } from "@/lib/supabase/admin";
import { linkOrigin, transportMode, transportRpc } from "@/lib/transport/server";

/** In the team test, only an active team member's own address gets an email. */
export async function mayEmail(email: string) {
  if (transportMode() === "live") return true;
  const { data, error } = await createAdminClient().from("admin_team_members").select("email").eq("status", "active");
  if (error) return false;
  return (data ?? []).some((m) => String(m.email ?? "").trim().toLowerCase() === email.trim().toLowerCase());
}

type Confirmed = { token: string; reference: string; name: string; email: string; trip: string; date: string; time: string; people: number; total: number; due: number };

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
          due: t.due > 0 ? cedis(t.due) : null, full: t.due >= t.total,
        });
        if (!sent) throw new Error("Resend refused the email");
      } catch (error) {
        console.error("[emailConfirmedTrips]", t.reference, error);
        await transportRpc("trip_unclaim_confirmed", { p_token: t.token });
      }
    }));
  } catch (error) {
    console.error("[emailConfirmedTrips]", error);
  }
}
