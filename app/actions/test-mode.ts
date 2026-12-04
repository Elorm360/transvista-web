"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { hasAdminArea, NO_ACCESS_MESSAGE, resolveAdminAccess } from "@/lib/auth/access";
import { toActionResult } from "@/lib/actions/result";
import { logAudit } from "@/lib/audit";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function ownerOnly() {
  if (!(await hasAdminArea("settings"))) throw new Error(NO_ACCESS_MESSAGE);
  const access = await resolveAdminAccess();
  if (access.status !== "ok") throw new Error(NO_ACCESS_MESSAGE);
  return access.access;
}

function refreshAll() {
  // Labels and exclusions appear across the dashboard.
  revalidatePath("/admin", "layout");
}

async function addTestAccountUnsafe(email: string, note: string) {
  const me = await ownerOnly();
  const clean = email.trim().toLowerCase();
  if (!EMAIL.test(clean) || clean.length > 254) throw new Error("Enter a valid email address.");
  const { error } = await (await createClient())
    .from("test_accounts")
    .insert({ email: clean, note: note.trim().slice(0, 200) || null, added_by: me.memberId });
  if (error) {
    if (error.code === "23505") throw new Error("That email is already a test account.");
    console.error("[addTestAccount]", error);
    throw new Error("The test account could not be added.");
  }
  refreshAll();
  await logAudit("team.test_account_added", `Marked ${clean} as a pilot test account`, { type: "test_account", id: clean });
  return { email: clean };
}

async function removeTestAccountUnsafe(email: string) {
  await ownerOnly();
  const clean = email.trim().toLowerCase();
  const { data, error } = await (await createClient())
    .from("test_accounts").delete().eq("email", clean).select("email").maybeSingle();
  if (error || !data) throw new Error("That test account could not be removed.");
  refreshAll();
  await logAudit("team.test_account_removed", `Removed ${clean} from pilot test accounts`, { type: "test_account", id: clean });
  return { email: clean };
}

async function clearTestDataUnsafe(confirmation: string) {
  await ownerOnly();
  if (confirmation.trim().toUpperCase() !== "CLEAR") throw new Error('Type CLEAR to confirm.');
  const { data, error } = await (await createClient()).rpc("admin_clear_test_data");
  if (error) {
    console.error("[clearTestData]", error);
    throw new Error(error.message || "Test data could not be cleared.");
  }
  const row = (data as Array<Record<string, number>>)[0] ?? {};
  const result = {
    bookings: Number(row.bookings_removed ?? 0),
    kept: Number(row.bookings_kept_with_payments ?? 0),
    tripRequests: Number(row.trip_requests_removed ?? 0),
    drivers: Number(row.drivers_removed ?? 0),
  };
  refreshAll();
  await logAudit(
    "team.test_data_cleared",
    `Cleared pilot test data: ${result.bookings} bookings, ${result.tripRequests} trip requests, ${result.drivers} driver records`,
    { type: "test_data" },
    { keptWithPayments: result.kept },
  );
  return result;
}

export async function addTestAccount(email: string, note: string) {
  return toActionResult(() => addTestAccountUnsafe(email, note));
}
export async function removeTestAccount(email: string) {
  return toActionResult(() => removeTestAccountUnsafe(email));
}
export async function clearTestData(confirmation: string) {
  return toActionResult(() => clearTestDataUnsafe(confirmation));
}
