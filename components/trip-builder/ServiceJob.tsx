import { notFound } from "next/navigation";
import { PayShell } from "@/components/payments/PayShell";
import { JobContactForm, JobResponse } from "@/components/transport/JobResponse";
import { PhoneLink } from "@/components/transport/PhoneLink";
import { answerBy, cedis, travelDay } from "@/content/transport";
import { quantityLabel, tripLabel } from "@/content/tripBuilder";
import { transportRpc } from "@/lib/transport/server";
import type { ServiceJobView } from "@/lib/transport/trips";

/** What a guide, kitchen, photographer, lodge or tour operator sees. */
export async function ServiceJob({ token }: { token: string }) {
  const job = await transportRpc<ServiceJobView | null>("trip_job_view", { p_token: token });
  if (!job) notFound();

  const open = job.status === "offered" && job.planStatus === "open";
  const ours = job.status === "accepted" && job.planStatus === "open";
  const title = open ? `New job for ${job.partner}`
    : ours ? (job.held ? "You have a booking" : "You accepted this job")
    : job.planStatus === "completed" && job.status === "accepted" ? "This job is complete"
    : job.status === "declined" ? "You declined this job"
    : "This job is no longer available";
  const people = job.residents + job.visitors;

  return (
    <PayShell title={title}>
      {job.isTest && <p className="mb-4 text-sm font-semibold text-brand-orange-800">Test job. Nobody is travelling.</p>}
      {open || ours ? (
        <>
          {ours && job.held && <p className="mb-5 text-base leading-7 text-body">A customer has booked and paid for places you keep for TransVista. Please say who they will meet, below. If you can’t do it, call us straight away.</p>}
          <p className="text-sm text-slate-600">We pay you</p>
          <p className="mt-1 font-display text-4xl font-semibold text-ink">{cedis(job.payout)}</p>
          <dl className="mt-6 grid gap-4 rounded-2xl bg-ivory p-5 sm:grid-cols-2">
            {[["When", `${travelDay(job.date)}. The trip starts at ${job.time}.`], ["Trip", tripLabel(job.trip)],
              ["People", job.visitors ? `${people} (${job.residents} Ghanaian, ${job.visitors} non-Ghanaian)` : String(people)], ...(job.children ? [["Children", `${job.children} of the ${people}`]] : []), ["Reference", job.reference]].map(([label, value]) => (
              <div key={label}><dt className="text-sm text-slate-600">{label}</dt><dd className="mt-0.5 text-base font-semibold text-ink">{value}</dd></div>
            ))}
          </dl>
          <h2 className="mt-6 font-display text-xl font-semibold text-ink">What we need</h2>
          <ul className="mt-2 divide-y divide-slate-200">
            {job.items.map((i) => (
              <li key={i.name} className="flex justify-between gap-4 py-3 text-base text-ink"><span><strong>{i.name}</strong>{quantityLabel(i.quantity, i.unitLabel) && `, ${quantityLabel(i.quantity, i.unitLabel)}`}</span><span className="shrink-0">{cedis(i.pay)}</span></li>
            ))}
          </ul>
        </>
      ) : <p className="text-base leading-7 text-body">There is nothing more to do. We’ll send you the next job that suits you.</p>}
      {open && <JobResponse token={token} answerBy={answerBy(job.expiresAt)} />}
      {ours && job.customer && (
        <>
        <p className="mt-6 text-base leading-7 text-body">Your customer is <strong>{job.customer.name}</strong>, phone <PhoneLink phone={job.customer.phone} />. Please don’t take payment from them: TransVista pays you.</p>
        <JobContactForm token={token} contact={job.contact} startTime={job.time} pickup={job.customer.pickup} />
        </>
      )}
    </PayShell>
  );
}
