import { Handshake } from "lucide-react";
import PageHeader from "@/components/admin/PageHeader";
import PartnersBoard from "@/components/admin/PartnersBoard";
import { requireAdminArea } from "@/lib/auth/requireAdminArea";
import { getPartners } from "@/lib/dashboard/getPartners";

export const dynamic = "force-dynamic";

export default async function PartnersPage() {
  const { role } = await requireAdminArea("departures");
  const partners = await getPartners();
  return (
    <div className="mx-auto max-w-[1300px]">
      <PageHeader
        icon={Handshake}
        title="Partners"
        description="Guides, transport, stays and attractions we work with, from first call to approved."
      />
      <PartnersBoard partners={partners} canDelete={role === "owner"} />
    </div>
  );
}
