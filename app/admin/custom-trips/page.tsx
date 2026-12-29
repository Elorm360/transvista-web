import Link from "next/link";
import CustomTripsBoard from "@/components/admin/CustomTripsBoard";
import PageHeader from "@/components/admin/PageHeader";
import { buttonClass, EmptyState } from "@/components/admin/ui";
import { hasAdminArea } from "@/lib/auth/access";
import { requireAdminArea } from "@/lib/auth/requireAdminArea";
import { linkOrigin, requestTime, transportMode, transportRpc } from "@/lib/transport/server";
import type { TripOverview } from "@/lib/transport/trips";

export const dynamic = "force-dynamic";

export default async function CustomTripsPage() {
  await requireAdminArea("departures");
  const mode = transportMode();
  const seesMoney = await hasAdminArea("payments");
  const data = mode === "off" ? null : await transportRpc<TripOverview>("trip_admin_overview");
  for (const plan of data?.plans ?? []) plan.payment = !(Number(plan.amount_paid) > 0) ? "none" : plan.amount_paid >= plan.total ? "paid" : "deposit";
  // People without payment access never receive prices, costs or partner pay.
  if (data && !seesMoney) {
    data.services = [];
    for (const plan of data.plans) {
      plan.total = 0;
      plan.amount_paid = 0;
      plan.due = 0;
      for (const item of plan.items) { item.cost = 0; item.price = 0; }
      if (plan.transport) {
        plan.transport.price = 0;
        for (const job of plan.transport.jobs) { job.payout = 0; job.extras = 0; }
      }
    }
  }

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Custom trips" description="Trips customers build themselves, and the choices they can pick from."
        actions={data ? <Link href="/build-trip" target="_blank" className={buttonClass("primary")}>Open the trip builder</Link> : undefined} />
      {data ? <CustomTripsBoard plans={data.plans} services={data.services} seesMoney={seesMoney} testMode={mode === "test"} siteUrl={await linkOrigin()} now={requestTime()} />
        : <EmptyState title="The trip builder is switched off" description="It will appear here once it is turned on for the website." />}
    </div>
  );
}
