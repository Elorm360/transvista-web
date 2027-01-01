"use server";

import { revalidatePath } from "next/cache";
import { cedis, travelDay } from "@/content/transport";
import { builderTrips, realRequest, serviceKinds, tripLabel } from "@/content/tripBuilder";
import { hasAdminArea, NO_ACCESS_MESSAGE } from "@/lib/auth/access";
import { toActionResult } from "@/lib/actions/result";
import { logAudit } from "@/lib/audit";
import { sendRequestEmails } from "@/lib/email/sendRequestEmails";
import { subscribeToNewsletter } from "@/lib/family/subscribe";
import { allowFormSubmission, RATE_LIMIT_MESSAGE } from "@/lib/security/rateLimit";
import { emailConfirmedTrips, emailTripDetails, mayEmail } from "@/lib/transport/notify";
import { planRoute, type RouteInput } from "@/lib/transport/route";
import { cleanDays } from "@/lib/transport/days";
import { assertTransportAccess, isUuid, linkOrigin, transportRpc } from "@/lib/transport/server";
import type { TripCatalog } from "@/lib/transport/trips";

const clean = (value: unknown, max: number) => String(value ?? "").trim().replace(/\s+/g, " ").slice(0, max);
const phonePattern = /^[+\d][\d\s()-]{6,24}$/;

type TripBasics = { trip: string; date: string; residents: number; visitors: number };

function tripBasics(input: TripBasics) {
  const trip = builderTrips.find((t) => t.value === input.trip);
  if (!trip) throw new Error("Choose where you want to go.");
  const date = String(input.date);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) throw new Error("Choose a travel date.");
  const [residents, visitors] = [Math.trunc(Number(input.residents)), Math.trunc(Number(input.visitors))];
  if (!(residents >= 0 && visitors >= 0 && residents + visitors >= 1 && residents + visitors <= 60)) {
    throw new Error("Enter between 1 and 60 people in total.");
  }
  return { trip: trip.value, date, residents, visitors };
}

export async function getTripCatalog(input: TripBasics) {
  return toActionResult(async () => {
    const mode = await assertTransportAccess();
    const { trip, date, residents, visitors } = tripBasics(input);
    if (date <= new Date().toISOString().slice(0, 10)) throw new Error("Choose a date after today.");
    return transportRpc<TripCatalog>("trip_catalog", { p_trip: trip, p_people: residents + visitors, p_date: date, p_test: mode !== "live" });
  });
}

export async function getTripRoute(token: string) {
  return toActionResult(async () => {
    await assertTransportAccess();
    if (!isUuid(String(token))) throw new Error("This trip can’t be found.");
    if (!(await allowFormSubmission("trip_route"))) throw new Error("You’ve opened the map many times. Please wait a few minutes and try again.");
    const input = await transportRpc<RouteInput | null>("trip_route", { p_token: token });
    if (!input) throw new Error("There is no route for this trip.");
    return planRoute(input);
  });
}

export type TripBookingInput = TripBasics & {
  children: number; vehicle: string; items: string[]; total: number; time: string; pickup: string; request: string;
  fullName: string; email: string; phone: string; agreed: boolean; newsletter?: boolean; website?: string;
};

export async function bookTrip(input: TripBookingInput) {
  return toActionResult(async () => {
    if (input.website) throw new Error("Something went wrong. Please try again.");
    const mode = await assertTransportAccess();
    const basics = tripBasics(input);
    const children = Math.trunc(Number(input.children) || 0);
    if (children < 0 || children > basics.residents + basics.visitors) throw new Error("The number of children can’t be more than the number of people.");
    const fullName = clean(input.fullName, 120);
    const email = clean(input.email, 254).toLowerCase();
    const phone = clean(input.phone, 30);
    const pickup = clean(input.pickup, 200);
    const vehicle = clean(input.vehicle, 20);
    const items = Array.isArray(input.items) ? input.items.map(String) : [];
    if (items.length > 60 || !items.every(isUuid)) throw new Error("Please check your choices again.");
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(input.time))) throw new Error("Choose a start time.");
    if (vehicle && pickup.length < 3) throw new Error("Tell us where to pick you up.");
    if (fullName.length < 2) throw new Error("Enter your full name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter a valid email address.");
    if (!phonePattern.test(phone)) throw new Error("Enter a phone or WhatsApp number we can reach.");
    if (!input.agreed) throw new Error("Please tick the box to agree before sending.");
    if (!(await allowFormSubmission("transport_booking", { email }))) throw new Error(RATE_LIMIT_MESSAGE);

    const result = await transportRpc<{ error?: string; reference: string; token: string; held: boolean }>("trip_book", {
      p: { ...basics, children, vehicle, items, total: Number(input.total), time: input.time, pickup, request: realRequest(clean(input.request, 1000)), fullName, email, phone },
      p_test: mode !== "live",
    });
    if (result.error === "empty") throw new Error("Choose at least one thing, or tell us what you’d like.");
    if (result.error === "price_changed") throw new Error("A price has just changed. Press “See choices and prices” again to get the new total.");
    if (result.error) throw new Error("One of your choices is no longer available. Press “See choices and prices” again.");

    // In the team test this only reaches a team member’s own address.
    if (await mayEmail(email)) {
      const test = mode !== "live";
      await sendRequestEmails({
        fullName, email, reference: result.reference, variant: result.held ? "held" : "interest", test,
        customerTitle: result.held ? "Pay to confirm your trip" : "We’re confirming your trip",
        customerIntro: result.held
          ? "We’re holding your places for 30 minutes. Use the link below to pay, and your trip is confirmed as soon as the payment goes through."
          : "We’re checking each part of your trip with our partners. You can follow it with the link below. There is nothing to pay yet.",
        adminTitle: result.held ? "New instant trip, waiting for payment" : "New custom trip",
        details: [
          { label: "Trip", value: tripLabel(basics.trip) },
          { label: "When", value: `${travelDay(basics.date)}, ${input.time}` },
          { label: "People", value: String(basics.residents + basics.visitors) },
          { label: "Total", value: cedis(Number(input.total)) },
          { label: result.held ? "Pay and follow your trip" : "Follow your trip", value: `${await linkOrigin()}/my-trip/${result.token}` },
        ],
      }).catch((error) => console.error("[bookTrip] Email failed:", error));
    }
    // Real bookings only. It never throws, so a failed sign-up can’t undo the booking.
    if (input.newsletter === true && mode === "live") await subscribeToNewsletter({ fullName, email }, "booking");
    await emailConfirmedTrips();
    return { token: result.token };
  });
}

export async function answerTripQuote(token: string, itemId: string, accept: boolean) {
  return toActionResult(async () => {
    await assertTransportAccess();
    if (!isUuid(token) || !isUuid(itemId)) throw new Error("This link is not valid.");
    if (!(await transportRpc<boolean>("trip_quote_respond", { p_token: token, p_item: itemId, p_accept: Boolean(accept) }))) {
      throw new Error("This has already been answered. Refresh the page to see the latest.");
    }
    await emailConfirmedTrips();
    revalidatePath(`/my-trip/${token}`);
    return true;
  });
}

const planActions = ["cancel", "complete", "ask_again", "ask_car_again", "car_failed", "job_failed", "remove", "remove_transport", "request_done"] as const;
export type PlanAction = (typeof planActions)[number];

export async function updateTripPlan(planId: string, action: PlanAction, targetId?: string) {
  return toActionResult(async () => {
    if (!(await hasAdminArea("departures"))) throw new Error(NO_ACCESS_MESSAGE);
    if (!isUuid(planId) || !planActions.includes(action) || (targetId && !isUuid(targetId))) throw new Error("This trip could not be found.");
    if (!(await transportRpc<boolean>("trip_admin_action", { p_plan: planId, p_action: action, p_id: targetId ?? null }))) {
      throw new Error("This trip has changed. Refresh the page and try again.");
    }
    await logAudit(`custom_trip.${action}`, `Custom trip: ${action.replaceAll("_", " ")}`, { type: "trip_plan", id: planId });
    await emailConfirmedTrips();
    await emailTripDetails();
    revalidatePath("/admin/custom-trips");
    return true;
  });
}

const amount = (value: unknown) => {
  const number = Number(value);
  if (String(value ?? "").trim() === "" || !(number >= 0 && number < 1e6)) throw new Error("Check the amounts.");
  return Math.round(number * 100) / 100;
};

export async function sendTripQuote(planId: string, quote: { name: string; cost: string; price: string; partner: string; phone: string }) {
  return toActionResult(async () => {
    if (!(await hasAdminArea("departures")) || !(await hasAdminArea("payments"))) throw new Error(NO_ACCESS_MESSAGE);
    const name = clean(quote.name, 120);
    const partner = clean(quote.partner, 120);
    if (!isUuid(planId) || name.length < 2) throw new Error("Say what the price is for.");
    if (partner.length === 1) throw new Error("Enter the partner’s full name.");
    const [cost, price] = [amount(quote.cost), amount(quote.price)];
    if (!(await transportRpc<boolean>("trip_admin_action", {
      p_plan: planId, p_action: "quote", p_id: null, p: { name, cost, price, partner, phone: clean(quote.phone, 30) },
    }))) throw new Error("This trip has changed. Refresh the page and try again.");
    await logAudit("custom_trip.quote", `Added a price for the customer to approve: ${name}`, { type: "trip_plan", id: planId }, { price });
    revalidatePath("/admin/custom-trips");
    return true;
  });
}

export type ServiceInput = {
  id: string; kind: string; name: string; description: string; partner: string; phone: string; trips: string[];
  unit: string; unitLabel: string; covers: string; hours: string; cost: string; price: string; costVisitor: string; priceVisitor: string;
  notice: string; active: boolean; location: string; heldPerDay: string; heldDays: number[];
};

export async function saveTripService(input: ServiceInput) {
  return toActionResult(async () => {
    if (!(await hasAdminArea("departures")) || !(await hasAdminArea("payments"))) throw new Error(NO_ACCESS_MESSAGE);
    const name = clean(input.name, 120);
    const partner = clean(input.partner, 120);
    const trips = builderTrips.map((t) => t.value as string).filter((t) => input.trips.includes(t));
    if ((input.id && !isUuid(input.id)) || !serviceKinds.some((k) => k.kind === input.kind)) throw new Error("Choose a type.");
    if (name.length < 2) throw new Error("Enter a name customers will understand.");
    if (partner.length === 1) throw new Error("Enter the partner’s full name.");
    if (!trips.length) throw new Error("Tick at least one trip.");
    if (input.unit !== "person" && input.unit !== "group") throw new Error("Choose how it is charged.");
    const perGroup = input.unit === "group";
    const covers = perGroup && input.covers.trim() ? Math.trunc(Number(input.covers)) : null;
    if (covers !== null && !(covers >= 1 && covers <= 60)) throw new Error("“One is enough for” must be between 1 and 60 people.");
    const hours = input.hours.trim() ? Number(input.hours) : null;
    if (hours !== null && !(hours > 0 && hours <= 24)) throw new Error("Hours must be between 0.5 and 24, or blank.");
    const notice = Math.trunc(Number(input.notice));
    if (!(notice >= 0 && notice <= 60)) throw new Error("Notice must be between 0 and 60 days.");
    const heldPerDay = input.heldPerDay.trim() ? Math.trunc(Number(input.heldPerDay)) : 0;
    if (!(heldPerDay >= 0 && heldPerDay <= 1000)) throw new Error("Places kept for us must be between 0 and 1,000.");
    if (heldPerDay && !partner) throw new Error("Enter the partner who keeps these places for us.");
    const heldDays = heldPerDay ? cleanDays(input.heldDays) : null;
    const place = input.location.trim() ? input.location.split(",").map((n) => (n.trim() ? Number(n) : NaN)) : null;
    if (place && !(place.length === 2 && place[0] >= 4 && place[0] <= 12 && place[1] >= -4 && place[1] <= 2)) {
      throw new Error("The map location should be two numbers in Ghana, like 5.5447, -0.2030.");
    }
    const [cost, price] = [amount(input.cost), amount(input.price)];
    const visitor = !perGroup && Boolean(input.costVisitor.trim() || input.priceVisitor.trim());
    const [costVisitor, priceVisitor] = visitor ? [amount(input.costVisitor), amount(input.priceVisitor)] : [null, null];
    if (price < cost || (priceVisitor ?? 0) < (costVisitor ?? 0)) throw new Error("The customer’s price is lower than what we pay.");

    if (!(await transportRpc<boolean>("trip_admin_service", {
      p: { id: input.id, kind: input.kind, name, description: clean(input.description, 300), partner, phone: clean(input.phone, 30), trips,
        unit: input.unit, unitLabel: perGroup ? clean(input.unitLabel, 30).toLowerCase() : "", covers, hours, cost, price, costVisitor, priceVisitor,
        notice, heldPerDay: heldPerDay || null, heldDays, active: Boolean(input.active), lat: place?.[0] ?? null, lng: place?.[1] ?? null },
    }))) throw new Error("This price could not be saved.");
    await logAudit("custom_trip.price", `Saved a trip builder price: ${name}`, { type: "trip_service", id: input.id || name }, { cost, price, heldPerDay, active: Boolean(input.active) });
    revalidatePath("/admin/custom-trips");
    return true;
  });
}
