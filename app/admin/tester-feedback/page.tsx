import PageHeader from "@/components/admin/PageHeader";
import TesterFeedbackBoard from "@/components/admin/TesterFeedbackBoard";
import { requireAdminArea } from "@/lib/auth/requireAdminArea";
import { getAppFeedback } from "@/lib/dashboard/getAppFeedback";

export const dynamic = "force-dynamic";

export default async function TesterFeedbackPage() {
  await requireAdminArea("team_tasks");
  const feedback = await getAppFeedback();
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Tester feedback"
        description="What pilot testers report from the Traveller and Driver apps. Turn anything that needs fixing into a task."
      />
      <TesterFeedbackBoard feedback={feedback} />
    </div>
  );
}
