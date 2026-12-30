import PageHeader from "@/components/admin/PageHeader";
import TransportBoard from "@/components/admin/TransportBoard";
import { EmptyState } from "@/components/admin/ui";
import { hasAdminArea } from "@/lib/auth/access";
import { requireAdminArea } from "@/lib/auth/requireAdminArea";
import { linkOrigin, requestTime, transportMode, transportRpc, type TransportOverview } from "@/lib/transport/server";

export const dynamic = "force-dynamic";

export default async function TransportAdminPage() {
  await requireAdminArea("departures");
  const mode = transportMode();
  const seesMoney = await hasAdminArea("payments");
  const data = mode === "off" ? null : await transportRpc<TransportOverview>("transport_admin_overview");
  // People without payment access never receive rates, prices or partner pay.
  if (data && !seesMoney) {
    data.rates = [];
    for (const b of data.bookings) {
      b.price = 0;
      for (const j of b.jobs) { j.payout = 0; j.extras = 0; }
    }
  }

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Transport" description="Bookings, which partner has each job, and what TransVista earns." />
      {data ? (
        <TransportBoard bookings={data.bookings} rates={data.rates} holds={seesMoney ? data.holds : []} seesMoney={seesMoney} testMode={mode === "test"} siteUrl={await linkOrigin()} now={requestTime()} />
      ) : (
        <EmptyState title="Transport booking is switched off" description="It will appear here once it is turned on for the website." />
      )}
    </div>
  );
}
