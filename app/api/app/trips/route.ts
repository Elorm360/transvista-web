import { answerTripQuote, bookTrip, getTripCatalog, getTripRoute, type TripBookingInput } from "@/app/actions/tripBuilder";
import { builderTrips, dayRoom, tripLabel, tripStarts } from "@/content/tripBuilder";
import { vehicleLabel } from "@/content/transport";
import { toActionResult } from "@/lib/actions/result";
import { createAdminClient } from "@/lib/supabase/admin";
import { appUser, assertTransportAccess, isUuid, transportRpc } from "@/lib/transport/server";
import type { TripView } from "@/lib/transport/trips";

/**
 * The trip builder for the traveller app. Same prices, rules and checks as the
 * website: every action below is the one the website itself uses.
 *
 * POST { action, ... } with the app's sign-in as a Bearer token.
 * Always answers { ok: true, data } or { ok: false, error }.
 */
type Body = { action?: string; token?: string; itemId?: string; accept?: boolean } & Partial<TripBookingInput>;

const SIGN_IN = "Please sign in to see your trips.";

/** Only the person who booked a trip can open it in the app. */
async function ownTrip(token: unknown) {
  const user = await appUser();
  if (!user) throw new Error(SIGN_IN);
  if (!isUuid(String(token))) throw new Error("This trip can’t be found.");
  const { data } = await createAdminClient().from("trip_plans").select("token, email").eq("token", String(token)).maybeSingle();
  if (!data || data.email.toLowerCase() !== user.email!.toLowerCase()) throw new Error("This trip can’t be found.");
  return data.token as string;
}

const withLabels = (token: string, trip: TripView) => ({
  ...trip, token, tripName: tripLabel(trip.trip), vehicleName: trip.transport ? vehicleLabel(trip.transport.vehicle) : null,
});

async function myTrips() {
  const mode = await assertTransportAccess();
  const user = await appUser();
  if (!user) throw new Error(SIGN_IN);
  const { data, error } = await createAdminClient().from("trip_plans").select("token")
    .eq("email", user.email!.toLowerCase()).eq("is_test", mode !== "live").order("travel_date", { ascending: false }).limit(20);
  if (error) {
    console.error("[app trips]", error.message);
    throw new Error("Something went wrong. Please try again.");
  }
  const trips = await Promise.all(data.map(async ({ token }) => {
    const trip = await transportRpc<TripView | null>("trip_view", { p_token: token });
    return trip && withLabels(token, trip);
  }));
  return trips.filter(Boolean);
}

/** Runs a website action and passes its answer straight on. */
async function run(body: Body) {
  switch (body.action) {
    case "start":
      // Before opening day only the team gets in; everyone else is offered the request form.
      return toActionResult(async () => ({
        ...(await assertTransportAccess().then((mode) => ({ open: true, test: mode !== "live" }), () => ({ open: false, test: false }))),
        trips: builderTrips.map((t) => ({ id: t.value, name: t.label, room: dayRoom(t.value) })),
        starts: tripStarts,
      }));
    case "catalog": {
      const result = await getTripCatalog({ trip: body.trip!, date: body.date!, residents: body.residents!, visitors: body.visitors! });
      if (!result.ok) return result;
      return { ...result, data: { ...result.data, transport: result.data.transport.map((t) => ({ ...t, name: vehicleLabel(t.vehicle) })) } };
    }
    case "book": {
      const user = await appUser();
      if (!user) return toActionResult(async () => { throw new Error("Please sign in to book."); });
      // Always the signed-in address, so the trip shows up in their app.
      const result = await bookTrip({ ...(body as TripBookingInput), email: user.email! });
      return !result.ok && result.error.includes("See choices and prices")
        ? { ok: false, changed: true, error: "A price or choice has just changed. Please check your trip again." }
        : result;
    }
    case "mine":
      return toActionResult(myTrips);
    case "view":
      return toActionResult(async () => {
        await assertTransportAccess();
        const token = await ownTrip(body.token);
        const trip = await transportRpc<TripView | null>("trip_view", { p_token: token });
        if (!trip) throw new Error("This trip can’t be found.");
        return withLabels(token, trip);
      });
    case "route":
    case "answer": {
      const owned = await toActionResult(() => ownTrip(body.token));
      if (!owned.ok) return owned;
      return body.action === "route" ? getTripRoute(owned.data) : answerTripQuote(owned.data, String(body.itemId), body.accept === true);
    }
    default:
      return toActionResult(async () => { throw new Error("Please update the app and try again."); });
  }
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Body | null;
  const result = await run(body && typeof body === "object" ? body : {});
  return Response.json(result, { headers: { "Cache-Control": "no-store" } });
}
