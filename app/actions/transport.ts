"use server";

import { revalidatePath } from "next/cache";
import { carColours, carTooSmall, transportTrips, tripLabel, vehicleLabel, cedis, travelDay } from "@/content/transport";
import { seoConfig } from "@/constants/config/seo";
import { hasAdminArea, NO_ACCESS_MESSAGE } from "@/lib/auth/access";
import { toActionResult } from "@/lib/actions/result";
import { logAudit } from "@/lib/audit";
import { sendRequestEmails } from "@/lib/email/sendRequestEmails";
import { subscribeToNewsletter } from "@/lib/family/subscribe";
import { allowFormSubmission, RATE_LIMIT_MESSAGE } from "@/lib/security/rateLimit";
import { emailConfirmedTrips, emailTripDetails } from "@/lib/transport/notify";
import { cleanDays } from "@/lib/transport/days";
import { assertTransportAccess, isUuid, transportMode, transportRpc, type JobView, type TransportOption } from "@/lib/transport/server";

const clean = (value: unknown, max: number) => String(value ?? "").trim().replace(/\s+/g, " ").slice(0, max);

function tripDetails(input: { trip: string; date: string; passengers: number }) {
  const trip = transportTrips.find((t) => t.value === input.trip);
  if (!trip) throw new Error("Choose a trip.");
  const date = String(input.date);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) throw new Error("Choose a travel date.");
  const passengers = Math.trunc(Number(input.passengers));
  if (!(passengers >= 1 && passengers <= 60)) throw new Error("Enter between 1 and 60 people.");
  return { trip, date, passengers };
}

export async function getTransportOptions(input: { trip: string; date: string; passengers: number }) {
  return toActionResult(async () => {
    await assertTransportAccess();
    const { trip, date, passengers } = tripDetails(input);
    return transportRpc<TransportOption[]>("transport_options", {
      p_trip: trip.value, p_passengers: passengers, p_date: date, p_test: transportMode() !== "live",
    });
  });
}

export type TransportBookingInput = {
  trip: string; date: string; passengers: number; vehicle: string; price: number; time: string;
  pickup: string; dropoff: string; fullName: string; email: string; phone: string; notes: string;
  agreed: boolean; newsletter?: boolean; website?: string;
};

export async function bookTransport(input: TransportBookingInput) {
  return toActionResult(async () => {
    if (input.website) throw new Error("Something went wrong. Please try again.");
    await assertTransportAccess();
    const { trip, date, passengers } = tripDetails(input);
    const fullName = clean(input.fullName, 120);
    const email = clean(input.email, 254).toLowerCase();
    const phone = clean(input.phone, 30);
    const pickup = clean(input.pickup, 200);
    const dropoff = clean(input.dropoff, 200);
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(input.time))) throw new Error("Choose a pickup time.");
    if (pickup.length < 3) throw new Error("Tell us where to pick you up.");
    if (trip.needsDropoff && dropoff.length < 3) throw new Error("Tell us where you are going.");
    if (fullName.length < 2) throw new Error("Enter your full name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter a valid email address.");
    if (!/^[+\d][\d\s()-]{6,24}$/.test(phone)) throw new Error("Enter a phone or WhatsApp number we can reach.");
    if (!input.agreed) throw new Error("Please tick the box to agree before sending.");
    if (!(await allowFormSubmission("transport_booking", { email }))) throw new Error(RATE_LIMIT_MESSAGE);

    const live = transportMode() === "live";
    const result = await transportRpc<{ error?: string; reference: string; token: string }>("transport_book", {
      p: {
        trip: trip.value, date, passengers, vehicle: clean(input.vehicle, 20), price: Number(input.price), time: input.time,
        pickup, dropoff, fullName, email, phone, notes: clean(input.notes, 500),
      },
      p_test: !live,
    });
    if (result.error === "price_changed") throw new Error("The price has just changed. Please check the prices again.");
    if (result.error) throw new Error("That vehicle is no longer available. Please check the prices again.");

    if (live) {
      await sendRequestEmails({
        fullName, email, reference: result.reference, variant: "interest",
        customerTitle: "We’re finding your driver",
        customerIntro: "We’ve asked a transport partner to confirm your trip. We’ll contact you once they do.",
        adminTitle: "New transport booking",
        details: [
          { label: "Trip", value: tripLabel(trip.value) },
          { label: "Vehicle", value: vehicleLabel(input.vehicle) },
          { label: "When", value: `${travelDay(date)}, ${input.time}` },
          { label: "Price", value: cedis(Number(input.price)) },
          { label: "Follow your booking", value: `${seoConfig.url}/transport/${result.token}` },
        ],
      }).catch((error) => console.error("[bookTransport] Email failed:", error));
      // It never throws, so a failed sign-up can’t undo the booking.
      if (input.newsletter === true) await subscribeToNewsletter({ fullName, email }, "booking");
    }
    return { token: result.token };
  });
}

export async function respondToJob(token: string, accept: boolean, reason = "") {
  return toActionResult(async () => {
    if (!isUuid(token)) throw new Error("This link is not valid.");
    await assertTransportAccess();
    const args = { p_token: token, p_accept: Boolean(accept), p_reason: clean(reason, 200) || null };
    // The link is either a transport job or a trip builder job.
    let outcome = await transportRpc<string>("transport_job_respond", args);
    if (outcome === "closed") outcome = await transportRpc<string>("trip_job_respond", args);
    if (accept) await emailConfirmedTrips();
    revalidatePath(`/job/${token}`);
    return outcome;
  });
}

export async function saveJobDriver(token: string, driver: { name: string; phone: string; plate: string; colour: string; make: string; matches: boolean }) {
  return toActionResult(async () => {
    await assertTransportAccess();
    const name = clean(driver.name, 120);
    const phone = clean(driver.phone, 30);
    const plate = clean(driver.plate, 20).toUpperCase();
    const colour = carColours.find((c) => c === driver.colour);
    const make = clean(driver.make, 60);
    if (!isUuid(token)) throw new Error("This link is not valid.");
    if (name.length < 2 || plate.length < 4 || !colour || make.length < 3 || !/^[+\d][\d\s()-]{6,24}$/.test(phone)) {
      throw new Error("Enter the driver’s name and phone number, and the car’s make, colour and number plate.");
    }
    const job = await transportRpc<JobView | null>("transport_job_view", { p_token: token });
    if (!job) throw new Error("This job is no longer open.");
    const tooSmall = carTooSmall(make, job.vehicle);
    if (tooSmall) throw new Error(`The customer booked: ${vehicleLabel(job.vehicle)}. A ${make} is ${tooSmall}. Please send the right vehicle, or call TransVista.`);
    if (driver.matches !== true) throw new Error("Please tick the box to confirm this is the right vehicle.");
    const car = `${colour} ${make}`;
    if (!(await transportRpc<boolean>("transport_job_driver", { p_token: token, p_name: name, p_phone: phone, p_plate: plate, p_car: car }))) {
      throw new Error("This job is no longer open.");
    }
    await emailTripDetails();
    revalidatePath(`/job/${token}`);
    return true;
  });
}

/** A guide, kitchen, photographer, lodge or tour operator says who is coming. */
export async function saveJobContact(token: string, contact: { name: string; phone: string; place: string; time: string }) {
  return toActionResult(async () => {
    await assertTransportAccess();
    const name = clean(contact.name, 120);
    const phone = clean(contact.phone, 30);
    const place = clean(contact.place, 200);
    if (!isUuid(token)) throw new Error("This link is not valid.");
    if (name.length < 2 || !/^[+\d][\d\s()-]{6,24}$/.test(phone)) throw new Error("Enter the name and phone number of the person the customer will meet.");
    if (place.length < 3) throw new Error("Say where you will meet the customer.");
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(contact.time))) throw new Error("Choose a meeting time.");
    if (!(await transportRpc<boolean>("trip_job_contact", { p_token: token, p_name: name, p_phone: phone, p_place: place, p_time: contact.time }))) {
      throw new Error("This job is no longer open.");
    }
    await emailTripDetails();
    revalidatePath(`/job/${token}`);
    return true;
  });
}

export async function updateTransportBooking(id: string, action: "next" | "cancel" | "complete" | "ask_again", jobId?: string) {
  return toActionResult(async () => {
    if (!(await hasAdminArea("departures"))) throw new Error(NO_ACCESS_MESSAGE);
    if (!isUuid(id) || !["next", "cancel", "complete", "ask_again"].includes(action) || (action === "ask_again" && !isUuid(String(jobId)))) throw new Error("This booking could not be found.");
    const done = action === "ask_again"
      ? await transportRpc<boolean>("transport_ask_again", { p_booking: id, p_job: jobId })
      : await transportRpc<boolean>("transport_admin_booking", { p_id: id, p_action: action });
    if (!done) {
      throw new Error("This booking has changed. Refresh the page and try again.");
    }
    await logAudit(`transport.${action}`, `Transport booking: ${action.replace("_", " ")}`, { type: "transport_booking", id });
    revalidatePath("/admin/transport");
    return true;
  });
}

export async function saveTransportRate(id: string, rate: { cost: number; extras: number; margin: number; active: boolean }) {
  return toActionResult(async () => {
    if (!(await hasAdminArea("departures")) || !(await hasAdminArea("payments"))) throw new Error(NO_ACCESS_MESSAGE);
    const [cost, extras, margin] = [Number(rate.cost), Number(rate.extras), Number(rate.margin)];
    if (!isUuid(id) || !(cost > 0 && cost < 1e6) || !(extras >= 0 && extras < 1e6)) throw new Error("Check the costs.");
    if (!(margin >= 5 && margin <= 60)) throw new Error("Our share must be between 5% and 60%.");
    if (!(await transportRpc<boolean>("transport_admin_rate", { p_id: id, p_cost: cost, p_extras: extras, p_margin: margin, p_active: Boolean(rate.active) }))) {
      throw new Error("This rate could not be found.");
    }
    await logAudit("transport.rate", "Updated a partner transport rate", { type: "transport_rate", id }, { cost, extras, margin, active: Boolean(rate.active) });
    revalidatePath("/admin/transport");
    return true;
  });
}

/** How many of a partner's vehicles are kept for us each day. 0 takes it away. */
export async function saveTransportHold(input: { partner: string; vehicle: string; test: boolean; perDay: string; days: number[] }) {
  return toActionResult(async () => {
    if (!(await hasAdminArea("departures")) || !(await hasAdminArea("payments"))) throw new Error(NO_ACCESS_MESSAGE);
    const partner = clean(input.partner, 120);
    const vehicle = clean(input.vehicle, 20);
    const perDay = String(input.perDay).trim() ? Math.trunc(Number(input.perDay)) : 0;
    if (!(perDay >= 0 && perDay <= 100)) throw new Error("Enter a number between 0 and 100.");
    if (!(await transportRpc<boolean>("transport_admin_hold", {
      p_partner: partner, p_vehicle: vehicle, p_test: Boolean(input.test), p_per_day: perDay, p_days: perDay ? cleanDays(input.days) : null,
    }))) throw new Error("This partner has no price for that vehicle. Refresh the page and try again.");
    await logAudit("transport.hold", `Vehicles kept for us: ${partner}, ${vehicleLabel(vehicle)}`, { type: "transport_hold", id: `${partner}/${vehicle}` }, { perDay, test: Boolean(input.test) });
    revalidatePath("/admin/transport");
    return true;
  });
}
