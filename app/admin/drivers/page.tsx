import PageHeader from "@/components/admin/PageHeader";
import DriversBoard from "@/components/admin/DriversBoard";
import { requireAdminArea } from "@/lib/auth/requireAdminArea";
import { getDrivers } from "@/lib/dashboard/getDrivers";

export const dynamic = "force-dynamic";

export default async function DriversPage() {
  await requireAdminArea("departures");
  const drivers = await getDrivers();
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Drivers"
        description="Review driver applications and see who is online in the TransVista Driver app."
      />
      {/* eslint-disable-next-line react-hooks/purity -- one timestamp per request so "seen x min ago" matches the data */}
      <DriversBoard drivers={drivers} now={Date.now()} />
    </div>
  );
}
