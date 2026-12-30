import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PayShell } from "@/components/payments/PayShell";
import { JobDriver, JobResponse } from "@/components/transport/JobResponse";
import { TripFacts } from "@/components/transport/TripFacts";
import { ServiceJob } from "@/components/trip-builder/ServiceJob";
import { answerBy, cedis } from "@/content/transport";
import { isUuid, requireTransportAccess, transportRpc, type JobView } from "@/lib/transport/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Partner job", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function JobPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  await requireTransportAccess();
  if (!isUuid(token)) notFound();
  const job = await transportRpc<JobView | null>("transport_job_view", { p_token: token });
  if (!job) return <ServiceJob token={token} />;

  const open = job.status === "offered";
  const ours = job.status === "accepted" && job.bookingStatus === "accepted";
  const title = open ? `New job for ${job.partner}`
    : ours ? (job.held ? "You have a booking" : "You accepted this job")
    : job.bookingStatus === "completed" && job.status === "accepted" ? "This job is complete"
    : job.status === "declined" ? "You declined this job"
    : "This job is no longer available";

  return (
    <PayShell title={title}>
      {job.isTest && <p className="mb-4 text-sm font-semibold text-brand-orange-800">Test job. Nobody is travelling.</p>}
      {(open || ours) && (
        <>
          {ours && job.held && <p className="mb-5 text-base leading-7 text-body">A customer has booked and paid for one of the vehicles you keep for TransVista. Please add the driver below. If you can’t do it, call us straight away.</p>}
          <p className="text-sm text-slate-600">We pay you</p>
          <p className="mt-1 font-display text-4xl font-semibold text-ink">{cedis(job.payout)}</p>
          {job.weCoverExtras && <p className="mt-2 text-base text-body">TransVista also covers fuel and tolls, as agreed.</p>}
          <div className="mt-6"><TripFacts trip={job} extra={[["Reference", job.reference], ...(job.notes ? [["Note", job.notes] as [string, string]] : [])]} /></div>
        </>
      )}
      {open && <JobResponse token={token} answerBy={answerBy(job.expiresAt)} />}
      {ours && job.customer && (
        <>
          <p className="mt-6 text-base leading-7 text-body">Your customer is <strong>{job.customer.name}</strong>, phone <a className="font-semibold text-indigo underline" href={`tel:${job.customer.phone.replace(/[^+\d]/g, "")}`}>{job.customer.phone}</a>. Please don’t take payment from them: TransVista pays you.</p>
          <JobDriver token={token} driver={job.driver} vehicle={job.vehicle} passengers={job.passengers} />
        </>
      )}
      {!open && !ours && <p className="text-base leading-7 text-body">There is nothing more to do. We’ll send you the next job that suits you.</p>}
    </PayShell>
  );
}
