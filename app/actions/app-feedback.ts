"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { hasAdminArea, NO_ACCESS_MESSAGE } from "@/lib/auth/access";
import { toActionResult } from "@/lib/actions/result";

async function setFeedbackStatusUnsafe(id: number, status: "new" | "done") {
  if (!(await hasAdminArea("team_tasks"))) throw new Error(NO_ACCESS_MESSAGE);
  if (!Number.isInteger(id) || id < 1) throw new Error("This feedback could not be found.");
  if (status !== "new" && status !== "done") throw new Error("Choose a valid status.");
  const { data, error } = await (await createClient())
    .from("app_feedback").update({ status }).eq("id", id).select("id").maybeSingle();
  if (error || !data) throw new Error("The feedback could not be updated.");
  revalidatePath("/admin/tester-feedback");
  return { id, status };
}

export async function setFeedbackStatus(id: number, status: "new" | "done") {
  return toActionResult(() => setFeedbackStatusUnsafe(id, status));
}
