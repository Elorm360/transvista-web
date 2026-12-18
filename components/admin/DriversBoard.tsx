"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Bus, Car, CarFront, CheckCircle2, Clock, MapPin, Phone, Search, Smartphone, UserCheck, X, XCircle } from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import { reviewDriverApplication } from "@/app/actions/drivers";
import { unwrapActionResult } from "@/lib/actions/result";
import type { DriverRecord } from "@/lib/dashboard/getDrivers";
import { whatsappDigits } from "@/lib/whatsapp";
import { TestBadge } from "@/components/admin/ui";
import { cn } from "@/lib/utils";

type View = "all" | "online" | "approved" | "pending" | "rejected";
type Status = DriverRecord["status"];

const vehicleLabel: Record<string, string> = {
  saloon: "Saloon", sedan: "Business sedan", luxury: "Luxury sedan", suv: "SUV", minibus: "Minibus", bus: "Coach",
};
const serviceLabel: Record<string, string> = {
  airport_transfer: "Airport transfers", city_tour: "City rides and tours", intercity: "Intercity",
};
/** Fleet groups, so it's clear at a glance whether a group trip can be covered. */
const FLEET: Array<{ label: string; types: string[]; icon: typeof Car; hint: string }> = [
  { label: "Cars", types: ["saloon", "sedan", "luxury"], icon: Car, hint: "Airport and small groups" },
  { label: "SUVs", types: ["suv"], icon: CarFront, hint: "Families, rough roads" },
  { label: "Minibuses", types: ["minibus"], icon: Bus, hint: "Group day trips" },
  { label: "Coaches", types: ["bus"], icon: Bus, hint: "Large groups" },
];
const STATUS_STYLE: Record<Status, { pill: string; label: string }> = {
  pending: { pill: "bg-brand-orange-50 text-brand-orange-800 ring-brand-orange-200", label: "Waiting for review" },
  approved: { pill: "bg-emerald-50 text-emerald-800 ring-emerald-200", label: "Approved" },
  rejected: { pill: "bg-slate-100 text-slate-600 ring-slate-200", label: "Not approved" },
};

const primaryButton = "inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-brand-blue-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-blue-700 disabled:cursor-not-allowed disabled:opacity-60";
const contactButton = "inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50";

function ago(iso: string | null, now: number) {
  if (!iso) return "never";
  const minutes = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? "yesterday" : days < 14 ? `${days} days ago` : formatDate(iso);
}
function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}
const initials = (name: string) => name.split(/\s+/).filter(Boolean).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
const vehicle = (d: DriverRecord) => `${vehicleLabel[d.vehicleType] ?? d.vehicleType} · ${d.seatCount} seats`;

export default function DriversBoard({ drivers, now }: { drivers: DriverRecord[]; now: number }) {
  const router = useRouter();
  const approved = drivers.filter((d) => d.status === "approved");
  const online = approved.filter((d) => d.online);
  const pending = drivers.filter((d) => d.status === "pending").sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const rejected = drivers.filter((d) => d.status === "rejected");
  const [view, setView] = useState<View>(pending.length ? "pending" : "all");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const close = useCallback(() => setOpenId(null), []);

  // Online status changes minute to minute: refresh while the page is open.
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [router]);

  const lists: Record<View, DriverRecord[]> = { all: drivers, online, approved, pending, rejected };
  const shown = lists[view]
    .filter((d) => {
      if (!query) return true;
      const haystack = [d.fullName, d.phone, d.vehiclePlate, d.operatingArea, d.email].filter(Boolean).join(" ").toLowerCase();
      return haystack.includes(query.toLowerCase());
    })
    // Applications oldest first (they're waiting); otherwise online first, then by name.
    .sort((a, b) => view === "pending" ? a.createdAt.localeCompare(b.createdAt) : Number(b.online) - Number(a.online) || a.fullName.localeCompare(b.fullName));
  const open = drivers.find((d) => d.applicationId === openId) ?? null;

  const fleet = FLEET.map((f) => {
    const ofType = approved.filter((d) => f.types.includes(d.vehicleType) && !d.isTest);
    return { ...f, count: ofType.length, seats: ofType.reduce((sum, d) => sum + d.seatCount, 0) };
  });
  const realApproved = approved.filter((d) => !d.isTest);
  const totalSeats = fleet.reduce((sum, f) => sum + f.seats, 0);

  return (
    <div className="space-y-6">
      <section aria-label="Driver stages" className="rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
        <div className="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-5">
          <StageButton active={view === "all"} onClick={() => setView("all")} label="All drivers" count={drivers.length} hint="Every status" />
          <StageButton active={view === "online"} onClick={() => setView("online")} dot="bg-emerald-500" label="Online now" count={online.length} hint="Sharing a live location" />
          <StageButton active={view === "pending"} onClick={() => setView("pending")} dot="bg-brand-orange-500" label="Applications" count={pending.length} hint="Waiting for review" warn={pending.length > 0} />
          <StageButton active={view === "approved"} onClick={() => setView("approved")} dot="bg-brand-blue-500" label="Approved" count={approved.length} hint="Can go online" />
          <StageButton active={view === "rejected"} onClick={() => setView("rejected")} dot="bg-slate-400" label="Not approved" count={rejected.length} hint="Told why in the app" muted />
        </div>
      </section>

      {pending.length > 0 && (
        <section className="flex flex-col gap-3 rounded-2xl border border-brand-orange-200 bg-brand-orange-50/60 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-brand-orange-600 shadow-sm"><UserCheck className="h-5 w-5" aria-hidden="true" /></span>
            <div>
              <p className="text-sm font-semibold text-slate-900">{pending.length} driver {pending.length === 1 ? "application is" : "applications are"} waiting for review</p>
              <p className="mt-0.5 text-sm text-slate-600">The oldest, from {pending[0].fullName}, came in {ago(pending[0].createdAt, now)}. Call them and check the vehicle before approving.</p>
            </div>
          </div>
          <button type="button" onClick={() => setOpenId(pending[0].applicationId)} className={primaryButton + " shrink-0"}>Review {pending.length === 1 ? "it" : "the oldest"}</button>
        </section>
      )}

      <section aria-label="Approved fleet" className="space-y-2">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-sm font-semibold text-slate-900">Approved fleet</h2>
          <p className="text-xs text-slate-500">{realApproved.length} {realApproved.length === 1 ? "driver" : "drivers"} · {totalSeats} seats{approved.length > realApproved.length ? " · test accounts not counted" : ""}</p>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {fleet.map((f) => (
            <div key={f.label} className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
              <span className="flex items-center gap-2 text-sm font-medium text-slate-700"><f.icon className="h-4 w-4 text-slate-400" aria-hidden="true" />{f.label}</span>
              <span className="mt-2 block text-2xl font-semibold tabular-nums text-slate-900">{f.count}<span className="ml-1 text-xs font-normal text-slate-500">{f.count ? `· ${f.seats} seats` : "approved"}</span></span>
              <span className={cn("mt-0.5 block text-xs", f.count ? "text-slate-500" : "text-amber-700")}>{f.count ? f.hint : "None yet"}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <label className="relative block">
          <span className="sr-only">Search drivers</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, phone, plate or area"
            className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-brand-blue-500 focus:ring-2 focus:ring-brand-blue-100" />
        </label>

        {shown.length === 0 ? (
          drivers.length === 0 ? <GettingStarted /> : (
            <div className="rounded-2xl border border-dashed border-slate-300 px-5 py-10 text-center">
              <Car className="mx-auto h-7 w-7 text-slate-300" aria-hidden="true" />
              <p className="mt-2 text-sm font-semibold text-slate-800">
                {query ? "No drivers match" : view === "online" ? "No drivers online right now" : view === "pending" ? "No applications waiting" : "Nobody here"}
              </p>
              <p className="mt-1 text-sm text-slate-500">
                {query ? "Try another name, phone or plate." : view === "online" ? "Approved drivers show here while they're online in the TransVista Driver app." : "Try another status."}
              </p>
            </div>
          )
        ) : (
          <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            {shown.map((d) => (
              <li key={d.applicationId} className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-slate-50 sm:gap-4 sm:px-5">
                <Avatar driver={d} />
                <button type="button" onClick={() => setOpenId(d.applicationId)} className="min-w-0 flex-1 text-left">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="truncate font-semibold text-slate-900">{d.fullName}</span>
                    {d.isTest && <TestBadge />}
                    <StatusPill driver={d} />
                  </span>
                  <span className="mt-0.5 block truncate text-sm text-slate-500">{vehicle(d)} · {d.vehiclePlate} · {d.operatingArea}</span>
                </button>
                <span className="hidden w-32 shrink-0 text-right text-xs text-slate-500 md:block">
                  {d.status === "pending" ? <>Applied<br />{ago(d.createdAt, now)}</>
                    : d.status === "approved" ? <>{d.online ? <span className="font-medium text-emerald-700">Online</span> : "Last seen"}<br />{d.online ? `since ${ago(d.onlineSince, now)}` : ago(d.locationAt, now)}</>
                    : <>Reviewed<br />{d.reviewedAt ? ago(d.reviewedAt, now) : "—"}</>}
                </span>
                <span className="flex shrink-0 items-center gap-1">
                  <a href={`https://wa.me/${whatsappDigits(d.phone)}`} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${d.fullName}`} className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-white hover:text-[#1da851]"><FaWhatsapp className="h-4 w-4" /></a>
                  <a href={`tel:${d.phone.replace(/\s/g, "")}`} aria-label={`Call ${d.fullName}`} className="hidden h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-white hover:text-slate-900 sm:flex"><Phone className="h-4 w-4" /></a>
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs leading-5 text-slate-500">
          A driver counts as online while their phone has sent a location in the last 2 minutes. Locations are shared only while they&apos;re online. This page refreshes every 30 seconds.
        </p>
      </section>

      {open && <Sheet onClose={close} title={open.fullName} eyebrow={STATUS_STYLE[open.status].label}><DriverDetail key={open.applicationId} driver={open} now={now} onDone={close} /></Sheet>}
    </div>
  );
}

function Avatar({ driver, size = "md" }: { driver: DriverRecord; size?: "md" | "lg" }) {
  return (
    <span className={cn("relative flex shrink-0 items-center justify-center rounded-full bg-brand-blue-50 font-semibold text-brand-blue-800", size === "lg" ? "h-12 w-12 text-base" : "h-10 w-10 text-sm")}>
      {initials(driver.fullName)}
      {driver.status === "approved" && <span className={cn("absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full ring-2 ring-white", driver.online ? "bg-emerald-500" : "bg-slate-300")} aria-hidden="true" />}
    </span>
  );
}

function StatusPill({ driver }: { driver: DriverRecord }) {
  if (driver.status === "approved" && driver.online) {
    return <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800 ring-1 ring-inset ring-emerald-200"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" aria-hidden="true" />Online</span>;
  }
  const style = STATUS_STYLE[driver.status];
  return <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset", style.pill)}>{driver.status === "pending" ? "New application" : style.label}</span>;
}

function StageButton({ active, onClick, label, count, hint, dot, muted, warn }: {
  active: boolean; onClick: () => void; label: string; count: number; hint: string; dot?: string; muted?: boolean; warn?: boolean;
}) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={cn("rounded-xl px-4 py-3 text-left transition-colors", active ? "bg-slate-900 text-white" : "hover:bg-slate-50", muted && !active && "opacity-80")}>
      <span className={cn("flex items-center gap-2 text-xs font-semibold uppercase tracking-wider", active ? "text-white/70" : "text-slate-500")}>
        {dot && <span className={cn("h-2 w-2 rounded-full", dot)} aria-hidden="true" />}{label}
      </span>
      <span className={cn("mt-1 block text-2xl font-semibold tabular-nums", warn && !active && "text-brand-orange-700")}>{count}</span>
      <span className={cn("block truncate text-xs", active ? "text-white/70" : "text-slate-500")}>{hint}</span>
    </button>
  );
}

function GettingStarted() {
  const steps = [
    { icon: Smartphone, title: "Driver applies in the app", text: "In TransVista Driver, or from Profile in the Traveller app. They give their vehicle, plate, seats and area." },
    { icon: Phone, title: "You call and check", text: "Their application shows here. Call them, see the vehicle and papers, then approve or say why not." },
    { icon: MapPin, title: "They go online", text: "Approved drivers can go online. You'll see them live here, and they show up in Departures under “Fill from an approved driver”." },
  ];
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <p className="text-sm font-semibold text-slate-900">No drivers yet. Here&apos;s how they join</p>
      <ol className="mt-4 grid gap-4 sm:grid-cols-3">
        {steps.map((s, i) => (
          <li key={s.title} className="rounded-xl bg-slate-50 p-4">
            <span className="flex items-center gap-2 text-sm font-semibold text-slate-900"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-xs text-slate-600 ring-1 ring-slate-200">{i + 1}</span>{s.title}</span>
            <p className="mt-2 text-sm leading-6 text-slate-600">{s.text}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Sheet({ title, eyebrow, onClose, children }: { title: string; eyebrow: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = overflow; };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-slate-950/40 backdrop-blur-[2px]" />
      <div className="relative flex h-full w-full max-w-xl flex-col bg-slate-50 shadow-2xl">
        <header className="flex items-start justify-between gap-4 border-b border-slate-200 bg-white px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{eyebrow}</p>
            <h2 className="mt-0.5 truncate text-lg font-semibold text-slate-900">{title}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"><X className="h-5 w-5" /></button>
        </header>
        <div className="flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

function DriverDetail({ driver, now, onDone }: { driver: DriverRecord; now: number; onDone: () => void }) {
  const router = useRouter();
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function decide(decision: "approved" | "rejected") {
    setBusy(true);
    setError(null);
    try {
      unwrapActionResult(await reviewDriverApplication(driver.applicationId, decision, decision === "rejected" ? note : ""));
      onDone();
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <Avatar driver={driver} size="lg" />
          <div className="min-w-0">
            <p className="font-semibold text-slate-900">{driver.fullName}{driver.isTest && <TestBadge />}</p>
            <p className="mt-0.5 flex items-center gap-1 text-sm text-slate-500"><MapPin className="h-3.5 w-3.5" aria-hidden="true" />{driver.operatingArea}</p>
            <div className="mt-2"><StatusPill driver={driver} /></div>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <a href={`https://wa.me/${whatsappDigits(driver.phone)}`} target="_blank" rel="noopener noreferrer" className={contactButton}><FaWhatsapp className="h-4 w-4 text-[#25D366]" aria-hidden="true" />WhatsApp</a>
          <a href={`tel:${driver.phone.replace(/\s/g, "")}`} className={contactButton}><Phone className="h-4 w-4" aria-hidden="true" />{driver.phone}</a>
        </div>
      </section>

      {driver.status === "pending" && (
        <section className="rounded-2xl border border-brand-orange-200 bg-white p-4 sm:p-5">
          <h3 className="text-sm font-semibold text-slate-900">Review this application</h3>
          <ul className="mt-2 space-y-1.5 text-sm text-slate-600">
            {["Call them and confirm their name and area", "See the vehicle: plate, seats and condition", "Check their driving licence and the vehicle's papers"].map((item) => (
              <li key={item} className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" aria-hidden="true" />{item}</li>
            ))}
          </ul>
          {error && <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          {!rejecting ? (
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" disabled={busy} onClick={() => decide("approved")} className={primaryButton}><CheckCircle2 className="h-4 w-4" aria-hidden="true" />{busy ? "Saving…" : "Approve driver"}</button>
              <button type="button" disabled={busy} onClick={() => setRejecting(true)} className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-red-700 transition-colors hover:bg-red-50"><XCircle className="h-4 w-4" aria-hidden="true" />Don&apos;t approve</button>
            </div>
          ) : (
            <div className="mt-4 space-y-3 rounded-xl bg-slate-50 p-3">
              <label className="block text-xs font-medium text-slate-600">Reason. The driver sees this in the app
                <textarea rows={3} value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} autoFocus placeholder="The vehicle has fewer seats than we need for group trips."
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-brand-blue-500 focus:ring-2 focus:ring-brand-blue-100" />
              </label>
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={busy || note.trim().length < 3} onClick={() => decide("rejected")} className="inline-flex h-9 items-center rounded-lg bg-red-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50">{busy ? "Saving…" : "Confirm: not approved"}</button>
                <button type="button" onClick={() => { setRejecting(false); setNote(""); }} className="inline-flex h-9 items-center rounded-lg px-3 text-sm font-medium text-slate-600 hover:bg-white">Cancel</button>
              </div>
            </div>
          )}
        </section>
      )}

      {driver.status === "approved" && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <h3 className="text-sm font-semibold text-slate-900">Live status</h3>
          <p className="mt-2 flex items-center gap-2 text-sm text-slate-700">
            <span className={cn("h-2 w-2 rounded-full", driver.online ? "bg-emerald-500" : "bg-slate-300")} aria-hidden="true" />
            {driver.online ? `Online since ${ago(driver.onlineSince, now)}` : `Offline · last seen ${ago(driver.locationAt, now)}`}
          </p>
          {driver.latitude != null && driver.longitude != null ? (
            <a href={`https://www.google.com/maps?q=${driver.latitude},${driver.longitude}`} target="_blank" rel="noopener noreferrer" className={contactButton + " mt-3"}>
              <MapPin className="h-4 w-4" aria-hidden="true" />{driver.online ? "See on the map" : "Last known location"}
            </a>
          ) : <p className="mt-1 text-xs text-slate-500">No location shared yet. It appears once they go online.</p>}
        </section>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        <h3 className="text-sm font-semibold text-slate-900">Vehicle and work</h3>
        <dl className="mt-3 divide-y divide-slate-100 text-sm">
          <Row label="Vehicle">{vehicleLabel[driver.vehicleType] ?? driver.vehicleType}</Row>
          <Row label="Plate">{driver.vehiclePlate}</Row>
          <Row label="Seats">{driver.seatCount}</Row>
          <Row label="Work">{serviceLabel[driver.serviceType] ?? driver.serviceType}</Row>
          <Row label="Area">{driver.operatingArea}</Row>
          {driver.email && <Row label="Email"><span className="break-all">{driver.email}</span></Row>}
          <Row label="Applied"><span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />{formatDate(driver.createdAt)}</span></Row>
          {driver.reviewedAt && <Row label="Reviewed">{formatDate(driver.reviewedAt)}</Row>}
          {driver.reviewNote && <Row label="Note to driver">{driver.reviewNote}</Row>}
        </dl>
      </section>
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return <div className="grid grid-cols-[minmax(0,140px)_1fr] gap-3 py-2"><dt className="text-slate-500">{label}</dt><dd className="text-slate-900">{children}</dd></div>;
}
