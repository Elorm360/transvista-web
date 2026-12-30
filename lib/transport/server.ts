import { cache } from "react";
import type { User } from "@supabase/supabase-js";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { seoConfig } from "@/constants/config/seo";
import { resolveAdminAccess } from "@/lib/auth/access";
import { getAdminSession } from "@/lib/auth/requireAdminArea";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Pre-booked transport, server side only.
 *
 * TRANSPORT_MODE: "off" = pages return 404, "test" (or unset) = made-up
 * companies only, no emails, and only signed-in team members can open the
 * pages, "live" = real partner rates, open to everyone.
 */
export function transportMode(): "off" | "test" | "live" {
  const mode = process.env.TRANSPORT_MODE;
  return mode === "off" || mode === "live" ? mode : "test";
}

/** For pages: 404 when switched off, team sign-in required while testing. */
export async function requireTransportAccess() {
  const mode = transportMode();
  if (mode === "off") notFound();
  if (mode === "test") await getAdminSession();
  return mode;
}

/** The person signed in to the phone app, from the sign-in it sends with each request. */
export const appUser = cache(async (): Promise<User | null> => {
  const token = (await headers()).get("authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (!token) return null;
  const { data } = await createAdminClient().auth.getUser(token);
  return data.user?.email && data.user.email_confirmed_at ? data.user : null;
});

/** An active team member using the phone app. It only opens customer screens, never admin ones. */
async function isTeamAppUser() {
  const user = await appUser();
  if (!user) return false;
  const { data } = await createAdminClient().from("admin_team_members").select("id").eq("user_id", user.id).eq("status", "active").maybeSingle();
  return Boolean(data);
}

/** For actions: the same rule, as an error the person can read. */
export async function assertTransportAccess() {
  const mode = transportMode();
  if (mode === "off") throw new Error("Booking is not open yet.");
  if (mode === "test" && !(await isTeamAppUser()) && (await resolveAdminAccess()).status !== "ok") {
    throw new Error("Only signed-in team members can use this during the test. Please sign in again.");
  }
  return mode;
}

/** Where partner links point: the real site when live, this address in a test. */
export async function linkOrigin() {
  if (transportMode() === "live") return seoConfig.url;
  const h = await headers();
  const host = h.get("host") ?? "localhost:3000";
  return `${h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https")}://${host}`;
}

/** The time of this page load, for countdowns. */
export const requestTime = () => Date.now();

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: string) => uuid.test(value);

export async function transportRpc<T>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await createAdminClient().rpc(name, args);
  if (error) {
    console.error(`[transport] ${name}:`, error.code, error.message);
    throw new Error("Something went wrong. Please try again.");
  }
  return data as T;
}

/** The phone is null until the customer has paid; the car is null on older jobs. */
export type Driver = { name: string; phone: string | null; plate: string; car: string | null };
/** "instant": a partner keeps one free for us, so nobody has to be asked. */
export type TransportOption = { vehicle: string; seats: number; price: number; instant: boolean };

export type BookingView = {
  reference: string;
  status: "searching" | "accepted" | "no_partner" | "cancelled" | "completed";
  trip: string; vehicle: string; date: string; time: string; pickup: string; dropoff: string | null;
  passengers: number; price: number; isTest: boolean; driver: Driver | null;
};

export type JobView = {
  reference: string; partner: string;
  status: "offered" | "accepted" | "declined" | "expired" | "withdrawn";
  /** Uses a place the partner keeps for us, so they were never asked. */
  held: boolean;
  bookingStatus: BookingView["status"];
  trip: string; vehicle: string; date: string; time: string; pickup: string; dropoff: string | null;
  passengers: number; notes: string | null; payout: number; weCoverExtras: boolean; expiresAt: string;
  isTest: boolean; driver: Driver | null; customer: { name: string; phone: string } | null;
};

export type AdminJob = {
  id: string; token: string; position: number; partner_name: string; partner_phone: string | null;
  payout: number; extras: number; status: JobView["status"] | "waiting"; held: boolean; expires_at: string | null;
  decline_reason: string | null; driver_name: string | null; driver_phone: string | null; vehicle_plate: string | null; vehicle_details: string | null;
};
export type AdminBooking = {
  id: string; reference: string; trip: string; vehicle: string; travel_date: string; pickup_time: string;
  pickup: string; passengers: number; full_name: string; phone: string; price: number;
  status: BookingView["status"]; is_test: boolean; jobs: AdminJob[];
};
export type AdminRate = {
  id: string; partner_name: string; trip: string; vehicle: string; seats: number; partner_cost: number;
  extras_cost: number; margin_pct: number; note: string | null; active: boolean; is_test: boolean; price: number;
};
/** Vehicles a partner keeps for us each day. `days` is 0 (Sunday) to 6, or null for every day. */
export type AdminHold = { partner_name: string; vehicle: string; is_test: boolean; per_day: number; days: number[] | null };
export type TransportOverview = { bookings: AdminBooking[]; rates: AdminRate[]; holds: AdminHold[] };
