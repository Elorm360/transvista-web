import "server-only";

import { createClient } from "@/lib/supabase/server";

export type AppFeedback = {
  id: number;
  email: string | null;
  app: "traveller" | "driver";
  appVersion: string | null;
  device: string | null;
  screen: string | null;
  message: string;
  status: "new" | "done";
  createdAt: string;
};

/** "Send feedback" messages from the apps (operations team; the database checks). */
export async function getAppFeedback(): Promise<AppFeedback[]> {
  const { data, error } = await (await createClient())
    .from("app_feedback")
    .select("id, email, app, app_version, device, screen, message, status, created_at")
    .order("created_at", { ascending: false })
    .limit(300);
  if (error) {
    console.error("[getAppFeedback]", error);
    throw new Error("Feedback could not be loaded. Refresh the page to try again.");
  }
  return (data ?? []).map((r) => ({
    id: r.id,
    email: r.email,
    app: r.app,
    appVersion: r.app_version,
    device: r.device,
    screen: r.screen,
    message: r.message,
    status: r.status,
    createdAt: r.created_at,
  }));
}
