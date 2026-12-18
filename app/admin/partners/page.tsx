import { Handshake } from "lucide-react";
import PageHeader from "@/components/admin/PageHeader";
import PartnersBoard from "@/components/admin/PartnersBoard";
import { requireAdminArea } from "@/lib/auth/requireAdminArea";
import { getPartners } from "@/lib/dashboard/getPartners";

export const dynamic = "force-dynamic";

export default async function PartnersPage() {
  await requireAdminArea("departures");
  const partners = await getPartners();
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        icon={Handshake}
        title="Partners"
        description="Guides, transport, stays, attractions and operators: applications from /partners and partners the team adds."
      />
      <PartnersBoard partners={partners} />
    </div>
  );
}
