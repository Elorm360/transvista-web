"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Banknote, CheckCircle2, Clock } from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import { saveTripService, sendTripQuote, updateTripPlan, type PlanAction, type ServiceInput } from "@/app/actions/tripBuilder";
import { buttonClass, Card, StatCard, TestBadge, type Tone } from "@/components/admin/ui";
import { DayPicker } from "@/components/admin/DayPicker";
import { TripRoute } from "@/components/trip-builder/TripRoute";
import { AutoRefresh } from "@/components/transport/AutoRefresh";
import { answerLabel, cedis, minutesLeft, SOON_MINUTES, travelDay, vehicleLabel } from "@/content/transport";
import { builderTrips, dayLoad, heldLabel, hoursLabel, kindTitle, quantityLabel, serviceKinds, tripLabel } from "@/content/tripBuilder";
import { unwrapActionResult } from "@/lib/actions/result";
import type { AdminPlan, AdminPlanJob, AdminService, JobStatus, PlanState } from "@/lib/transport/trips";
import { cn } from "@/lib/utils";
import { whatsappChatLink, whatsappLink } from "@/lib/whatsapp";

const messageOf = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong. Please try again.");
const states: Record<PlanState, { label: string; tone: Tone }> = {
  held: { label: "Waiting for payment", tone: "orange" },
  attention: { label: "Needs you", tone: "red" }, quoted: { label: "Customer is deciding", tone: "blue" }, waiting: { label: "Waiting for partners", tone: "orange" },
  confirmed: { label: "Confirmed", tone: "green" }, completed: { label: "Completed", tone: "blue" }, cancelled: { label: "Cancelled", tone: "neutral" },
};
const tones: Record<Tone, string> = {
  neutral: "bg-slate-100 text-slate-600", blue: "bg-brand-blue-50 text-brand-blue-700", orange: "bg-brand-orange-50 text-brand-orange-800",
  green: "bg-emerald-50 text-emerald-700", red: "bg-red-50 text-red-700",
};
const jobStates: Record<JobStatus, string> = { offered: "asked, no answer yet", accepted: "accepted", declined: "declined", expired: "didn’t answer in time", withdrawn: "withdrawn" };
const jobHeld = "using a place they keep for us";
const rideStates = { searching: "asked, no answer yet", accepted: "accepted", no_partner: "no partner could take it", cancelled: "cancelled", completed: "completed" };
const field = "mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal text-slate-900";
const label = "block text-sm font-medium text-slate-700";

function money(p: AdminPlan) {
  const ride = p.transport && (p.transport.status !== "cancelled" || p.state === "cancelled") ? p.transport : null;
  const job = ride?.jobs.find((j) => j.status === "accepted") ?? ride?.jobs.find((j) => j.status === "offered") ?? ride?.jobs[0];
  const costs = p.items.filter((i) => i.status === "active").reduce((sum, i) => sum + i.cost, 0) + (job ? job.payout + job.extras : 0);
  return { costs, keeps: p.total - costs };
}

export default function CustomTripsBoard({ plans, services, seesMoney, testMode, siteUrl, now }: {
  plans: AdminPlan[]; services: AdminService[]; seesMoney: boolean; testMode: boolean; siteUrl: string; now: number;
}) {
  const count = (state: PlanState) => plans.filter((p) => p.state === state).length;
  const [editing, setEditing] = useState<AdminService | "new" | null>(null);
  const real = services.filter((s) => !s.is_test);
  const soon = plans.filter((p) => !["cancelled", "completed"].includes(p.state)).flatMap((p) => [...p.jobs.filter((j) => p.items.some((i) => i.job_id === j.id && i.status === "active")), ...(p.transport?.jobs ?? [])]
    .filter((j) => j.status === "offered").map((j) => ({ id: j.id, plan: p, partner: j.partner_name, left: minutesLeft(j.expires_at, now) ?? 0 }))).filter((j) => j.left <= SOON_MINUTES).sort((a, b) => a.left - b.left);

  return (
    <div className="space-y-6">
      <AutoRefresh />
      {soon.length > 0 && (
        <section aria-label="Running out of time" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          <p className="font-semibold">Running out of time. Call these partners now.</p>
          <ul className="mt-2 space-y-1">{soon.map((j) => <li key={j.id}><a href={`#trip-${j.plan.id}`} className="underline">{j.partner}</a>, for {j.plan.full_name}’s trip: {j.left} {j.left === 1 ? "minute" : "minutes"} left</li>)}</ul>
        </section>
      )}
      {testMode && <p className="rounded-xl border border-brand-orange-200 bg-brand-orange-50 p-4 text-sm text-slate-800"><strong>Team test.</strong> Only signed-in team members can open the trip builder. It uses made-up companies, and job messages go to TransVista’s own number.</p>}
      <div className={cn("grid gap-3 sm:grid-cols-2", seesMoney ? "lg:grid-cols-4" : "lg:grid-cols-3")}>
        <StatCard label="Needs you" value={String(count("attention"))} hint="A request, or a part to replace" icon={AlertTriangle} tone="red" />
        <StatCard label="Waiting for partners" value={String(count("waiting"))} hint="Asked, no answer yet" icon={Clock} tone="orange" />
        <StatCard label="Confirmed" value={String(count("confirmed"))} hint="Trip still to come" icon={CheckCircle2} tone="green" />
        {seesMoney && <StatCard label="Earned from completed trips" value={cedis(plans.filter((p) => p.state === "completed").reduce((s, p) => s + money(p).keeps, 0))} hint="Before payment fees and tax" icon={Banknote} tone="blue" />}
      </div>

      <Card title="Trips" description="Newest first.">
        {plans.length ? <ul className="divide-y divide-slate-100">{plans.map((p) => <PlanRow key={p.id} plan={p} seesMoney={seesMoney} siteUrl={siteUrl} now={now} />)}</ul>
          : <p className="p-5 text-sm text-slate-600">No custom trips yet.</p>}
      </Card>

      {seesMoney && (
        <Card title="Choices and prices" description="What customers can add to a trip. Transport prices are on the Transport page."
          action={<button type="button" onClick={() => setEditing("new")} className={buttonClass("secondary")}>Add a choice</button>} bodyClassName="relative overflow-x-auto">
          {editing && <ServiceForm key={editing === "new" ? "new" : editing.id} service={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
          {real.length ? (
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-slate-100 text-xs text-slate-600"><tr>{["Choice", "Partner", "We pay", "Customer pays", "We keep", "Status", ""].map((h, i) => <th key={h || i} scope="col" className="px-4 py-3 font-semibold">{h || <span className="sr-only">Edit</span>}</th>)}</tr></thead>
              <tbody className="divide-y divide-slate-100">
                {real.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-3 text-slate-800">{s.name}<span className="block text-xs text-slate-500">{kindTitle(s.kind)}, {s.unit === "person" ? "per person" : `per ${s.unit_label ?? "group"}${s.covers ? ` for ${s.covers}` : ""}`}</span></td>
                    <td className="px-4 py-3">{s.partner_name ?? "We arrange it"}</td>
                    <Amounts service={s} />
                    <td className="px-4 py-3">{s.active ? "On" : "Off"}{s.held_per_day !== null && <span className="block text-xs text-slate-500">Kept for us: {heldLabel(s.held_per_day, s.held_days)}</span>}</td>
                    <td className="px-4 py-3"><button type="button" onClick={() => setEditing(s)} className={buttonClass("ghost")} aria-label={`Edit ${s.name}`}>Edit</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <p className="p-5 text-sm text-slate-600">No real choices yet.</p>}
          {testMode && <p className="border-t border-slate-100 p-4 text-sm text-slate-600">The {services.length - real.length} made-up test choices aren’t listed here.</p>}
        </Card>
      )}
    </div>
  );
}

function Amounts({ service: s }: { service: AdminService }) {
  const two = (a: number, b: number | null) => <>{cedis(a)}{b !== null && b !== a && <span className="block text-xs text-slate-500">{cedis(b)} non-Ghanaian</span>}</>;
  return (
    <>
      <td className="px-4 py-3 tabular-nums">{two(s.cost, s.cost_visitor)}</td>
      <td className="px-4 py-3 tabular-nums">{two(s.price, s.price_visitor)}</td>
      <td className="px-4 py-3 font-semibold tabular-nums text-emerald-700">{two(s.price - s.cost, s.price_visitor !== null ? s.price_visitor - (s.cost_visitor ?? 0) : null)}</td>
    </>
  );
}

function PlanRow({ plan: p, seesMoney, siteUrl, now }: { plan: AdminPlan; seesMoney: boolean; siteUrl: string; now: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [quoting, setQuoting] = useState(false);
  const open = !["cancelled", "completed"].includes(p.state);
  const people = p.residents + p.visitors;
  const { costs, keeps } = money(p);
  const ours = p.items.filter((i) => i.status === "active" && !i.job_id);
  const load = dayLoad(p.trip, p.items.filter((i) => i.status === "active"));
  const quotes = p.items.filter((i) => i.status === "quoted");
  const ride = p.transport?.status === "cancelled" && open ? null : p.transport;
  // Who is coming: asked for once a partner has accepted.
  const paying = p.state === "held";
  const rideMissing = open && !paying && ride?.status === "accepted" && ride.jobs.some((j) => j.status === "accepted" && !(j.driver_name && j.vehicle_details));
  const hostMissing = (j: AdminPlanJob) => open && !paying && j.status === "accepted" && !j.contact_name;
  const missing = rideMissing || p.jobs.some((j) => hostMissing(j) && p.items.some((i) => i.job_id === j.id && i.status === "active"));
  const rideJob = ride?.jobs.find((j) => ["accepted", "offered"].includes(j.status));

  async function run(action: PlanAction, target?: string, confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(true);
    setError("");
    try {
      unwrapActionResult(await updateTripPlan(p.id, action, target));
      router.refresh();
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }
  const small = (variant: "secondary" | "ghost" | "danger") => buttonClass(variant, "px-3 py-1.5");
  // Test jobs only ever open a chat with our own number, never a partner.
  const jobMessage = (phone: string, text: string) => (p.is_test ? whatsappLink(text) : whatsappChatLink(phone, text));
  const jobLinks = (name: string, phone: string | null, token: string, offered: boolean, ask = false, held = false) => (
    <>
      {offered && phone && <a href={jobMessage(phone, `Hello ${name}, TransVista Africa has a job for you: ${tripLabel(p.trip)}, ${travelDay(p.travel_date)}. See the details and accept or decline here: ${siteUrl}/job/${token}`)} target="_blank" rel="noopener noreferrer" className={small("secondary")}><FaWhatsapp className="h-4 w-4" aria-hidden="true" />Send job</a>}
      {ask && phone && <a href={jobMessage(phone, `Hello ${name}, ${held ? `a customer has booked one of the places you keep for TransVista Africa: ${tripLabel(p.trip)},` : "thank you for accepting the TransVista Africa job on"} ${travelDay(p.travel_date)}. Please tell us who is coming, using this link: ${siteUrl}/job/${token}`)} target="_blank" rel="noopener noreferrer" className={small("secondary")}><FaWhatsapp className="h-4 w-4" aria-hidden="true" />{held ? "Tell partner" : "Ask for details"}</a>}
      <a href={`/job/${token}`} target="_blank" rel="noopener noreferrer" className={small("ghost")}>Open link</a>
    </>
  );
  const part = "flex flex-wrap items-center justify-between gap-2 py-2.5";

  return (
    <li id={`trip-${p.id}`} className="scroll-mt-24 space-y-3 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="text-sm text-slate-600">
          <p className="flex flex-wrap items-center gap-2 font-semibold text-slate-900">{tripLabel(p.trip)}<span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", tones[states[p.state].tone])}>{p.state === "cancelled" && p.held_until ? "Not paid in time" : states[p.state].label}</span>{p.payment !== "none" && <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", tones.green)}>{p.payment === "paid" ? "Paid in full" : "Part paid"}</span>}{missing && <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", tones.orange)}>Details missing</span>}{p.is_test && <TestBadge />}</p>
          <p className="mt-1">{travelDay(p.travel_date)}, {p.start_time.slice(0, 5)}. {people} {people === 1 ? "person" : "people"}{p.visitors > 0 && `, ${p.visitors} non-Ghanaian`}{p.children > 0 && `, ${p.children} under 12`}</p>
          <p className="mt-1">{p.full_name}, {p.phone}. {p.reference}</p>
        </div>
        {seesMoney && <div className="text-right text-sm text-slate-600"><p>Customer pays <strong className="text-slate-900">{cedis(p.total)}</strong></p>{p.amount_paid > 0 && <p>Paid so far {cedis(p.amount_paid)}</p>}{p.due > 0 && <p>Due now {cedis(p.due)}</p>}{p.amount_paid > p.total && <p className="font-semibold text-red-700">Overpaid by {cedis(p.amount_paid - p.total)}</p>}<p>Partners and costs {cedis(costs)}</p><p className="font-semibold text-emerald-700">TransVista keeps {cedis(keeps)}</p></div>}
      </div>
      {open && load.tooFull && <p className="rounded-lg bg-brand-orange-50 p-3 text-sm text-slate-800"><strong>Very full trip:</strong> about {hoursLabel(load.hours)} of activities, with time for about {load.room}. Agree with the customer what to move or take off.</p>}
      {p.state === "cancelled" && p.payment !== "none" && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800"><strong>Cancelled after paying.</strong> Check what to refund under the refund policy.</p>}
      {p.request && <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-800"><strong>Asked for:</strong> {p.request}{p.request_done && " (dealt with)"}</p>}

      <ul className="divide-y divide-slate-100 text-sm text-slate-700">
        {ride && (
          <li className={part}>
            <span><strong className="font-medium">{vehicleLabel(ride.vehicle)}</strong> from {rideJob?.partner_name ?? "nobody yet"}: {rideJob?.status === "offered" ? <Left iso={rideJob.expires_at} now={now} /> : rideJob?.held ? jobHeld : rideStates[ride.status]}{rideJob?.status === "accepted" && <Who missing={Boolean(rideMissing)} text={[rideJob.driver_name, rideJob.driver_phone, rideJob.vehicle_details, rideJob.vehicle_plate].filter(Boolean).join(", ")} />}</span>
            <span className="flex flex-wrap gap-1">{rideJob && !paying && jobLinks(rideJob.partner_name, rideJob.partner_phone, rideJob.token, rideJob.status === "offered", rideMissing, rideJob.held)}
              {open && !paying && rideJob?.status === "accepted" && <button type="button" disabled={busy} onClick={() => run("car_failed", undefined, `${rideJob.partner_name} can’t do this trip? We’ll ask the next partner.`)} className={small("danger")}>Can’t do it</button>}
              {open && ride.status === "no_partner" && ride.jobs.filter((j) => ["declined", "expired", "withdrawn"].includes(j.status)).map((j) => <button key={j.id} type="button" disabled={busy} onClick={() => run("ask_car_again", j.id)} className={small("secondary")}>Ask {j.partner_name} again</button>)}
              {open && ride.status === "no_partner" && <button type="button" disabled={busy} onClick={() => run("remove_transport", undefined, "Take transport off this trip? The customer’s total goes down.")} className={small("danger")}>Take off trip</button>}</span>
          </li>
        )}
        {p.jobs.filter((j) => j.status !== "withdrawn").map((j) => {
          const items = p.items.filter((i) => i.job_id === j.id && i.status === "active");
          const failed = ["declined", "expired"].includes(j.status);
          if (!items.length) return null;
          return (
            <li key={j.id} className={part}>
              <span><strong className="font-medium">{items.map((i) => [i.name, quantityLabel(i.quantity, i.unit_label)].filter(Boolean).join(", ")).join("; ")}</strong> from {j.partner_name}: <span className={failed ? "font-semibold text-red-700" : ""}>{j.status === "offered" ? <Left iso={j.expires_at} now={now} /> : j.held && j.status === "accepted" ? jobHeld : jobStates[j.status]}</span>{j.decline_reason && ` (${j.decline_reason})`}{j.status === "accepted" && <Who missing={hostMissing(j)} text={j.contact_name ? `${j.contact_name}, ${j.contact_phone}. ${j.meet_place}, ${j.meet_time?.slice(0, 5)}` : ""} />}</span>
              <span className="flex flex-wrap gap-1">
                {!paying && ["offered", "accepted"].includes(j.status) && jobLinks(j.partner_name, j.partner_phone, j.token, j.status === "offered", hostMissing(j), j.held)}
                {open && !paying && j.status === "accepted" && <button type="button" disabled={busy} onClick={() => run("job_failed", j.id, `${j.partner_name} can’t do this trip? You’ll need to ask them again, offer something else or take it off.`)} className={small("danger")}>Can’t do it</button>}
                {open && failed && <button type="button" disabled={busy} onClick={() => run("ask_again", j.id)} className={small("secondary")}>Ask again</button>}
                {open && failed && items.map((i) => <button key={i.id} type="button" disabled={busy} onClick={() => run("remove", i.id, `Take “${i.name}” off this trip? The customer’s total goes down.`)} className={small("danger")}>Take {items.length > 1 ? i.name : "off trip"}{items.length > 1 && " off"}</button>)}
              </span>
            </li>
          );
        })}
        {ours.length > 0 && <li className={part}><span><strong className="font-medium">{ours.map((i) => i.name).join(", ")}</strong>: TransVista arranges this</span></li>}
        {quotes.map((i) => <li key={i.id} className={part}><span><strong className="font-medium">{i.name}</strong>{seesMoney && `, ${cedis(i.price)}`}: waiting for the customer to say yes</span><button type="button" disabled={busy} onClick={() => run("remove", i.id)} className={small("ghost")}>Take back</button></li>)}
      </ul>

      {open && ride && <TripRoute token={p.token} team />}
      {quoting && <QuoteForm planId={p.id} onClose={() => setQuoting(false)} />}
      <div className="flex flex-wrap gap-2">
        {open && !paying && seesMoney && !quoting && <button type="button" onClick={() => setQuoting(true)} className={buttonClass(p.request && !p.request_done ? "primary" : "secondary")}>Offer an extra</button>}
        {open && p.request && !p.request_done && <button type="button" disabled={busy} onClick={() => run("request_done")} className={buttonClass("secondary")}>Request dealt with</button>}
        <a href={`/my-trip/${p.token}`} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary")}>See customer’s page</a>
        {p.state === "confirmed" && <button type="button" disabled={busy} onClick={() => run("complete", undefined, p.payment === "paid" ? "Mark this trip as completed?" : "This trip isn’t paid in full. Mark it as completed anyway?")} className={buttonClass("secondary")}>Mark completed</button>}
        {open && <button type="button" disabled={busy} onClick={() => run("cancel", undefined, `Cancel ${p.reference}? Tell the customer and any partner who accepted.${p.payment !== "none" ? " They have already paid, so check what to refund." : ""}`)} className={buttonClass("danger")}>Cancel trip</button>}
      </div>
      {error && <p role="alert" className="text-sm font-medium text-red-700">{error}</p>}
    </li>
  );
}

function Left({ iso, now }: { iso: string | null; now: number }) {
  return <span className={(minutesLeft(iso, now) ?? 99) <= SOON_MINUTES ? "font-semibold text-red-700" : ""}>{answerLabel(iso, now)}</span>;
}

function Who({ missing, text }: { missing: boolean; text: string }) {
  if (!missing && !text) return null;
  return <span className={cn("block text-xs", missing ? "font-semibold text-brand-orange-800" : "text-slate-500")}>{text}{missing && `${text ? ". " : ""}Still to say who is coming`}</span>;
}

function QuoteForm({ planId, onClose }: { planId: string; onClose: () => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function send(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (key: string) => String(form.get(key) ?? "");
    setBusy(true);
    setError("");
    try {
      unwrapActionResult(await sendTripQuote(planId, { name: text("name"), cost: text("cost"), price: text("price"), partner: text("partner"), phone: text("phone") }));
      onClose();
      router.refresh();
    } catch (e) {
      setError(messageOf(e));
      setBusy(false);
    }
  }
  return (
    <form onSubmit={send} className="rounded-xl bg-slate-50 p-4">
      <p className="text-sm text-slate-600">The customer sees this on their trip page and says yes or no. It isn’t added until they agree.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <label className={`${label} sm:col-span-3`}>What is it?<input name="name" required minLength={2} maxLength={120} className={field} /></label>
        <label className={label}>We pay (GH₵)<input name="cost" required inputMode="decimal" className={field} /></label>
        <label className={label}>Customer pays (GH₵)<input name="price" required inputMode="decimal" className={field} /></label>
        <span className="hidden sm:block" />
        <label className={label}>Partner (optional)<input name="partner" maxLength={120} className={field} /></label>
        <label className={label}>Partner’s WhatsApp<input name="phone" type="tel" maxLength={30} className={field} /></label>
      </div>
      {error && <p role="alert" className="mt-3 text-sm font-medium text-red-700">{error}</p>}
      <div className="mt-3 flex gap-2"><button type="submit" disabled={busy} className={buttonClass("primary")}>{busy ? "Sending…" : "Show to customer"}</button><button type="button" onClick={onClose} className={buttonClass("ghost")}>Close</button></div>
    </form>
  );
}

function ServiceForm({ service: s, onClose }: { service: AdminService | null; onClose: () => void }) {
  const router = useRouter();
  const [unit, setUnit] = useState<string>(s?.unit ?? "person");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const str = (v: string | number | null | undefined) => (v === null || v === undefined ? "" : String(v));

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (key: string) => String(form.get(key) ?? "");
    const input: ServiceInput = {
      id: s?.id ?? "", kind: text("kind"), name: text("name"), description: text("description"), partner: text("partner"), phone: text("phone"),
      trips: form.getAll("trips").map(String), unit, unitLabel: text("unitLabel"), covers: text("covers"), hours: text("hours"), cost: text("cost"), price: text("price"),
      costVisitor: text("costVisitor"), priceVisitor: text("priceVisitor"), notice: text("notice"), location: text("location"), heldPerDay: text("heldPerDay"), heldDays: form.getAll("heldDays").map(Number), active: form.get("active") === "on",
    };
    setBusy(true);
    setError("");
    try {
      unwrapActionResult(await saveTripService(input));
      onClose();
      router.refresh();
    } catch (e) {
      setError(messageOf(e));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="border-b border-slate-100 bg-slate-50 p-5">
      <h3 className="text-sm font-semibold text-slate-900">{s ? `Edit ${s.name}` : "Add a choice"}</h3>
      <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className={label}>Type<select name="kind" defaultValue={s?.kind ?? "place"} className={field}>{serviceKinds.map((k) => <option key={k.kind} value={k.kind}>{k.title}</option>)}</select></label>
        <label className={label}>Name<input name="name" required minLength={2} maxLength={120} defaultValue={s?.name} className={field} /></label>
        <label className={`${label} sm:col-span-2`}>What’s included<input name="description" maxLength={300} defaultValue={str(s?.description)} className={field} /></label>
        <label className={label}>Partner (blank if we arrange it)<input name="partner" maxLength={120} defaultValue={str(s?.partner_name)} className={field} /></label>
        <label className={label}>Partner’s WhatsApp<input name="phone" type="tel" maxLength={30} defaultValue={str(s?.partner_phone)} className={field} /></label>
        <label className={label}>Charged<select value={unit} onChange={(e) => setUnit(e.target.value)} className={field}><option value="person">Per person</option><option value="group">Per group, room or guide</option></select></label>
        <label className={label}>Days’ notice needed<input name="notice" type="number" required min={0} max={60} defaultValue={s?.min_notice_days ?? 2} className={field} /></label>
        <label className={label}>Hours it takes (optional)<input name="hours" type="number" step={0.5} min={0.5} max={24} defaultValue={str(s?.hours)} className={field} /></label>
        <label className={label}>Map location (optional)<input name="location" maxLength={60} defaultValue={s?.lat != null && s.lng != null ? `${s.lat}, ${s.lng}` : ""} placeholder="5.5447, -0.2030" aria-describedby="location-help" className={field} /><span id="location-help" className="mt-1 block text-xs font-normal text-slate-600">In Google Maps, right-click the place and click the two numbers to copy them.</span></label>
        <label className={label}>We pay (GH₵)<input name="cost" required inputMode="decimal" defaultValue={str(s?.cost)} className={field} /></label>
        <label className={label}>Customer pays (GH₵)<input name="price" required inputMode="decimal" defaultValue={str(s?.price)} className={field} /></label>
        {unit === "person" ? (
          <>
            <label className={label}>We pay, non-Ghanaian<input name="costVisitor" inputMode="decimal" defaultValue={str(s?.cost_visitor)} placeholder="Same" className={field} /></label>
            <label className={label}>Customer pays, non-Ghanaian<input name="priceVisitor" inputMode="decimal" defaultValue={str(s?.price_visitor)} placeholder="Same" className={field} /></label>
          </>
        ) : (
          <>
            <label className={label}>One is a…<input name="unitLabel" maxLength={30} defaultValue={str(s?.unit_label)} placeholder="room, guide" className={field} /></label>
            <label className={label}>One is enough for<input name="covers" type="number" min={1} max={60} defaultValue={str(s?.covers)} placeholder="Any group size" className={field} /></label>
          </>
        )}
      </div>
      <fieldset className="mt-4"><legend className={label}>Show it on these trips</legend>
        <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">{builderTrips.map((t) => <label key={t.value} className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" name="trips" value={t.value} defaultChecked={s?.trips.includes(t.value)} />{t.label}</label>)}</div>
      </fieldset>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className={label}>Kept for us each day (optional)<input name="heldPerDay" type="number" min={0} max={1000} defaultValue={str(s?.held_per_day)} aria-describedby="held-help" className={field} /><span id="held-help" className="mt-1 block text-xs font-normal text-slate-600">People, or {unit === "group" ? "rooms, guides and so on" : "tickets"}, the partner has agreed in writing to keep for us. Customers get instant confirmation until they run out.</span></label>
        <DayPicker name="heldDays" days={s?.held_days ?? null} />
      </div>
      <label className="mt-4 flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" name="active" defaultChecked={s?.active} />Use for live bookings</label>
      {error && <p role="alert" className="mt-3 text-sm font-medium text-red-700">{error}</p>}
      <div className="mt-4 flex gap-2"><button type="submit" disabled={busy} className={buttonClass("primary")}>{busy ? "Saving…" : "Save"}</button><button type="button" onClick={onClose} className={buttonClass("ghost")}>Close</button></div>
    </form>
  );
}
