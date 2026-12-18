"use client";

import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight, CalendarCheck2, CalendarPlus, CarFront, Check, ChevronDown, ClipboardCheck, Clock3,
  Flag, MapPin, Route, UserRound, Users,
} from "lucide-react";
import {
  createTripDeparture,
  saveTripDeparture,
  setTripDepartureChecklistItem,
  type TripDepartureActionState,
} from "@/app/actions/trip-departures";
import type { TripDepartureCandidate, TripDepartureRecord } from "@/lib/dashboard/getTripDepartureOperations";
import type { TripOperationsOperator } from "@/lib/dashboard/getTripOperations";

const initialState: TripDepartureActionState = { success: false, message: "" };

/** An approved driver from Drivers, offered as a quick fill on each departure. */
export type DepartureDriverOption = { id: string; name: string; phone: string; vehicleType: string; vehiclePlate: string; seats: number };

const TZ = "Africa/Accra";
const todayIso = () => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());

function dateLabel(value: string | null, withYear = true) {
  if (!value) return "Date not set";
  return new Date(value + "T12:00:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", ...(withYear ? { year: "numeric" } : {}) });
}

function daysUntil(value: string) {
  return Math.round((Date.parse(value + "T00:00:00Z") - Date.parse(todayIso() + "T00:00:00Z")) / 86_400_000);
}

function countdown(value: string) {
  const days = daysUntil(value);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days > 1) return `In ${days} days`;
  return `${-days} day${days === -1 ? "" : "s"} ago`;
}

function datetimeInput(value: string | null) {
  return value ? new Date(value).toISOString().slice(0, 16) : "";
}

function human(value: string) {
  return value.replaceAll("-", " ").replaceAll("_", " ").replace(/^\w/, (c) => c.toUpperCase());
}

const STAGES = [
  { status: "planning", label: "Planning", hint: "Details being arranged" },
  { status: "confirmed", label: "Confirmed", hint: "Going ahead" },
  { status: "ready", label: "Ready", hint: "Checklist complete" },
  { status: "underway", label: "Underway", hint: "On the road" },
] as const;

const statusTone: Record<string, string> = {
  planning: "bg-amber-50 text-amber-800 ring-amber-200",
  confirmed: "bg-brand-blue-50 text-brand-blue-800 ring-brand-blue-200",
  ready: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  underway: "bg-violet-50 text-violet-800 ring-violet-200",
  completed: "bg-slate-100 text-slate-600 ring-slate-200",
  cancelled: "bg-red-50 text-red-700 ring-red-200",
};

function StatusPill({ status }: { status: string }) {
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${statusTone[status] ?? statusTone.planning}`}>{human(status)}</span>;
}

const travellersOn = (departure: TripDepartureRecord) => departure.bookings.reduce((sum, booking) => sum + booking.travellers, 0);
const readiness = (departure: TripDepartureRecord) => {
  const done = departure.checklist.filter((item) => item.isComplete).length;
  return { done, total: departure.checklist.length, percent: departure.checklist.length ? Math.round((done / departure.checklist.length) * 100) : 0 };
};

export default function TripDepartureManager({
  departures,
  candidates,
  operators,
  drivers = [],
  transportPartners = [],
  readOnly,
}: {
  departures: TripDepartureRecord[];
  candidates: TripDepartureCandidate[];
  operators: TripOperationsOperator[];
  drivers?: DepartureDriverOption[];
  transportPartners?: string[];
  readOnly: boolean;
}) {
  const [tab, setTab] = useState<"upcoming" | "past">("upcoming");
  const upcoming = departures.filter((d) => !["completed", "cancelled"].includes(d.status));
  const past = departures.filter((d) => ["completed", "cancelled"].includes(d.status)).reverse();
  const next = upcoming.find((d) => daysUntil(d.departureDate) >= 0) ?? upcoming[0] ?? null;
  const shown = tab === "upcoming" ? upcoming : past;
  const nothingYet = !departures.length && !candidates.length;

  return (
    <div className="space-y-6">
      {readOnly && (
        <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          This preview shares live data, so it&apos;s read-only. You can look around, but creating or editing departures is turned off.
        </div>
      )}

      {/* Where every active departure is, as one flow rather than four separate zeros. */}
      <section aria-label="Departures by stage" className="rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
        <ol className="grid grid-cols-2 gap-1 md:grid-cols-5">
          {STAGES.map((stage, i) => {
            const count = upcoming.filter((d) => d.status === stage.status).length;
            return (
              <li key={stage.status} className={`relative rounded-xl px-4 py-3 ${count ? "bg-slate-50" : ""}`}>
                <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] ${count ? "bg-brand-orange-600 text-white" : "bg-slate-100 text-slate-500"}`}>{i + 1}</span>
                  {stage.label}
                </p>
                <p className="mt-1.5 text-2xl font-semibold tabular-nums text-slate-900">{count}</p>
                <p className="text-xs text-slate-500">{stage.hint}</p>
              </li>
            );
          })}
          <li className="rounded-xl px-4 py-3 md:border-l md:border-slate-100">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500"><Flag className="h-3.5 w-3.5" aria-hidden="true" />Completed</p>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums text-slate-900">{departures.filter((d) => d.status === "completed").length}</p>
            <p className="text-xs text-slate-500">All time</p>
          </li>
        </ol>
      </section>

      {next && <NextDeparture departure={next} onManage={() => { setTab("upcoming"); document.getElementById(`departure-${next.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" }); }} />}

      {nothingYet && <GettingStarted />}

      {candidates.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Ready to group</h2>
              <p className="mt-0.5 text-sm text-slate-500">Confirmed bookings on the same trip and date. Group them into one departure to plan transport together. Bookings and payments aren&apos;t changed.</p>
            </div>
            <span className="rounded-full bg-brand-orange-50 px-3 py-1 text-xs font-semibold text-brand-orange-800">{candidates.length} to group</span>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            {candidates.map((candidate) => <CreateDepartureCard key={candidate.key} candidate={candidate} operators={operators} readOnly={readOnly} />)}
          </div>
        </section>
      )}

      {departures.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-slate-900">Departures</h2>
            <div role="tablist" aria-label="Departures" className="inline-flex rounded-full border border-slate-200 bg-white p-1">
              {([["upcoming", `Upcoming · ${upcoming.length}`], ["past", `Past · ${past.length}`]] as const).map(([value, label]) => (
                <button key={value} type="button" role="tab" aria-selected={tab === value} onClick={() => setTab(value)}
                  className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${tab === value ? "bg-slate-900 text-white" : "text-slate-600 hover:text-slate-900"}`}>{label}</button>
              ))}
            </div>
          </div>
          {shown.length ? (
            <div className="space-y-3">
              {shown.map((departure) => <DepartureCard key={departure.id} departure={departure} operators={operators} drivers={drivers} transportPartners={transportPartners} readOnly={readOnly} />)}
            </div>
          ) : (
            <p className="rounded-2xl border border-dashed border-slate-300 px-5 py-6 text-center text-sm text-slate-500">
              {tab === "upcoming" ? "No upcoming departures. Group confirmed bookings above when they come in." : "No completed or cancelled departures yet."}
            </p>
          )}
        </section>
      )}
    </div>
  );
}

/** The departure the team is working towards right now. */
function NextDeparture({ departure, onManage }: { departure: TripDepartureRecord; onManage: () => void }) {
  const { done, total, percent } = readiness(departure);
  const date = new Date(departure.departureDate + "T12:00:00");
  return (
    <section aria-label="Next departure" className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="grid gap-0 md:grid-cols-[180px_1fr_auto]">
        <div className="flex flex-col items-center justify-center gap-0.5 bg-brand-blue-950 px-6 py-6 text-center text-white md:py-0" style={{ backgroundColor: "#0f1736" }}>
          <span className="text-xs font-semibold uppercase tracking-widest text-white/60">{date.toLocaleDateString("en-GB", { month: "short" })}</span>
          <span className="text-5xl font-semibold leading-none tabular-nums">{date.getDate()}</span>
          <span className="text-xs font-medium text-white/70">{date.toLocaleDateString("en-GB", { weekday: "long" })}</span>
          <span className="mt-2 rounded-full bg-brand-orange-500 px-2.5 py-0.5 text-xs font-semibold text-white">{countdown(departure.departureDate)}</span>
        </div>
        <div className="p-5 sm:p-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-orange-700">Next departure</p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight text-slate-900">{departure.title}</h2>
          <div className="mt-2 flex flex-wrap items-center gap-2"><StatusPill status={departure.status} /><span className="text-xs text-slate-500">{departure.reference}</span></div>
          <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
            <Fact icon={Users} label="Travellers" value={`${travellersOn(departure)} on ${departure.bookings.length} booking${departure.bookings.length === 1 ? "" : "s"}`} />
            <Fact icon={MapPin} label="Pickup" value={departure.meetingPoint} missing="Pickup not set" />
            <Fact icon={CarFront} label="Transport" value={[departure.transportProvider, departure.vehicleType].filter(Boolean).join(" · ")} missing="Transport not booked" />
            <Fact icon={UserRound} label="Lead" value={departure.operationsLeadName ?? ""} missing="No operations lead" />
          </dl>
        </div>
        <div className="flex items-center gap-5 border-t border-slate-100 p-5 md:flex-col md:justify-center md:border-l md:border-t-0 md:px-8">
          <ProgressRing percent={percent} />
          <div className="md:text-center">
            <p className="text-sm font-semibold text-slate-900">{done} of {total} checks done</p>
            <button type="button" onClick={onManage} className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-brand-blue-700 hover:underline">Open checklist <ArrowRight className="h-4 w-4" aria-hidden="true" /></button>
          </div>
        </div>
      </div>
    </section>
  );
}

function Fact({ icon: Icon, label, value, missing }: { icon: typeof Users; label: string; value: string; missing?: string }) {
  return (
    <div className="flex items-start gap-2">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
      <div className="min-w-0"><dt className="sr-only">{label}</dt><dd className={value ? "text-slate-700" : "text-amber-700"}>{value || missing}</dd></div>
    </div>
  );
}

function ProgressRing({ percent, size = 64 }: { percent: number; size?: number }) {
  const r = (size - 8) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`${percent}% ready`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth="6" className="stroke-slate-100" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth="6" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c - (c * percent) / 100} className={percent === 100 ? "stroke-emerald-500" : "stroke-brand-orange-500"} style={{ transition: "stroke-dashoffset 600ms ease" }} />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-sm font-semibold tabular-nums text-slate-900">{percent}%</span>
    </div>
  );
}

/** Shown when there are no departures and nothing to group: how it works, in four steps. */
function GettingStarted() {
  const steps = [
    { icon: CalendarPlus, title: "Publish a trip", text: "Add the date, price and seats in Events.", href: "/admin/events", link: "Open Events" },
    { icon: CalendarCheck2, title: "Confirm bookings", text: "Travellers book; you confirm them in Requests.", href: "/admin/requests", link: "Open Requests" },
    { icon: Route, title: "Group into a departure", text: "Confirmed bookings for the same trip show up here to group.", href: null, link: null },
    { icon: ClipboardCheck, title: "Tick the checklist", text: "Pickup, transport, driver and briefing. Then it's ready to go.", href: null, link: null },
  ];
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <h2 className="text-base font-semibold text-slate-900">No departures yet</h2>
      <p className="mt-0.5 text-sm text-slate-500">A departure is one trip day that several bookings share: one bus, one driver, one checklist. Here&apos;s how one gets here.</p>
      <ol className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {steps.map((step, i) => (
          <li key={step.title} className="rounded-xl bg-slate-50 p-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-brand-orange-600 shadow-sm"><step.icon className="h-4 w-4" aria-hidden="true" /></span>
              <span className="text-xs font-semibold text-slate-400">Step {i + 1}</span>
            </div>
            <p className="mt-3 text-sm font-semibold text-slate-900">{step.title}</p>
            <p className="mt-1 text-sm text-slate-500">{step.text}</p>
            {step.href && <Link href={step.href} className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-brand-blue-700 hover:underline">{step.link}<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" /></Link>}
          </li>
        ))}
      </ol>
    </section>
  );
}

function CreateDepartureCard({ candidate, operators, readOnly }: { candidate: TripDepartureCandidate; operators: TripOperationsOperator[]; readOnly: boolean }) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(createTripDeparture, initialState);
  useEffect(() => {
    if (state.success && state.completedAt) router.refresh();
  }, [router, state.success, state.completedAt]);

  const bookingKeys = candidate.bookings.map((booking) => booking.requestKind + "-" + booking.requestId);
  return (
    <form action={formAction} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-base font-semibold text-slate-900">{candidate.title}</p>
          <p className="mt-0.5 text-sm text-slate-500">{dateLabel(candidate.departureDate)}{candidate.returnDate !== candidate.departureDate ? " – " + dateLabel(candidate.returnDate) : ""} · {countdown(candidate.departureDate)}</p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700"><Users className="h-3.5 w-3.5" aria-hidden="true" />{candidate.travellers}</span>
      </div>
      <ul className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-100">
        {candidate.bookings.map((booking) => (
          <li key={booking.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
            <span className="min-w-0 truncate text-slate-700">{booking.travellerName}</span>
            <span className="shrink-0 text-xs text-slate-400">{booking.reference} · {booking.travellers}</span>
          </li>
        ))}
      </ul>
      <input type="hidden" name="bookingKeys" value={JSON.stringify(bookingKeys)} />
      <input type="hidden" name="departureDate" value={candidate.departureDate} />
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Field label="Departure name"><input name="title" required minLength={2} maxLength={160} defaultValue={candidate.title} className={inputClass} /></Field>
        <Field label="Operations lead">
          <select name="operationsLeadId" defaultValue="" className={inputClass}>
            <option value="">Assign later</option>
            {operators.map((operator) => <option key={operator.id} value={operator.id}>{operator.fullName}</option>)}
          </select>
        </Field>
      </div>
      {state.message && <p aria-live="polite" className={"mt-3 rounded-lg px-3 py-2 text-sm " + (state.success ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800")}>{state.message}</p>}
      <button type="submit" disabled={pending || readOnly} className={primaryButton + " mt-4 w-full"}>
        {readOnly ? "Read-only preview" : pending ? "Creating departure…" : `Create departure for ${candidate.bookings.length} booking${candidate.bookings.length === 1 ? "" : "s"}`}
      </button>
    </form>
  );
}

function DepartureCard({ departure, operators, drivers, transportPartners, readOnly }: {
  departure: TripDepartureRecord; operators: TripOperationsOperator[]; drivers: DepartureDriverOption[]; transportPartners: string[]; readOnly: boolean;
}) {
  const router = useRouter();
  const [expanded, setExpanded] = useState(false);
  const [state, formAction, pending] = useActionState(saveTripDeparture, initialState);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.success && state.completedAt) router.refresh();
  }, [router, state.success, state.completedAt]);

  const { done, total, percent } = readiness(departure);
  const date = new Date(departure.departureDate + "T12:00:00");
  const isPast = ["completed", "cancelled"].includes(departure.status);

  // Fill the driver and vehicle fields from an approved driver; staff still confirm vetting themselves.
  const fillDriver = (id: string) => {
    const driver = drivers.find((d) => d.id === id);
    const form = formRef.current;
    if (!driver || !form) return;
    const set = (name: string, value: string) => { const input = form.elements.namedItem(name) as HTMLInputElement | null; if (input) input.value = value; };
    set("driverName", driver.name);
    set("driverPhone", driver.phone);
    set("vehicleType", driver.vehicleType + (driver.seats ? ` (${driver.seats} seats)` : ""));
    set("vehicleRegistration", driver.vehiclePlate);
  };

  return (
    <article id={`departure-${departure.id}`} className={`scroll-mt-24 overflow-hidden rounded-2xl border bg-white shadow-sm transition-colors ${expanded ? "border-slate-300" : "border-slate-200"}`}>
      <button type="button" onClick={() => setExpanded(!expanded)} aria-expanded={expanded} className="flex w-full items-center gap-4 p-4 text-left transition-colors hover:bg-slate-50 sm:p-5">
        <span className={`flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl ${isPast ? "bg-slate-100 text-slate-500" : "bg-brand-orange-50 text-brand-orange-900"}`}>
          <span className="text-[10px] font-semibold uppercase tracking-wider">{date.toLocaleDateString("en-GB", { month: "short" })}</span>
          <span className="text-xl font-semibold leading-none tabular-nums">{date.getDate()}</span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2"><span className="truncate text-base font-semibold text-slate-900">{departure.title}</span><StatusPill status={departure.status} /></span>
          <span className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-500">
            <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" aria-hidden="true" />{travellersOn(departure)} travellers</span>
            <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" aria-hidden="true" />{departure.meetingPoint || "Pickup not set"}</span>
            <span className="inline-flex items-center gap-1"><CarFront className="h-3.5 w-3.5" aria-hidden="true" />{departure.vehicleType || "No vehicle yet"}</span>
            {!isPast && <span className="inline-flex items-center gap-1"><Clock3 className="h-3.5 w-3.5" aria-hidden="true" />{countdown(departure.departureDate)}</span>}
          </span>
        </span>
        <span className="hidden items-center gap-3 sm:flex">
          <span className="text-right"><span className="block text-sm font-semibold tabular-nums text-slate-900">{done}/{total}</span><span className="block text-xs text-slate-500">checks</span></span>
          <ProgressRing percent={percent} size={44} />
        </span>
        <ChevronDown className={`h-5 w-5 shrink-0 text-slate-400 transition-transform ${expanded ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>

      {expanded && (
        <div className="grid gap-6 border-t border-slate-100 bg-slate-50/50 p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_minmax(300px,0.8fr)]">
          <form ref={formRef} action={formAction} className="space-y-5">
            <input type="hidden" name="departureId" value={departure.id} />
            <FormGroup title="Trip">
              <Field label="Departure name"><input name="title" required maxLength={160} defaultValue={departure.title} className={inputClass} /></Field>
              <Field label="Stage">
                <select name="status" defaultValue={departure.status} className={inputClass}>
                  <option value="planning">Planning</option><option value="confirmed">Confirmed</option><option value="ready">Ready</option><option value="underway">Underway</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option>
                </select>
              </Field>
              <Field label="Departure date"><input type="date" name="departureDate" required defaultValue={departure.departureDate} className={inputClass} /></Field>
              <Field label="Return date"><input type="date" name="returnDate" defaultValue={departure.returnDate ?? ""} className={inputClass} /></Field>
              <Field label="Leaves at"><input type="datetime-local" name="scheduledStartAt" defaultValue={datetimeInput(departure.scheduledStartAt)} className={inputClass} /></Field>
              <Field label="Back at"><input type="datetime-local" name="scheduledEndAt" defaultValue={datetimeInput(departure.scheduledEndAt)} className={inputClass} /></Field>
              <div className="sm:col-span-2"><Field label="Pickup point"><input name="meetingPoint" maxLength={500} defaultValue={departure.meetingPoint} placeholder="Accra Mall, main entrance" className={inputClass} /></Field></div>
            </FormGroup>

            <FormGroup title="Transport" action={drivers.length > 0 && !readOnly ? (
              <select aria-label="Fill from an approved driver" defaultValue="" onChange={(e) => { fillDriver(e.target.value); e.target.value = ""; }} className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700">
                <option value="" disabled>Fill from an approved driver…</option>
                {drivers.map((d) => <option key={d.id} value={d.id}>{d.name} · {d.vehicleType}{d.seats ? ` · ${d.seats} seats` : ""}</option>)}
              </select>
            ) : null}>
              <Field label="Transport provider">
                <input name="transportProvider" list={`partners-${departure.id}`} maxLength={160} defaultValue={departure.transportProvider} placeholder="Approved transport partner" className={inputClass} />
                <datalist id={`partners-${departure.id}`}>{transportPartners.map((name) => <option key={name} value={name} />)}</datalist>
              </Field>
              <Field label="Vehicle"><input name="vehicleType" maxLength={120} defaultValue={departure.vehicleType} placeholder="30-seater bus" className={inputClass} /></Field>
              <Field label="Driver name"><input name="driverName" maxLength={160} defaultValue={departure.driverName} className={inputClass} /></Field>
              <Field label="Driver phone"><input name="driverPhone" maxLength={60} defaultValue={departure.driverPhone} placeholder="024 000 0000" className={inputClass} /></Field>
              <Field label="Registration"><input name="vehicleRegistration" maxLength={60} defaultValue={departure.vehicleRegistration} placeholder="GR-1234-25" className={inputClass} /></Field>
              <Field label="Operations lead">
                <select name="operationsLeadId" defaultValue={departure.operationsLeadId ?? ""} className={inputClass}>
                  <option value="">Not assigned</option>
                  {operators.map((operator) => <option key={operator.id} value={operator.id}>{operator.fullName}</option>)}
                </select>
              </Field>
              <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-700 sm:col-span-2">
                <input type="checkbox" name="driverVerified" value="true" defaultChecked={departure.driverVerified} className="mt-0.5 h-4 w-4 accent-emerald-600" />
                <span><span className="font-semibold text-slate-900">Driver checked by our team</span><br /><span className="text-slate-500">Tick only after you&apos;ve checked their ID, licence and vehicle papers for this trip.</span></span>
              </label>
            </FormGroup>

            <FormGroup title="Briefing">
              <div className="sm:col-span-2"><Field label="Notes for the team"><textarea name="operationsNotes" rows={3} maxLength={3000} defaultValue={departure.operationsNotes} placeholder="Timings, stops, who brings the first-aid kit…" className={inputClass + " h-auto py-2.5"} /></Field></div>
            </FormGroup>

            {state.message && <p aria-live="polite" className={"rounded-lg px-3 py-2 text-sm " + (state.success ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800")}>{state.message}</p>}
            <button type="submit" disabled={pending || readOnly} className={primaryButton + " w-full sm:w-auto"}>
              {readOnly ? "Preview: saving is off" : pending ? "Saving…" : "Save changes"}
            </button>
          </form>

          <div className="space-y-4">
            <section className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">Readiness checklist</h3>
                <span className="text-xs font-semibold tabular-nums text-slate-500">{done}/{total}</span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full transition-all ${percent === 100 ? "bg-emerald-500" : "bg-brand-orange-500"}`} style={{ width: percent + "%" }} /></div>
              <p className="mt-2 text-xs text-slate-500">Everything must be ticked before the stage can be set to Ready.</p>
              <div className="mt-2 space-y-0.5">
                {departure.checklist.map((item) => <ChecklistItem key={item.id} departureId={departure.id} item={item} readOnly={readOnly} />)}
              </div>
            </section>
            <section className="rounded-2xl border border-slate-200 bg-white p-4">
              <h3 className="text-sm font-semibold text-slate-900">Travellers <span className="font-normal text-slate-400">· {travellersOn(departure)}</span></h3>
              <ul className="mt-3 divide-y divide-slate-100">
                {departure.bookings.length ? departure.bookings.map((booking) => (
                  <li key={booking.id} className="flex items-center justify-between gap-2 py-2">
                    <span className="min-w-0"><span className="block truncate text-sm font-medium text-slate-800">{booking.travellerName}</span><span className="block text-xs text-slate-500">{booking.reference} · {booking.travellers} traveller{booking.travellers === 1 ? "" : "s"}</span></span>
                    <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">{human(booking.paymentStatus)}</span>
                  </li>
                )) : <li className="py-3 text-sm text-slate-500">No bookings linked to this departure.</li>}
              </ul>
            </section>
          </div>
        </div>
      )}
    </article>
  );
}

function FormGroup({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <fieldset className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <legend className="text-sm font-semibold text-slate-900">{title}</legend>
        {action}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block"><span className="mb-1 block text-xs font-medium text-slate-600">{label}</span>{children}</label>;
}

const inputClass = "h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-brand-blue-500 focus:ring-2 focus:ring-brand-blue-100";
const primaryButton = "inline-flex h-10 items-center justify-center rounded-lg bg-brand-blue-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-blue-700 disabled:opacity-60";

/** One checklist tick, with its own saving state and error message. */
function ChecklistItem({ departureId, item, readOnly }: { departureId: string; item: { id: string; label: string; isComplete: boolean }; readOnly: boolean }) {
  const [state, formAction, pending] = useActionState(setTripDepartureChecklistItem, initialState);
  return (
    <form action={formAction}>
      <input type="hidden" name="departureId" value={departureId} />
      <input type="hidden" name="itemId" value={item.id} />
      <input type="hidden" name="isComplete" value={item.isComplete ? "false" : "true"} />
      <button type="submit" disabled={readOnly || pending} aria-pressed={item.isComplete}
        className="flex w-full items-start gap-2.5 rounded-lg px-2 py-2 text-left transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-70">
        <span className={"mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-md border transition-colors " + (item.isComplete ? "border-emerald-600 bg-emerald-600 text-white" : "border-slate-300 bg-white")}>{item.isComplete ? <Check className="h-3 w-3" strokeWidth={3} /> : null}</span>
        <span className={"text-sm " + (item.isComplete ? "text-slate-400 line-through" : "text-slate-700")}>
          {item.label}
          {pending ? <span className="ml-2 text-xs text-slate-400">Saving…</span> : null}
        </span>
      </button>
      {!pending && !state.success && state.message ? <p role="alert" className="px-2 pb-1 text-xs text-red-700">{state.message}</p> : null}
    </form>
  );
}
