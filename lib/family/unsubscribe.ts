import "server-only";
import { createClient } from "@/lib/supabase/server";

const tokenPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUnsubscribeToken(value: unknown): value is string {
  return typeof value === "string" && tokenPattern.test(value);
}

/** Unsubscribe the Family member who owns this token. True if one was found. */
export async function unsubscribeByToken(token: string): Promise<boolean> {
  if (!isUnsubscribeToken(token)) return false;
  const { data, error } = await (await createClient()).rpc("family_unsubscribe", { p_token: token });
  if (error) {
    console.error("[unsubscribeByToken]", error);
    throw new Error("We couldn't update your email preferences. Please try again.");
  }
  return data === true;
}
