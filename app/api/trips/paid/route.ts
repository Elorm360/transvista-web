import { createAdminClient } from "@/lib/supabase/admin";
import { emailTripDetails } from "@/lib/transport/notify";
import { transportMode } from "@/lib/transport/server";

/**
 * Called by our payment function once Paystack says a trip is paid, so the
 * customer gets their trip details even if they never come back to the site.
 *
 * It needs no password: it only acts on a payment we have already recorded,
 * each trip is emailed once, and nothing about the trip is sent back.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { payment?: unknown } | null;
  const payment = String(body?.payment ?? "");
  if (transportMode() !== "off" && /^TVPAY-[A-Z0-9-]{8,40}$/.test(payment)) {
    const { data, error } = await createAdminClient().from("online_payments").select("id")
      .eq("reference", payment).eq("request_kind", "plan").eq("status", "success").maybeSingle();
    if (error) console.error("[trips/paid]", error.message);
    if (data) await emailTripDetails();
  }
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}
