import "server-only";

import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

/**
 * Pilot test mode: email addresses whose activity is test activity. Read
 * once per request; every admin page uses it to label TEST items and keep
 * them out of reports, money totals and notifications.
 */
export const getTestEmails = cache(async (): Promise<Set<string>> => {
  const { data, error } = await (await createClient()).from("test_accounts").select("email");
  if (error) {
    console.error("[getTestEmails]", error);
    return new Set();
  }
  return new Set((data ?? []).map((row: { email: string }) => row.email.toLowerCase()));
});

export function isTestEmail(email: string | null | undefined, testEmails: Set<string>): boolean {
  return Boolean(email && testEmails.has(email.trim().toLowerCase()));
}

export type TestAccount = {
  email: string;
  note: string | null;
  createdAt: string;
  bookings: number;
  bookingsWithPayments: number;
  tripRequests: number;
  driverApplications: number;
};

/** Test accounts with how much activity each has (Settings, Super Admin). */
export async function getTestAccounts(): Promise<TestAccount[]> {
  const supabase = await createClient();
  const { data: accounts, error } = await supabase
    .from("test_accounts")
    .select("email, note, created_at")
    .order("created_at", { ascending: false });
  if (error) {
    console.error("[getTestAccounts]", error);
    throw new Error("Test accounts could not be loaded.");
  }
  const emails = (accounts ?? []).map((a) => a.email);
  if (!emails.length) return [];

  const [bookings, requests, drivers] = await Promise.all([
    supabase.from("package_reservations").select("id, email").in("email", emails),
    supabase.from("trip_requests").select("id, email").in("email", emails),
    supabase.rpc("admin_list_drivers"),
  ]);
  const bookingIds = (bookings.data ?? []).map((b) => b.id);
  const payments = bookingIds.length
    ? await supabase.from("package_payment_transactions").select("reservation_id").in("reservation_id", bookingIds)
    : { data: [] as Array<{ reservation_id: number }> };
  const paidIds = new Set((payments.data ?? []).map((p) => p.reservation_id));

  const count = <T extends { email?: string | null }>(rows: T[] | null | undefined, email: string, extra?: (row: T) => boolean) =>
    (rows ?? []).filter((row) => (row.email ?? "").toLowerCase() === email && (!extra || extra(row))).length;

  return (accounts ?? []).map((a) => ({
    email: a.email,
    note: a.note,
    createdAt: a.created_at,
    bookings: count(bookings.data, a.email),
    bookingsWithPayments: count(bookings.data, a.email, (row: { id: number }) => paidIds.has(row.id)),
    tripRequests: count(requests.data, a.email),
    driverApplications: count((drivers.data ?? []) as Array<{ email?: string | null }>, a.email),
  }));
}
