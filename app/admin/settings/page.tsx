import { Settings } from "lucide-react";
import PageHeader from "@/components/admin/PageHeader";
import TeamMembersTable from "@/components/admin/TeamMembersTable";
import TeamOnboardingGuide from "@/components/admin/TeamOnboardingGuide";
import RolesManager from "@/components/admin/RolesManager";
import TestAccountsManager from "@/components/admin/TestAccountsManager";
import { getTestAccounts } from "@/lib/dashboard/getTestAccounts";
import { getTeamMembers } from "@/lib/dashboard/getTeamMembers";
import { getCustomRoles } from "@/lib/dashboard/getRoles";
import { requireAdminArea } from "@/lib/auth/requireAdminArea";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  await requireAdminArea("settings");

  const [members, roles, testAccounts] = await Promise.all([getTeamMembers(), getCustomRoles(), getTestAccounts()]);

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        icon={Settings}
        title="Settings"
        description="Your team, their roles and what each role can access."
      />

      <div className="mt-6 space-y-6">
        <TeamMembersTable members={members} roles={roles} />
        <RolesManager roles={roles} />
        <TestAccountsManager accounts={testAccounts} />
        <TeamOnboardingGuide roles={roles} />
      </div>
    </div>
  );
}
