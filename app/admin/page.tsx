import Link from "next/link";
import {
  ClipboardList, CreditCard, Users, ChevronRight, CircleAlert, UserRoundPlus, BellRing,
  ArrowRight, CalendarClock, ListChecks, Stamp, CalendarPlus, Megaphone, Handshake, Wallet, MapPin,
  CalendarDays, CheckCircle2, History,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { AdminArea } from "@/lib/auth/permissions";
import { StatusBadge } from "@/components/admin/ui";
import { createClient } from "@/lib/supabase/server";
import { requireAdminArea } from "@/lib/auth/requireAdminArea";
import { loadTravelRequests, type TravelRequestRecord } from "@/lib/dashboard/getTravelRequests";
import YourAccessCard from "@/components/admin/YourAccessCard";
import DestinationSlideshow, { type Slide } from "@/components/admin/DestinationSlideshow";
import { isOverdue } from "@/lib/tasks/shared";
import { attentionReasons, balanceDue, bookingTotals, RESPONSE_WINDOW_MS } from "@/lib/admin/bookingHealth";
import { familyStatusLabel } from "@/lib/family/config";

export const dynamic = "force-dynamic";

const TZ = "Africa/Accra";
const money = (amount: number) => new Intl.NumberFormat("en-GH", { style: "currency", currency: "GHS", maximumFractionDigits: 0 }).format(amount);
const shortDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: TZ });
const longDate = (isoDay: string) => new Date(`${isoDay}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "long", year: "numeric", timeZone: TZ });

type Trip = { slug: string; title: string; region: string | null; start_date: string; capacity: number | null; image_path: string | null; image_alt: string | null; status: string };
type LeadRow = { id: string; full_name: string; interest: string | null; status: string; unsubscribed_at: string | null; created_at: string };
type ActivityRow = { id: number; created_at: string; actor_name: string | null; summary: string };
type TodoItem = { key: string; title: string; detail: string; href: string; icon: LucideIcon; tone: "red" | "orange" | "blue" | "slate" };

/** Our own destination photos for the trip card, the trip's own photo first. */
const DESTINATION_SLIDES: Slide[] = [
  { src: "/images/places/cape-coast-castle-sea-wall-sunset.jpg", caption: "Cape Coast Castle at sunset", position: "50% 55%" },
  { src: "/images/experiences/kakum-canopy-walk-original.jpg", caption: "Kakum canopy walk, Central Region" },
  { src: "/images/places/cape-coast-view-through-castle-window.jpg", caption: "Cape Coast from the castle window", position: "50% 52%" },
  { src: "/images/places/mount-afadjato.jpg", caption: "Mount Afadjato, Volta Region" },
  { src: "/images/places/kakum-canopy-forest-view.jpg", caption: "Kakum National Park", position: "50% 40%" },
  { src: "/images/experiences/cape-coast-heritage-original.jpg", caption: "Cape Coast Castle, Central Region" },
  { src: "/images/places/adomi-bridge.jpg", caption: "Adomi Bridge, Akosombo", position: "50% 45%" },
  { src: "/images/places/cape-coast-church-tower.jpg", caption: "Cape Coast old town", position: "50% 30%" },
  { src: "/images/places/volta-highlands.jpg", caption: "Volta highlands", position: "50% 30%" },
  { src: "/images/experiences/volta-nature-adventure-original.jpg", caption: "Volta nature trails" },
];
function tripSlides(trip: Trip | null): Slide[] {
  if (!trip?.image_path) return DESTINATION_SLIDES;
  return [{ src: trip.image_path, caption: trip.image_alt || trip.title }, ...DESTINATION_SLIDES.filter((s) => s.src !== trip.image_path)];
}

/** One to-do per reason a booking needs attention (rules live in lib/admin/bookingHealth). */
function bookingTodos(records: TravelRequestRecord[], now: Date, showMoney: boolean): TodoItem[] {
  const items: Array<TodoItem & { rank: number; dueAt: string }> = [];
  for (const r of records) {
    const pastWindow = now.getTime() - new Date(r.createdAt).getTime() > RESPONSE_WINDOW_MS;
    const href = `/admin/requests?open=${encodeURIComponent(r.id)}`;
    for (const reason of attentionReasons(r, now)) {
      if (reason === "unassigned") items.push({ key: `${r.id}-assign`, title: `Assign ${r.fullName}'s request`, detail: pastWindow ? `${r.reference} · waiting over 48 hours` : `${r.reference} · ${r.summary}`, href, icon: UserRoundPlus, tone: pastWindow ? "red" : "blue", rank: pastWindow ? 0 : 2, dueAt: r.createdAt });
      else if (reason === "no-response") items.push({ key: `${r.id}-sla`, title: `Reply to ${r.fullName}`, detail: `${r.reference} · no response after 48 hours`, href, icon: BellRing, tone: "red", rank: 0, dueAt: r.createdAt });
      else if (reason === "follow-up-overdue") items.push({ key: `${r.id}-followup`, title: `Follow up with ${r.fullName}`, detail: `${r.reference} · follow-up date has passed`, href, icon: CalendarClock, tone: "red", rank: 0, dueAt: r.followUpAt ?? r.createdAt });
      else if (reason === "payment-overdue") items.push({ key: `${r.id}-payment`, title: `Chase payment from ${r.fullName}`, detail: showMoney ? `${r.reference} · ${r.quoteCurrency ?? "GHS"} ${balanceDue(r).toFixed(2)} still owed` : `${r.reference} · payment deadline passed`, href, icon: CreditCard, tone: "orange", rank: 1, dueAt: r.paymentDueAt ?? r.createdAt });
    }
  }
  items.sort((a, b) => a.rank - b.rank || a.dueAt.localeCompare(b.dueAt));
  return items;
}

export default async function AdminDashboardPage() {
  const { access } = await requireAdminArea("dashboard");
  const has = (area: AdminArea) => access.areas.includes(area);
  const canSeeOperations = has("requests");
  const canSeeCommunity = has("community");
  const canSeePartners = has("departures");
  const canSeeEvents = has("events");
  const canSeeAudit = has("audit");
  // Money figures follow the Payments permission (e.g. the COO and CTO roles don't see them).
  const canSeeMoney = has("payments");
  const supabase = await createClient();
  const now = new Date();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(now); // YYYY-MM-DD

  const [requestsResult, nextTripResult, lastTripResult, leadsResult, partnersResult, activityResult, myTasksResult, approvalsResult] = await Promise.all([
    canSeeOperations ? loadTravelRequests() : Promise.resolve(null),
    supabase.from("travel_events").select("slug,title,region,start_date,capacity,image_path,image_alt,status")
      .gte("start_date", today).in("status", ["published", "registration_closed"]).order("start_date", { ascending: true }).limit(1).maybeSingle(),
    supabase.from("travel_events").select("slug,title,region,start_date,capacity,image_path,image_alt,status")
      .lt("start_date", today).neq("status", "cancelled").neq("status", "draft").order("start_date", { ascending: false }).limit(1).maybeSingle(),
    canSeeCommunity ? supabase.from("leads").select("id,full_name,interest,status,unsubscribed_at,created_at").order("created_at", { ascending: false }) : Promise.resolve(null),
    canSeePartners ? supabase.from("partner_applications").select("status") : Promise.resolve(null),
    canSeeAudit ? supabase.from("audit_log").select("id,created_at,actor_name,summary").order("created_at", { ascending: false }).limit(6) : Promise.resolve(null),
    has("tasks") ? supabase.from("admin_tasks").select("id,title,due_at,status").eq("assigned_to", access.memberId).neq("status", "done").order("due_at", { ascending: true, nullsFirst: false }).limit(5) : Promise.resolve(null),
    has("approvals") ? supabase.from("approval_requests").select("id", { count: "exact", head: true }).eq("status", "pending").neq("requested_by", access.memberId) : Promise.resolve(null),
  ]);

  // Bookings (pilot test bookings stay out of every number).
  const requests = (requestsResult?.requests ?? []).filter((r) => !r.isTest);
  const loadError = requestsResult?.loadError ?? false;
  const totals = canSeeOperations && !loadError ? bookingTotals(requests, now) : null;
  const liveBookings = requests.filter((r) => !r.archivedAt);
  const completedBookings = liveBookings.filter((r) => r.status === "completed").length;
  const latest = liveBookings.slice(0, 4);

  // Trips: the next one on the calendar, else the last one we ran.
  const nextTrip = (nextTripResult.data ?? null) as Trip | null;
  const lastTrip = (lastTripResult.data ?? null) as Trip | null;
  const travellersOn = (trip: Trip | null, statuses?: string[]) => trip
    ? liveBookings.filter((r) => r.tripDate?.slice(0, 10) === trip.start_date && r.status !== "cancelled" && (!statuses || statuses.includes(r.status))).reduce((sum, r) => sum + (r.travellers || 0), 0)
    : 0;

  // Family.
  const leads = ((leadsResult?.data ?? []) as LeadRow[]).filter((l) => !l.unsubscribed_at);
  const familyByStatus = (status: string) => leads.filter((l) => l.status === status).length;
  const travellers = leads.filter((l) => (l.interest ?? "").toLowerCase().startsWith("travel")).length;

  // Partners.
  const partnerRows = (partnersResult?.data ?? []) as Array<{ status: string }>;
  const partnersBy = (status: string) => partnerRows.filter((p) => p.status === status).length;

  const myTasks = (myTasksResult?.data ?? []) as Array<{ id: number; title: string; due_at: string | null; status: string }>;
  const pendingApprovals = approvalsResult?.count ?? 0;
  const activity = (activityResult?.data ?? []) as ActivityRow[];

  // One to-do list: bookings first, then people waiting on a call, then my own tasks.
  const todos: TodoItem[] = [
    ...(canSeeOperations ? bookingTodos(requests, now, canSeeMoney) : []),
    ...(pendingApprovals ? [{ key: "approvals", title: `Decide on ${pendingApprovals} approval${pendingApprovals === 1 ? "" : "s"}`, detail: "Team requests waiting for your yes or no", href: "/admin/approvals", icon: Stamp, tone: "orange" as const }] : []),
    ...(partnersBy("new") ? [{ key: "partners-new", title: `Call ${partnersBy("new")} new partner sign-up${partnersBy("new") === 1 ? "" : "s"}`, detail: "Applied on the website, not contacted yet", href: "/admin/partners", icon: Handshake, tone: "orange" as const }] : []),
    ...(familyByStatus("new") ? [{ key: "family-new", title: `Welcome ${familyByStatus("new")} Family member${familyByStatus("new") === 1 ? "" : "s"}`, detail: "Joined but not contacted yet", href: "/admin/community", icon: Users, tone: "blue" as const }] : []),
    ...(totals && totals.stalePastTrips ? [{ key: "stale", title: `Close ${totals.stalePastTrips} booking${totals.stalePastTrips === 1 ? "" : "s"} from past trips`, detail: "Mark them completed or cancelled", href: "/admin/requests?view=past-open", icon: CalendarClock, tone: "slate" as const }] : []),
    ...myTasks.map((t) => {
      const overdue = isOverdue({ dueAt: t.due_at, status: t.status });
      return { key: `task-${t.id}`, title: t.title, detail: t.due_at ? `${overdue ? "Overdue since" : "Due"} ${shortDate(t.due_at)}` : "Your task · no due date", href: "/admin/tasks", icon: ListChecks, tone: overdue ? "red" as const : "slate" as const };
    }),
  ];
  const TODO_LIMIT = 7;

  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: TZ }).format(now));
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const firstName = access.memberName.trim().split(/\s+/)[0] || "";
  const todayLabel = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: TZ }).format(now);

  const quickActions = [
    canSeeEvents && { href: "/admin/events", label: "New trip", icon: CalendarPlus },
    canSeeCommunity && { href: "/admin/community", label: "Announce a trip", icon: Megaphone },
    canSeePartners && { href: "/admin/partners", label: "Add partner", icon: Handshake },
    canSeeMoney && { href: "/admin/payments", label: "Record payment", icon: Wallet },
  ].filter(Boolean) as Array<{ href: string; label: string; icon: LucideIcon }>;

  const summaryCards = [
    canSeeOperations && <SummaryCard key="bookings" icon={ClipboardList} label="Bookings" href="/admin/requests" linkLabel="Open requests"
      value={totals ? String(totals.open) : "—"} unit="upcoming"
      lines={totals ? [`${liveBookings.length} in total · ${completedBookings} travelled`, totals.needsAttention ? `${totals.needsAttention} need attention` : "None need attention"] : ["Bookings couldn't be loaded"]}
      highlight={totals?.needsAttention ? 1 : undefined} />,
    canSeeMoney && <SummaryCard key="money" icon={Wallet} label="Money" href="/admin/payments" linkLabel="Open payments"
      value={totals ? money(totals.receivedGhs) : "—"} unit="received"
      lines={totals ? [totals.outstandingGhs ? `${money(totals.outstandingGhs)} still owed on upcoming trips` : "Nothing owed on upcoming trips", "Recorded on bookings, in GHS"] : ["Payments couldn't be loaded"]}
      highlight={totals?.outstandingGhs ? 0 : undefined} />,
    canSeeCommunity && <SummaryCard key="family" icon={Users} label="TransVista Family" href="/admin/community" linkLabel="Open community"
      value={String(leads.length)} unit={leads.length === 1 ? "member" : "members"}
      lines={[`${travellers} traveller${travellers === 1 ? "" : "s"} · ${leads.length - travellers} other${leads.length - travellers === 1 ? "" : "s"}`]}
      segments={[
        { label: familyStatusLabel("new"), value: familyByStatus("new"), className: "bg-brand-orange-500" },
        { label: familyStatusLabel("contacted"), value: familyByStatus("contacted"), className: "bg-brand-blue-300" },
        { label: familyStatusLabel("interested"), value: familyByStatus("interested"), className: "bg-brand-blue-600" },
        { label: familyStatusLabel("booked"), value: familyByStatus("booked"), className: "bg-emerald-500" },
      ]} />,
    canSeePartners && <SummaryCard key="partners" icon={Handshake} label="Partners" href="/admin/partners" linkLabel="Open partners"
      value={String(partnersBy("approved"))} unit="approved"
      lines={[`${partnerRows.length} in the pipeline`]}
      segments={[
        { label: "New", value: partnersBy("new"), className: "bg-brand-orange-500" },
        { label: "Contacted", value: partnersBy("contacted"), className: "bg-brand-blue-300" },
        { label: "Verifying", value: partnersBy("verifying"), className: "bg-brand-blue-600" },
        { label: "Approved", value: partnersBy("approved"), className: "bg-emerald-500" },
      ]} />,
  ].filter(Boolean);

  return <div className="mx-auto max-w-[1400px] space-y-6">
    {/* Greeting and the jobs people do most */}
    <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
      <div>
        <p className="text-sm font-medium text-slate-500">{todayLabel}</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 sm:text-[28px]">{greeting}{firstName ? `, ${firstName}` : ""}</h1>
      </div>
      {quickActions.length > 0 && <nav aria-label="Quick actions" className="flex flex-wrap gap-2">
        {quickActions.map(({ href, label, icon: Icon }) => <Link key={label} href={href} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:border-brand-orange-300 hover:bg-brand-orange-50 hover:text-brand-orange-900">
          <Icon className="h-4 w-4 text-brand-orange-600" aria-hidden="true" />{label}
        </Link>)}
      </nav>}
    </div>

    {loadError && <div role="alert" className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"><CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />Bookings couldn&apos;t be loaded right now, so some numbers are missing. Refresh the page to try again.</div>}

    {access.role !== "owner" && <YourAccessCard name={access.memberName} roleLabel={access.roleLabel} areas={access.areas} />}

    {(canSeeOperations || canSeeEvents) && <TripBanner
      trip={nextTrip ?? lastTrip}
      upcoming={Boolean(nextTrip)}
      booked={nextTrip ? travellersOn(nextTrip) : travellersOn(lastTrip, ["completed"])}
      today={today}
      canPublish={canSeeEvents}
    />}

    {summaryCards.length > 0 && <div className={`grid gap-4 sm:grid-cols-2 ${summaryCards.length >= 4 ? "xl:grid-cols-4" : summaryCards.length === 3 ? "xl:grid-cols-3" : ""}`}>{summaryCards}</div>}

    <div className="grid items-start gap-6 lg:grid-cols-5">
      <div className="space-y-6 lg:col-span-3">
      <section aria-labelledby="todo-title" className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <header className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div>
            <h2 id="todo-title" className="text-base font-semibold text-slate-900">To do</h2>
            <p className="mt-0.5 text-sm text-slate-500">{todos.length ? `${todos.length} thing${todos.length === 1 ? "" : "s"} waiting, most urgent first` : "Bookings, sign-ups and your tasks"}</p>
          </div>
          {canSeeOperations && todos.length > TODO_LIMIT && <Link href="/admin/requests?view=attention" className="text-sm font-semibold text-brand-blue-700 hover:underline">See all</Link>}
        </header>
        {todos.length ? <ul className="divide-y divide-slate-100">
          {todos.slice(0, TODO_LIMIT).map((item) => <li key={item.key}><TodoRow item={item} /></li>)}
        </ul> : <p className="flex items-center gap-3 px-5 py-5 text-sm text-slate-600"><CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />Nothing is waiting on you right now.</p>}
      </section>

        {canSeeOperations && <ListCard title="Latest bookings" href="/admin/requests" linkLabel="All bookings" icon={ClipboardList} empty="No bookings yet.">
          {latest.map((b) => <li key={b.id}><Link href={`/admin/requests?open=${encodeURIComponent(b.id)}`} className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-slate-50">
            <span className="min-w-0"><span className="block truncate text-sm font-medium text-slate-900">{b.fullName}</span><span className="block truncate text-xs text-slate-500">{b.summary} · {shortDate(b.createdAt)}</span></span>
            <StatusBadge status={b.status} />
          </Link></li>)}
        </ListCard>}
      </div>

      <div className="space-y-6 lg:col-span-2">
        {canSeeAudit && <ListCard title="Recent activity" href="/admin/audit" linkLabel="Audit log" icon={History} empty="No team activity yet.">
          {activity.map((a) => <li key={a.id} className="px-5 py-3">
            <p className="text-sm text-slate-700">{activityText(a)}</p>
            <p className="mt-0.5 text-xs text-slate-500">{whenLabel(a.created_at, now)}</p>
          </li>)}
        </ListCard>}


        {canSeeCommunity && <ListCard title="Newest Family members" href="/admin/community" linkLabel="All members" icon={Users} empty="No one has joined yet.">
          {leads.slice(0, 4).map((l) => <li key={l.id} className="flex items-center justify-between gap-3 px-5 py-3">
            <span className="flex min-w-0 items-center gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-orange-50 text-xs font-semibold text-brand-orange-800">{l.full_name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase()}</span>
              <span className="min-w-0"><span className="block truncate text-sm font-medium text-slate-900">{l.full_name}</span><span className="block truncate text-xs text-slate-500">{l.interest ?? "Member"} · joined {shortDate(l.created_at)}</span></span>
            </span>
            <StatusBadge status={l.status} label={familyStatusLabel(l.status)} />
          </li>)}
        </ListCard>}
      </div>
    </div>
  </div>;
}

/** "Caleb updated notes…", without repeating a name the summary already starts with. */
function activityText(a: ActivityRow) {
  const actor = (a.actor_name ?? "").trim();
  if (!actor || a.summary.startsWith(actor.split(/\s+/)[0])) return a.summary;
  return <><span className="font-semibold text-slate-900">{actor.split(/\s+/)[0]}</span> {a.summary.charAt(0).toLowerCase() + a.summary.slice(1)}</>;
}

function whenLabel(iso: string, now: Date) {
  const day = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);
  const time = new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
  if (day(new Date(iso)) === day(now)) return `Today, ${time}`;
  if (day(new Date(iso)) === day(new Date(now.getTime() - 86_400_000))) return `Yesterday, ${time}`;
  return `${shortDate(iso)}, ${time}`;
}

/** The trip people are working towards, with its photo. Falls back to the last trip we ran. */
function TripBanner({ trip, upcoming, booked, today, canPublish }: { trip: Trip | null; upcoming: boolean; booked: number; today: string; canPublish: boolean }) {
  const daysToGo = trip && upcoming ? Math.round((Date.parse(`${trip.start_date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000) : null;
  const fill = trip?.capacity && upcoming ? Math.min(100, Math.round((booked / trip.capacity) * 100)) : null;

  return <section aria-label={upcoming ? "Next trip" : "Trips"} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
    <div className="grid md:grid-cols-[minmax(0,380px)_1fr]">
      <DestinationSlideshow slides={tripSlides(trip)} badge={daysToGo === null ? null : daysToGo === 0 ? "Today" : daysToGo === 1 ? "Tomorrow" : `In ${daysToGo} days`} />
      <div className="flex flex-col justify-between gap-5 p-5 sm:p-6">
        {upcoming && trip ? <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-orange-700">Next trip</p>
          <h2 className="mt-1.5 text-xl font-semibold tracking-tight text-slate-900">{trip.title}</h2>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-600">
            <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-4 w-4 text-slate-400" aria-hidden="true" />{longDate(trip.start_date)}</span>
            {trip.region && <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4 text-slate-400" aria-hidden="true" />{trip.region}</span>}
          </p>
          <div className="mt-4 max-w-md">
            <p className="text-sm text-slate-700"><span className="text-lg font-semibold text-slate-900">{booked}</span>{trip.capacity ? ` of ${trip.capacity} seats booked` : ` traveller${booked === 1 ? "" : "s"} booked so far`}</p>
            {fill !== null && <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100" role="img" aria-label={`${fill}% of seats booked`}><div className="h-full rounded-full bg-brand-orange-500" style={{ width: `${fill}%` }} /></div>}
          </div>
        </div> : <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-orange-700">Next trip</p>
          <h2 className="mt-1.5 text-xl font-semibold tracking-tight text-slate-900">Nothing on the calendar yet</h2>
          <p className="mt-1.5 max-w-xl text-sm text-slate-600">{trip
            ? <>Last trip: <span className="font-medium text-slate-800">{trip.title}</span>, {longDate(trip.start_date)}{booked ? ` · ${booked} traveller${booked === 1 ? "" : "s"} went` : ""}.</>
            : "Once a trip is published it shows here with its seats and countdown."}</p>
        </div>}
        <div className="flex flex-wrap gap-2">
          {upcoming && trip ? <>
            <Link href="/admin/trips" className="inline-flex items-center gap-2 rounded-lg bg-brand-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-blue-700">Open departures <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
            <Link href={`/trips/${trip.slug}`} target="_blank" className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50">View on website</Link>
          </> : canPublish && <Link href="/admin/events" className="inline-flex items-center gap-2 rounded-lg bg-brand-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-blue-700"><CalendarPlus className="h-4 w-4" aria-hidden="true" />Publish the next trip</Link>}
        </div>
      </div>
    </div>
  </section>;
}

type Segment = { label: string; value: number; className: string };

/** A headline number, what it's made of, and a link to the full list. */
function SummaryCard({ icon: Icon, label, value, unit, lines, segments, href, linkLabel, highlight }: {
  icon: LucideIcon; label: string; value: string; unit?: string; lines: string[]; segments?: Segment[];
  href: string; linkLabel: string; /** Index of a line to show in the warning colour. */ highlight?: number;
}) {
  const total = segments?.reduce((sum, s) => sum + s.value, 0) ?? 0;
  return <Link href={href} className="group flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition-colors hover:border-slate-300">
    <div className="flex items-center gap-2.5">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-blue-50 text-brand-blue-700"><Icon className="h-4 w-4" aria-hidden="true" /></span>
      <p className="text-sm font-semibold text-slate-700">{label}</p>
    </div>
    <p className="mt-4 flex items-baseline gap-2"><span className="text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">{value}</span>{unit && <span className="text-sm text-slate-500">{unit}</span>}</p>
    {lines.map((line, i) => <p key={line} className={`mt-1 text-sm ${i === highlight ? "font-medium text-brand-orange-800" : "text-slate-500"}`}>{line}</p>)}
    {segments && total > 0 && <div className="mt-4">
      <div className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-slate-100" role="img" aria-label={segments.map((s) => `${s.value} ${s.label.toLowerCase()}`).join(", ")}>
        {segments.filter((s) => s.value > 0).map((s) => <span key={s.label} className={s.className} style={{ width: `${(s.value / total) * 100}%` }} />)}
      </div>
      <ul className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-slate-600">
        {segments.map((s) => <li key={s.label} className="flex items-center gap-1.5"><span className={`h-2 w-2 rounded-full ${s.className}`} aria-hidden="true" />{s.label} <span className="ml-auto font-semibold tabular-nums text-slate-900">{s.value}</span></li>)}
      </ul>
    </div>}
    <span className="mt-auto inline-flex items-center gap-1 pt-4 text-sm font-semibold text-brand-blue-700">{linkLabel}<ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" /></span>
  </Link>;
}

function TodoRow({ item }: { item: TodoItem }) {
  const Icon = item.icon;
  const tones = { red: "bg-red-50 text-red-700", orange: "bg-brand-orange-50 text-brand-orange-800", blue: "bg-brand-blue-50 text-brand-blue-700", slate: "bg-slate-100 text-slate-600" };
  return <Link href={item.href} className="group flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-slate-50">
    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tones[item.tone]}`}><Icon className="h-4 w-4" aria-hidden="true" /></span>
    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-slate-900">{item.title}</span><span className="block truncate text-sm text-slate-500">{item.detail}</span></span>
    <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
  </Link>;
}

function ListCard({ title, href, linkLabel, icon: Icon, empty, children }: { title: string; href: string; linkLabel: string; icon: LucideIcon; empty: string; children: React.ReactNode[] }) {
  return <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
    <header className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
      <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900"><Icon className="h-4 w-4 text-slate-400" aria-hidden="true" />{title}</h2>
      <Link href={href} className="text-sm font-semibold text-brand-blue-700 hover:underline">{linkLabel}</Link>
    </header>
    {children.length ? <ul className="divide-y divide-slate-100">{children}</ul> : <p className="px-5 py-4 text-sm text-slate-500">{empty}</p>}
  </section>;
}

