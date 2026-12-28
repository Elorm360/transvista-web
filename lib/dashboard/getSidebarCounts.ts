import { createClient } from "@/lib/supabase/server";
import type { AdminArea } from "@/lib/auth/permissions";

/**
 * Small "waiting for you" numbers beside sidebar links. Only real, open work is
 * counted, and only for areas the person can open. A failed count shows nothing.
 */
export async function getSidebarCounts(areas: AdminArea[], memberId: string | null, isOwner = false): Promise<Record<string, number>> {
  const supabase = await createClient();
  const jobs: Array<Promise<[string, number]>> = [];
  const count = (href: string, query: PromiseLike<{ count: number | null; error: unknown }>) =>
    jobs.push(Promise.resolve(query).then(({ count: n, error }) => [href, error ? 0 : n ?? 0] as [string, number], () => [href, 0] as [string, number]));

  if (areas.includes("departures")) {
    // New partner sign-ups nobody has called yet.
    count("/admin/partners", supabase.from("partner_applications").select("id", { count: "exact", head: true }).eq("status", "new"));
  }
  if (areas.includes("community")) {
    // Family members the team hasn't contacted yet (and who still want emails).
    count("/admin/community", supabase.from("leads").select("id", { count: "exact", head: true }).eq("status", "new").is("unsubscribed_at", null));
  }
  if (areas.includes("tasks") && memberId) {
    count("/admin/tasks", supabase.from("admin_tasks").select("id", { count: "exact", head: true }).eq("assigned_to", memberId).neq("status", "done"));
  }
  if (isOwner) {
    // Files signed and witnessed, waiting for the owner. One document per person is enough to count.
    count("/admin/my-file", supabase.from("staff_documents").select("id", { count: "exact", head: true }).eq("position", 1).not("witnessed_at", "is", null).is("company_signed_at", null));
  } else if (memberId) {
    count("/admin/my-file", supabase.from("staff_documents").select("id", { count: "exact", head: true }).eq("member_id", memberId).eq("kind", "agreement").is("signed_at", null));
  }
  if (areas.includes("approvals") && memberId) {
    count("/admin/approvals", supabase.from("approval_requests").select("id", { count: "exact", head: true }).eq("status", "pending").neq("requested_by", memberId));
  }

  return Object.fromEntries(await Promise.all(jobs));
}
