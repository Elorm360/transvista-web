"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { hasAdminArea, NO_ACCESS_MESSAGE, resolveAdminAccess } from "@/lib/auth/access";
import { toActionResult } from "@/lib/actions/result";
import { logAudit } from "@/lib/audit";

async function reviewDriverApplicationUnsafe(applicationId: string, decision: "approved" | "rejected", note: string) {
  if (!(await hasAdminArea("departures"))) throw new Error(NO_ACCESS_MESSAGE);
  const access = await resolveAdminAccess();
  if (access.status !== "ok") throw new Error(NO_ACCESS_MESSAGE);
  if (!/^[0-9a-f-]{36}$/i.test(applicationId)) throw new Error("This application could not be found. Refresh the page.");
  if (decision !== "approved" && decision !== "rejected") throw new Error("Choose approve or reject.");
  const reviewNote = note.trim().slice(0, 500);
  if (decision === "rejected" && reviewNote.length < 3) throw new Error("Add a short reason; the driver will see it.");

  // Row-level security allows this only for the active operations team
  // (owner, admin, support) and only while the application is pending.
  const { data, error } = await (await createClient())
    .from("driver_applications")
    .update({
      status: decision,
      review_note: reviewNote || null,
      reviewed_by: access.access.memberId,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", applicationId)
    .eq("status", "pending")
    .select("id, full_name, vehicle_plate")
    .maybeSingle();
  if (error || !data) {
    console.error("[reviewDriverApplication]", error);
    throw new Error("This application could not be updated. It may already have been reviewed.");
  }
  revalidatePath("/admin/drivers");
  await logAudit(
    decision === "approved" ? "driver.approved" : "driver.rejected",
    `${decision === "approved" ? "Approved" : "Rejected"} driver ${data.full_name} (${data.vehicle_plate})`,
    { type: "driver_application", id: applicationId },
    { note: reviewNote || "none" },
  );
  return { id: applicationId };
}

export async function reviewDriverApplication(applicationId: string, decision: "approved" | "rejected", note: string) {
  return toActionResult(() => reviewDriverApplicationUnsafe(applicationId, decision, note));
}
