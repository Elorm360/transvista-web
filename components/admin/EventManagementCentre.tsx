"use client";

import { useActionState, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, CalendarDays, Check, ImageOff, MapPin, Pencil, Plus, Star, Users, X } from "lucide-react";
import { createTravelEvent, updateTravelEvent, type TravelEventActionState } from "@/app/actions/travel-events";

type EventRecord = {
  id: string;
  slug: string;
  title: string;
  region: string;
  summary: string;
  description: string | null;
  start_date: string;
  end_date: string | null;
  registration_deadline: string | null;
  price_amount: number | string;
  currency: string;
  capacity: number | null;
  pickup_location: string | null;
  image_path: string | null;
  image_alt: string | null;
  inclusions: string[];
  itinerary: Array<{ title: string; detail: string }>;
  status: string;
  featured: boolean;
};

/** Real figures for one event. travellers is null when this role can't see bookings. */
export type EventStats = { travellers: number | null; reviews: number | null; rating: number | null };

const initialState: TravelEventActionState = { success: false, message: "" };
const TZ = "Africa/Accra";
const todayIso = () => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
const daysUntil = (value: string) => Math.round((Date.parse(value + "T00:00:00Z") - Date.parse(todayIso() + "T00:00:00Z")) / 86_400_000);

function dateLabel(value: string | null, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) {
  if (!value) return "Not set";
  return new Date(value + "T12:00:00").toLocaleDateString("en-GB", opts);
}
function dateRange(start: string, end: string | null) {
  if (!end || end === start) return dateLabel(start, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  return `${dateLabel(start, { day: "numeric", month: "short" })} – ${dateLabel(end)}`;
}
function money(value: number | string, currency: string) {
  return new Intl.NumberFormat("en-GH", { style: "currency", currency, maximumFractionDigits: Number(value) % 1 ? 2 : 0 }).format(Number(value));
}

const STATUS: Record<string, { label: string; tone: string; dot: string }> = {
  draft: { label: "Draft", tone: "bg-white/95 text-slate-700", dot: "bg-slate-400" },
  published: { label: "On sale", tone: "bg-white/95 text-emerald-800", dot: "bg-emerald-500" },
  registration_closed: { label: "Registration closed", tone: "bg-white/95 text-amber-800", dot: "bg-amber-500" },
  completed: { label: "Completed", tone: "bg-white/95 text-slate-700", dot: "bg-brand-blue-500" },
  cancelled: { label: "Cancelled", tone: "bg-white/95 text-red-700", dot: "bg-red-500" },
};

type Filter = "all" | "upcoming" | "draft" | "past";
const isPast = (e: EventRecord) => e.status === "completed" || e.status === "cancelled" || daysUntil(e.end_date ?? e.start_date) < 0;

export default function EventManagementCentre({ events, stats, images, readOnly }: {
  events: EventRecord[];
  stats: Record<string, EventStats>;
  images: { path: string; label: string }[];
  readOnly: boolean;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [editing, setEditing] = useState<EventRecord | "new" | null>(null);
  const closeSheet = useCallback(() => setEditing(null), []);

  const groups = useMemo(() => {
    const upcoming = events.filter((e) => !isPast(e) && e.status !== "draft").sort((a, b) => a.start_date.localeCompare(b.start_date));
    const drafts = events.filter((e) => e.status === "draft" && !isPast(e)).sort((a, b) => a.start_date.localeCompare(b.start_date));
    const past = events.filter(isPast).sort((a, b) => b.start_date.localeCompare(a.start_date));
    return { upcoming, drafts, past };
  }, [events]);
  const onSale = groups.upcoming.filter((e) => e.status === "published");
  const shown = filter === "upcoming" ? groups.upcoming : filter === "draft" ? groups.drafts : filter === "past" ? groups.past : [...groups.upcoming, ...groups.drafts, ...groups.past];

  const tabs: [Filter, string, number][] = [["all", "All", events.length], ["upcoming", "Upcoming", groups.upcoming.length], ["draft", "Drafts", groups.drafts.length], ["past", "Past", groups.past.length]];

  return (
    <div className="space-y-6">
      {readOnly && <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">This preview shares live data, so it&apos;s read-only. You can look around, but saving is turned off.</div>}

      {/* Nothing on sale is the one thing worth flagging on this page. */}
      {onSale.length === 0 && (
        <section className="flex flex-col gap-4 rounded-2xl border border-brand-orange-200 bg-brand-orange-50/60 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-brand-orange-600 shadow-sm"><CalendarDays className="h-5 w-5" aria-hidden="true" /></span>
            <div>
              <p className="text-sm font-semibold text-slate-900">No trip is on sale right now</p>
              <p className="mt-0.5 text-sm text-slate-600">{groups.drafts.length ? `You have ${groups.drafts.length} draft${groups.drafts.length === 1 ? "" : "s"}. Publish one once the date, price and partners are confirmed.` : "The website's Trips page has nothing to book. Start the next trip as a draft."}</p>
            </div>
          </div>
          {groups.drafts[0] && <button type="button" onClick={() => setEditing(groups.drafts[0])} className={primaryButton + " shrink-0"}><Pencil className="h-4 w-4" aria-hidden="true" />Open draft</button>}
        </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Filter events" className="inline-flex flex-wrap rounded-full border border-slate-200 bg-white p-1">
          {tabs.map(([value, label, count]) => (
            <button key={value} type="button" role="tab" aria-selected={filter === value} onClick={() => setFilter(value)}
              className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${filter === value ? "bg-slate-900 text-white" : "text-slate-600 hover:text-slate-900"}`}>
              {label} <span className={`tabular-nums ${filter === value ? "text-white/70" : "text-slate-400"}`}>{count}</span>
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setEditing("new")} disabled={readOnly} className={primaryButton}><Plus className="h-4 w-4" aria-hidden="true" />New event</button>
      </div>

      {shown.length ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((event) => <EventCard key={event.id} event={event} stats={stats[event.slug]} onEdit={() => setEditing(event)} />)}
        </div>
      ) : (
        <p className="rounded-2xl border border-dashed border-slate-300 px-5 py-10 text-center text-sm text-slate-500">
          {filter === "draft" ? "No drafts. Use New event to start planning the next trip." : filter === "upcoming" ? "No upcoming trips are published yet." : filter === "past" ? "No past trips yet." : "No events yet. Use New event to add your first trip."}
        </p>
      )}

      {editing && (
        <EventSheet key={editing === "new" ? "new" : editing.id} event={editing === "new" ? undefined : editing} images={images} readOnly={readOnly} onClose={closeSheet} />
      )}
    </div>
  );
}

function EventCard({ event, stats, onEdit }: { event: EventRecord; stats?: EventStats; onEdit: () => void }) {
  const status = STATUS[event.status] ?? STATUS.draft;
  const past = isPast(event);
  const days = daysUntil(event.start_date);
  const travellers = stats?.travellers ?? null;
  const capacity = event.capacity ?? null;
  const deadlineDays = event.registration_deadline ? daysUntil(event.registration_deadline) : null;
  const publicHref = event.status === "completed" ? "/past-events/" + event.slug : event.status === "published" || event.status === "registration_closed" ? "/trips/" + event.slug : null;

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md">
      <div className="relative aspect-[16/9] bg-slate-100">
        {event.image_path ? (
          <Image src={event.image_path} alt={event.image_alt ?? ""} fill sizes="(min-width:1280px) 400px, (min-width:640px) 50vw, 100vw" className={`object-cover ${past ? "saturate-[.85]" : ""}`} />
        ) : (
          <button type="button" onClick={onEdit} className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-slate-400 transition-colors hover:text-slate-600">
            <ImageOff className="h-6 w-6" aria-hidden="true" />
            <span className="text-xs font-medium">No photo yet · add one</span>
          </button>
        )}
        <span className={`absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold shadow-sm ${status.tone}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${status.dot}`} aria-hidden="true" />{status.label}
        </span>
        {event.featured && <span className="absolute right-3 top-3 rounded-full bg-brand-orange-500 px-2.5 py-1 text-xs font-semibold text-white shadow-sm">Featured</span>}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          {dateRange(event.start_date, event.end_date)}
          {!past && days >= 0 && <span className="ml-1.5 normal-case tracking-normal text-brand-orange-700">· {days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`}</span>}
        </p>
        <h3 className="mt-1.5 text-base font-semibold leading-snug text-slate-900">{event.title}</h3>
        <p className="mt-1 flex items-center gap-1 text-sm text-slate-500"><MapPin className="h-3.5 w-3.5" aria-hidden="true" />{event.region}<span className="mx-1 text-slate-300">·</span>{money(event.price_amount, event.currency)} pp</p>

        <div className="mt-4 border-t border-slate-100 pt-4">
          {event.status === "draft" ? (
            <p className="text-sm text-slate-500">Draft: not open for bookings yet{capacity ? ` · ${capacity} seats planned` : ""}</p>
          ) : past ? (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
              {travellers !== null && <span className="inline-flex items-center gap-1.5 text-slate-700"><Users className="h-4 w-4 text-slate-400" aria-hidden="true" />{travellers} travelled</span>}
              {stats?.reviews ? (
                <Link href="/admin/event-feedback" className="inline-flex items-center gap-1.5 text-slate-700 hover:underline">
                  <Star className="h-4 w-4 fill-amber-400 text-amber-400" aria-hidden="true" />{stats.rating?.toFixed(1)} <span className="text-slate-500">from {stats.reviews} review{stats.reviews === 1 ? "" : "s"}</span>
                </Link>
              ) : stats?.reviews === 0 ? <span className="text-slate-500">No reviews yet</span> : null}
            </div>
          ) : capacity && travellers !== null ? (
            <div>
              <div className="flex items-baseline justify-between text-sm"><span className="font-medium text-slate-900">{travellers} of {capacity} seats booked</span><span className="text-xs text-slate-500">{Math.max(capacity - travellers, 0)} left</span></div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand-orange-500" style={{ width: Math.min(100, (travellers / capacity) * 100) + "%" }} /></div>
            </div>
          ) : (
            <p className="text-sm text-slate-700">{travellers !== null ? <><span className="font-medium">{travellers}</span> traveller{travellers === 1 ? "" : "s"} booked</> : "Bookings are in Requests"}{!capacity && <span className="text-slate-500"> · no seat limit set</span>}</p>
          )}
          {!past && deadlineDays !== null && <p className={`mt-2 text-xs ${deadlineDays < 0 ? "text-red-700" : deadlineDays <= 7 ? "text-amber-700" : "text-slate-500"}`}>{deadlineDays < 0 ? "Registration deadline has passed" : `Registration closes ${dateLabel(event.registration_deadline, { day: "numeric", month: "short" })}`}</p>}
        </div>

        <div className="mt-auto flex items-center gap-2 pt-5">
          <button type="button" onClick={onEdit} className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"><Pencil className="h-3.5 w-3.5" aria-hidden="true" />Edit</button>
          {publicHref ? (
            <a href={publicHref} target="_blank" rel="noreferrer" className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg text-sm font-medium text-brand-blue-700 transition-colors hover:bg-brand-blue-50">View on website<ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" /></a>
          ) : <span className="flex-1 text-center text-xs text-slate-400">Not on the website</span>}
        </div>
      </div>
    </article>
  );
}

/** Side panel for creating or editing an event. */
function EventSheet({ event, images, readOnly, onClose }: { event?: EventRecord; images: { path: string; label: string }[]; readOnly: boolean; onClose: () => void }) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(event ? updateTravelEvent : createTravelEvent, initialState);
  const [image, setImage] = useState(event?.image_path ?? "");
  const [imageAlt, setImageAlt] = useState(event?.image_alt ?? "");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = overflow; };
  }, [onClose]);

  useEffect(() => {
    if (!state.success) return;
    router.refresh();
    if (!event) onClose();
  }, [state, router, event, onClose]);

  const itineraryText = event?.itinerary?.map((stop) => stop.title + " | " + stop.detail).join("\n") ?? "";
  const options = image && !images.some((i) => i.path === image) ? [{ path: image, label: "Current photo" }, ...images] : images;
  const pick = (path: string, label: string) => { setImage(path); if (!imageAlt || images.some((i) => i.label === imageAlt)) setImageAlt(label); };

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-labelledby="event-sheet-title">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-slate-950/40 backdrop-blur-[2px]" />
      <form action={formAction} className="relative flex h-full w-full max-w-2xl flex-col bg-slate-50 shadow-2xl">
        <header className="flex items-start justify-between gap-4 border-b border-slate-200 bg-white px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{event ? "Edit event" : "New event"}</p>
            <h2 id="event-sheet-title" className="mt-0.5 truncate text-lg font-semibold text-slate-900">{event?.title ?? "Plan the next trip"}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"><X className="h-5 w-5" /></button>
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-6">
          {event && <><input type="hidden" name="eventId" value={event.id} /><input type="hidden" name="slug" value={event.slug} /></>}

          <Group title="The trip">
            <div className="sm:col-span-2"><Field label="Name" name="title" required defaultValue={event?.title} placeholder="Volta Region Weekend" /></div>
            <Field label="Region" name="region" required defaultValue={event?.region} placeholder="Volta Region" />
            <Field label="Pickup point" name="pickupLocation" defaultValue={event?.pickup_location ?? ""} placeholder="Accra Mall, main entrance" />
            {!event && <div className="sm:col-span-2"><Field label="Web address (optional)" name="slug" placeholder="Made from the name if left blank" hint="transvistaafrica.com/trips/…" /></div>}
          </Group>

          <Group title="Dates and price">
            <Field label="Starts" name="startDate" type="date" required defaultValue={event?.start_date} />
            <Field label="Ends" name="endDate" type="date" defaultValue={event?.end_date ?? ""} hint="Leave blank for a day trip" />
            <Field label="Registration closes" name="registrationDeadline" type="date" defaultValue={event?.registration_deadline ?? ""} />
            <Field label="Seats" name="capacity" type="number" min="1" step="1" defaultValue={event?.capacity ? String(event.capacity) : ""} placeholder="No limit" />
            <Field label="Price per person" name="priceAmount" type="number" min="0" step="0.01" required defaultValue={String(event?.price_amount ?? "")} placeholder="0.00" />
            <label className={labelClass}>Currency
              <select name="currency" defaultValue={event?.currency ?? "GHS"} className={inputClass}><option value="GHS">GHS · Ghana cedi</option><option value="USD">USD · US dollar</option><option value="EUR">EUR · Euro</option><option value="GBP">GBP · Pound sterling</option></select>
            </label>
          </Group>

          <Group title="Photo" note="Only our own photos are listed.">
            <input type="hidden" name="imagePath" value={image} />
            <div className="grid grid-cols-3 gap-2 sm:col-span-2 sm:grid-cols-4">
              <button type="button" onClick={() => setImage("")} aria-pressed={!image} className={`flex aspect-[4/3] flex-col items-center justify-center gap-1 rounded-lg border-2 text-xs text-slate-500 ${!image ? "border-brand-orange-500 bg-white" : "border-dashed border-slate-300 hover:border-slate-400"}`}>
                <ImageOff className="h-4 w-4" aria-hidden="true" />No photo
              </button>
              {options.map((option) => (
                <button key={option.path} type="button" onClick={() => pick(option.path, option.label)} aria-pressed={image === option.path} title={option.label}
                  className={`relative aspect-[4/3] overflow-hidden rounded-lg border-2 ${image === option.path ? "border-brand-orange-500" : "border-transparent hover:border-slate-300"}`}>
                  <Image src={option.path} alt={option.label} fill sizes="160px" className="object-cover" />
                  {image === option.path && <span className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-brand-orange-500 text-white"><Check className="h-3 w-3" strokeWidth={3} /></span>}
                </button>
              ))}
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>Photo description <span className="font-normal text-slate-400">(read out by screen readers)</span>
                <input name="imageAlt" value={imageAlt} onChange={(e) => setImageAlt(e.target.value)} placeholder="What the photo shows" className={inputClass} />
              </label>
            </div>
          </Group>

          <Group title="What travellers read">
            <div className="sm:col-span-2"><Area label="Short summary" name="summary" required minLength={20} maxLength={500} defaultValue={event?.summary ?? ""} placeholder="One or two sentences for the trip card on the website." /></div>
            <div className="sm:col-span-2"><Area label="Full description" name="description" maxLength={5000} defaultValue={event?.description ?? ""} placeholder="The places, the pace, and what to expect on the day." rows={5} /></div>
            <Area label="What's included" hint="One per line" name="inclusions" defaultValue={event?.inclusions?.join("\n") ?? ""} placeholder={"Transport\nLunch\nGuide"} />
            <Area label="Itinerary" hint="One stop per line: place | detail" name="itinerary" defaultValue={itineraryText} placeholder={"Kakum National Park | Canopy walk\nCape Coast Castle | Guided tour"} />
          </Group>

          <Group title="On the website">
            <label className={labelClass}>Status
              <select name="status" defaultValue={event?.status ?? "draft"} className={inputClass}>
                <option value="draft">Draft · only the team sees it</option>
                <option value="published">On sale · open for bookings</option>
                <option value="registration_closed">Registration closed</option>
                <option value="completed">Completed · moves to Past Events</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </label>
            <label className="flex items-center gap-2.5 self-end rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700">
              <input type="checkbox" name="featured" value="true" defaultChecked={event?.featured ?? false} className="h-4 w-4 accent-brand-orange-600" />
              Feature at the top of Trips
            </label>
          </Group>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-5 py-4 sm:px-6">
          <p aria-live="polite" className={`min-w-0 text-sm ${state.message ? (state.success ? "text-emerald-700" : "text-red-700") : "text-slate-500"}`}>
            {state.message || (event ? "Changes go live on the website when you save." : "Saved as you set the status: drafts stay private.")}
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="inline-flex h-10 items-center rounded-lg px-4 text-sm font-medium text-slate-600 hover:bg-slate-100">Cancel</button>
            <button type="submit" disabled={pending || readOnly} className={primaryButton}>{readOnly ? "Saving is off" : pending ? "Saving…" : event ? "Save changes" : "Create event"}</button>
          </div>
        </footer>
      </form>
    </div>
  );
}

function Group({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <fieldset className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <legend className="sr-only">{title}</legend>
      <div className="mb-3 flex items-baseline justify-between gap-2"><h3 className="text-sm font-semibold text-slate-900">{title}</h3>{note && <span className="text-xs text-slate-500">{note}</span>}</div>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

const inputClass = "mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-brand-blue-500 focus:ring-2 focus:ring-brand-blue-100";
const labelClass = "block text-xs font-medium text-slate-600";
const primaryButton = "inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-brand-blue-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-blue-700 disabled:cursor-not-allowed disabled:opacity-60";

function Field({ label, hint, name, defaultValue, placeholder, type = "text", required = false, min, step }: {
  label: string; hint?: string; name: string; defaultValue?: string; placeholder?: string; type?: string; required?: boolean; min?: string; step?: string;
}) {
  return (
    <label className={labelClass}>{label}
      <input name={name} type={type} required={required} min={min} step={step} defaultValue={defaultValue} placeholder={placeholder} className={inputClass} />
      {hint && <span className="mt-1 block text-xs font-normal text-slate-400">{hint}</span>}
    </label>
  );
}

function Area({ label, hint, name, defaultValue, placeholder, required, minLength, maxLength, rows = 3 }: {
  label: string; hint?: string; name: string; defaultValue?: string; placeholder?: string; required?: boolean; minLength?: number; maxLength?: number; rows?: number;
}) {
  return (
    <label className={labelClass}>{label}{hint && <span className="font-normal text-slate-400"> · {hint}</span>}
      <textarea name={name} rows={rows} required={required} minLength={minLength} maxLength={maxLength} defaultValue={defaultValue} placeholder={placeholder}
        className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm leading-6 text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-brand-blue-500 focus:ring-2 focus:ring-brand-blue-100" />
    </label>
  );
}
