import { CalendarPlus } from "lucide-react";
import PageHeader from "@/components/admin/PageHeader";
import EventManagementCentre, { type EventStats } from "@/components/admin/EventManagementCentre";
import { requireAdminArea } from "@/lib/auth/requireAdminArea";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadTravelRequests } from "@/lib/dashboard/getTravelRequests";
import { EVENT_IMAGES } from "@/lib/admin/eventImages";

export const dynamic = "force-dynamic";

export default async function AdminEventsPage() {
  const { access } = await requireAdminArea("events");
  const supabase = await createClient();
  const [eventsResult, requestsResult, feedbackResult] = await Promise.all([
    supabase.from("travel_events").select("*").order("start_date", { ascending: false }),
    access.areas.includes("requests") ? loadTravelRequests().catch(() => null) : Promise.resolve(null),
    // Reviews are server-only; just the count and average are sent, and only to roles that can open Feedback.
    access.areas.includes("feedback") ? loadReviewTotals() : Promise.resolve(null),
  ]);
  const { data, error } = eventsResult;
  if (error) console.error("[AdminEventsPage]", error);
  const events = (data ?? []) as { slug: string; start_date: string; status: string }[];

  // Real numbers only: travellers on bookings for the event's date (test bookings left out), and reviews.
  const bookings = (requestsResult?.requests ?? []).filter((r) => !r.isTest && !r.archivedAt && r.status !== "cancelled");
  const reviews = feedbackResult ?? [];
  const stats: Record<string, EventStats> = {};
  for (const event of events) {
    const onDate = bookings.filter((r) => r.tripDate?.slice(0, 10) === event.start_date);
    const counted = event.status === "completed" ? onDate.filter((r) => r.status === "completed") : onDate;
    const ratings = reviews.filter((r) => r.event_slug === event.slug).map((r) => Number(r.overall_rating)).filter(Number.isFinite);
    stats[event.slug] = {
      travellers: requestsResult ? counted.reduce((sum, r) => sum + (r.travellers || 0), 0) : null,
      reviews: feedbackResult ? ratings.length : null,
      rating: ratings.length ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10 : null,
    };
  }

  return (
    <div className="mx-auto max-w-[1300px]">
      <PageHeader
        icon={CalendarPlus}
        title="Events"
        description="The group trips shown on the website: plan them as drafts, publish when they're confirmed."
      />
      {error && <p role="status" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">Events couldn&apos;t be loaded. Refresh the page, or tell the administrator if it keeps happening.</p>}
      <EventManagementCentre
        events={(data ?? []) as never[]}
        stats={stats}
        images={EVENT_IMAGES}
        readOnly={process.env.VERCEL_ENV === "preview"}
      />
    </div>
  );
}

/** Never lets a reviews problem break the Events page; the card just leaves the rating out. */
async function loadReviewTotals() {
  try {
    const { data, error } = await createAdminClient().from("event_feedback").select("event_slug, overall_rating").limit(5000);
    if (error) throw error;
    return data ?? [];
  } catch (error) {
    console.error("[AdminEventsPage] reviews unavailable:", error);
    return null;
  }
}
