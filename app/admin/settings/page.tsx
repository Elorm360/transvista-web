import { Settings } from "lucide-react";
import PageHeader from "@/components/admin/PageHeader";
import TeamMembersTable from "@/components/admin/TeamMembersTable";
import TeamOnboardingGuide from "@/components/admin/TeamOnboardingGuide";
import RolesManager from "@/components/admin/RolesManager";
import TestAccountsManager from "@/components/admin/TestAccountsManager";
import SettingsTabs, { type SettingsTab } from "@/components/admin/SettingsTabs";
import { getTestAccounts } from "@/lib/dashboard/getTestAccounts";
import { getTeamMembers } from "@/lib/dashboard/getTeamMembers";
import { getCustomRoles } from "@/lib/dashboard/getRoles";
import { requireAdminArea } from "@/lib/auth/requireAdminArea";

export const dynamic = "force-dynamic";

const TABS: SettingsTab[] = ["team", "roles", "testers", "guide"];

export default async function AdminSettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string | string[] }> }) {
  await requireAdminArea("settings");

  const [members, roles, testAccounts, params] = await Promise.all([getTeamMembers(), getCustomRoles(), getTestAccounts(), searchParams]);
  const requested = Array.isArray(params.tab) ? params.tab[0] : params.tab;
  const initial = TABS.includes(requested as SettingsTab) ? (requested as SettingsTab) : "team";

  const active = members.filter((m) => m.status === "active");
  const notSignedIn = active.filter((m) => !m.firstSignedInAt).length;
  const paused = members.filter((m) => m.status === "inactive").length;
  const unusedRoles = roles.filter((r) => r.memberCount === 0).length;
  const testRecords = testAccounts.reduce((sum, a) => sum + a.bookings + a.tripRequests + a.driverApplications, 0);

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader icon={Settings} title="Settings" description="Your team, their roles and what each role can access." />

      <div className="mt-6">
        <SettingsTabs
          initial={initial}
          summary={[
            { label: "Team members", value: String(active.length), sub: paused ? `With access · ${paused} paused` : "With access to the dashboard", tab: "team" },
            { label: "Not signed in yet", value: String(notSignedIn), sub: notSignedIn ? "Invited, waiting for them to accept" : "Everyone has signed in", warn: notSignedIn > 0, tab: "team" },
            { label: "Roles", value: String(roles.length), sub: unusedRoles ? `${unusedRoles} not given to anyone yet` : "All in use", tab: "roles" },
            { label: "Test accounts", value: String(testAccounts.length), sub: `${testRecords} test record${testRecords === 1 ? "" : "s"} kept out of reports`, tab: "testers" },
          ]}
          panels={{
            team: <TeamMembersTable members={members} roles={roles} />,
            roles: <RolesManager roles={roles} />,
            testers: <TestAccountsManager accounts={testAccounts} />,
            guide: <TeamOnboardingGuide roles={roles} />,
          }}
        />
      </div>
    </div>
  );
}
