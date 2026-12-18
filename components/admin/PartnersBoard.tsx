"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  BedDouble, Briefcase, Bus, Compass, Globe, Handshake, Landmark, Mail, MapPin, Phone, Plus, Search, Sparkles, Trash2, X,
  type LucideIcon,
} from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import { addPartner, deletePartner, updatePartner } from "@/app/actions/partners";
import { unwrapActionResult } from "@/lib/actions/result";
import type { PartnerRecord } from "@/lib/dashboard/getPartners";
import { whatsappDigits } from "@/lib/whatsapp";
import {
  legacyDetailLabels, partnerQuestions, partnerRegions, partnerStatuses, partnerStatusLabel, partnerTypeLabel, partnerTypes, type PartnerType,
} from "@/lib/partners/config";
import { ghs, pricingSummary, type PartnerPricing } from "@/lib/partners/pricing";
import { cn } from "@/lib/utils";

type Status = PartnerRecord["status"];
type View = "all" | Status;

const TYPE_ICON: Record<string, LucideIcon> = {
  tour_guide: Compass, transport: Bus, accommodation: BedDouble, attraction: Landmark, tour_operator: Briefcase, other: Sparkles,
};
const SHORT_TYPE: Record<string, string> = {
  tour_guide: "Guides", transport: "Transport", accommodation: "Stays", attraction: "Attractions", tour_operator: "Operators", other: "Other",
};
const STATUS_STYLE: Record<Status, { pill: string; dot: string; hint: string }> = {
  new: { pill: "bg-brand-orange-50 text-brand-orange-800 ring-brand-orange-200", dot: "bg-brand-orange-500", hint: "Reply within 2 working days" },
  contacted: { pill: "bg-brand-blue-50 text-brand-blue-800 ring-brand-blue-200", dot: "bg-brand-blue-500", hint: "Talking, rates not agreed" },
  verifying: { pill: "bg-violet-50 text-violet-800 ring-violet-200", dot: "bg-violet-500", hint: "Checking papers or visiting" },
  approved: { pill: "bg-emerald-50 text-emerald-800 ring-emerald-200", dot: "bg-emerald-500", hint: "Ready to use on trips" },
  declined: { pill: "bg-slate-100 text-slate-600 ring-slate-200", dot: "bg-slate-400", hint: "Not working with them" },
};
const PIPELINE: Status[] = ["new", "contacted", "verifying", "approved"];

const inputClass = "mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-brand-blue-500 focus:ring-2 focus:ring-brand-blue-100";
const labelClass = "block text-xs font-medium text-slate-600";
const primaryButton = "inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-brand-blue-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-blue-700 disabled:cursor-not-allowed disabled:opacity-60";
const contactButton = "inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50";

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}
function ago(iso: string) {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 30) return `${days} days ago`;
  const months = Math.floor(days / 30);
  return `${months} month${months === 1 ? "" : "s"} ago`;
}
const displayName = (p: PartnerRecord) => p.businessName || p.contactName;
const place = (p: PartnerRecord) => [p.town, p.region === "Not given yet" ? null : p.region].filter(Boolean).join(", ") || "Location not given";

function StatusPill({ status }: { status: Status }) {
  const style = STATUS_STYLE[status];
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${style.pill}`}><span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} aria-hidden="true" />{partnerStatusLabel(status)}</span>;
}

function TypeAvatar({ type, size = "md" }: { type: string; size?: "md" | "lg" }) {
  const Icon = TYPE_ICON[type] ?? Handshake;
  return (
    <span className={cn("flex shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600", size === "lg" ? "h-12 w-12" : "h-10 w-10")}>
      <Icon className={size === "lg" ? "h-6 w-6" : "h-5 w-5"} aria-hidden="true" />
    </span>
  );
}

export default function PartnersBoard({ partners, canDelete = false }: { partners: PartnerRecord[]; canDelete?: boolean }) {
  const counts = useMemo(() => {
    const out = { new: 0, contacted: 0, verifying: 0, approved: 0, declined: 0 } as Record<Status, number>;
    for (const p of partners) out[p.status] += 1;
    return out;
  }, [partners]);

  const [view, setView] = useState<View>(counts.new ? "new" : "all");
  const [type, setType] = useState("");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const close = useCallback(() => { setOpenId(null); setAdding(false); }, []);

  // Coverage: how many partners of each type are approved, and how many are on the way.
  const coverage = useMemo(() => partnerTypes.map((t) => {
    const ofType = partners.filter((p) => p.partnerType === t.value);
    return { value: t.value, approved: ofType.filter((p) => p.status === "approved").length, inProgress: ofType.filter((p) => ["new", "contacted", "verifying"].includes(p.status)).length };
  }), [partners]);

  const waiting = partners.filter((p) => p.status === "new").sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const oldestWaiting = waiting[0];

  const shown = partners
    .filter((p) => {
      if (view !== "all" && p.status !== view) return false;
      if (type && p.partnerType !== type) return false;
      if (query) {
        const haystack = [p.businessName, p.contactName, p.phone, p.email, p.region, p.town, p.reference].filter(Boolean).join(" ").toLowerCase();
        if (!haystack.includes(query.toLowerCase())) return false;
      }
      return true;
    })
    // New ones oldest first (they're waiting for a reply); everything else most recently moved first.
    .sort((a, b) => view === "new" ? a.createdAt.localeCompare(b.createdAt) : b.statusChangedAt.localeCompare(a.statusChangedAt));

  const open = partners.find((p) => p.id === openId) ?? null;

  return (
    <div className="space-y-6">
      {/* The pipeline, left to right. Each stage is also the filter. */}
      <section aria-label="Partner stages" className="rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
        <div className="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-6">
          <StageButton active={view === "all"} onClick={() => setView("all")} label="All partners" count={partners.length} hint="Every stage" />
          {PIPELINE.map((status, i) => (
            <StageButton key={status} active={view === status} onClick={() => setView(status)} step={i + 1} dot={STATUS_STYLE[status].dot}
              label={partnerStatusLabel(status)} count={counts[status]} hint={STATUS_STYLE[status].hint} />
          ))}
          <StageButton active={view === "declined"} onClick={() => setView("declined")} dot={STATUS_STYLE.declined.dot} label="Declined" count={counts.declined} hint={STATUS_STYLE.declined.hint} muted />
        </div>
      </section>

      {oldestWaiting && (
        <section className="flex flex-col gap-3 rounded-2xl border border-brand-orange-200 bg-brand-orange-50/60 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-brand-orange-600 shadow-sm"><Phone className="h-5 w-5" aria-hidden="true" /></span>
            <div>
              <p className="text-sm font-semibold text-slate-900">{waiting.length} new {waiting.length === 1 ? "partner is" : "partners are"} waiting for a call</p>
              <p className="mt-0.5 text-sm text-slate-600">The oldest, {displayName(oldestWaiting)}, applied {ago(oldestWaiting.createdAt)}. Move them to Contacted once you&apos;ve spoken.</p>
            </div>
          </div>
          <button type="button" onClick={() => setOpenId(oldestWaiting.id)} className={primaryButton + " shrink-0"}>Open {waiting.length === 1 ? "it" : "the oldest"}</button>
        </section>
      )}

      {/* Coverage by type, so gaps (e.g. no approved stays) are obvious. Click to filter. */}
      <section aria-label="Partners by type" className="space-y-2">
        <h2 className="text-sm font-semibold text-slate-900">Coverage</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {coverage.map((c) => {
            const Icon = TYPE_ICON[c.value] ?? Handshake;
            const active = type === c.value;
            return (
              <button key={c.value} type="button" onClick={() => setType(active ? "" : c.value)} aria-pressed={active}
                className={cn("rounded-2xl border bg-white p-3.5 text-left shadow-sm transition-colors", active ? "border-brand-blue-500 ring-2 ring-brand-blue-100" : "border-slate-200 hover:border-slate-300")}>
                <span className="flex items-center gap-2 text-sm font-medium text-slate-700"><Icon className="h-4 w-4 text-slate-400" aria-hidden="true" />{SHORT_TYPE[c.value]}</span>
                <span className="mt-2 block text-2xl font-semibold tabular-nums text-slate-900">{c.approved}<span className="ml-1 text-xs font-normal text-slate-500">approved</span></span>
                <span className={cn("mt-0.5 block text-xs", c.approved === 0 && c.inProgress === 0 ? "text-amber-700" : "text-slate-500")}>
                  {c.inProgress ? `${c.inProgress} in progress` : c.approved ? "None in progress" : "None yet"}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className="relative flex-1">
            <span className="sr-only">Search partners</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, phone, town or reference"
              className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-brand-blue-500 focus:ring-2 focus:ring-brand-blue-100" />
          </label>
          {type && <button type="button" onClick={() => setType("")} className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 hover:bg-slate-50">{SHORT_TYPE[type]}<X className="h-3.5 w-3.5" aria-label="Clear type filter" /></button>}
          <button type="button" onClick={() => setAdding(true)} className={primaryButton}><Plus className="h-4 w-4" aria-hidden="true" />Add partner</button>
        </div>

        {shown.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 px-5 py-10 text-center">
            <Handshake className="mx-auto h-7 w-7 text-slate-300" aria-hidden="true" />
            <p className="mt-2 text-sm font-semibold text-slate-800">{partners.length ? "No partners match" : "No partners yet"}</p>
            <p className="mt-1 text-sm text-slate-500">{partners.length ? "Try another stage, type or search." : "Applications from transvistaafrica.com/partners appear here. You can also add partners you're already talking to."}</p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            {shown.map((partner) => (
              <li key={partner.id} className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-slate-50 sm:gap-4 sm:px-5">
                <TypeAvatar type={partner.partnerType} />
                <button type="button" onClick={() => setOpenId(partner.id)} className="min-w-0 flex-1 text-left">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="truncate font-semibold text-slate-900">{displayName(partner)}</span>
                    <StatusPill status={partner.status} />
                    {partner.source === "outreach" && <span className="text-xs text-slate-400">Added by team</span>}
                  </span>
                  <span className="mt-0.5 block truncate text-sm text-slate-500">
                    {partnerTypeLabel(partner.partnerType)} · {place(partner)}{partner.businessName ? ` · ${partner.contactName}` : ""}
                  </span>
                </button>
                <span className="hidden w-28 shrink-0 text-right text-xs text-slate-500 md:block">
                  {partner.status === "new" ? <>Applied<br />{ago(partner.createdAt)}</> : <>{partnerStatusLabel(partner.status)}<br />{ago(partner.statusChangedAt)}</>}
                </span>
                <span className="flex shrink-0 items-center gap-1">
                  <a href={`https://wa.me/${whatsappDigits(partner.phone)}`} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${displayName(partner)}`} className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-white hover:text-[#1da851]"><FaWhatsapp className="h-4 w-4" /></a>
                  <a href={`tel:${partner.phone.replace(/\s/g, "")}`} aria-label={`Call ${displayName(partner)}`} className="hidden h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-white hover:text-slate-900 sm:flex"><Phone className="h-4 w-4" /></a>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {open && <Sheet onClose={close} title={displayName(open)} eyebrow={partnerTypeLabel(open.partnerType)}><PartnerDetail key={open.id} partner={open} canDelete={canDelete} onDeleted={close} /></Sheet>}
      {adding && <Sheet onClose={close} title="Add a partner" eyebrow="For partners you found yourselves"><AddPartnerForm onDone={close} /></Sheet>}
    </div>
  );
}

function StageButton({ active, onClick, label, count, hint, step, dot, muted }: {
  active: boolean; onClick: () => void; label: string; count: number; hint: string; step?: number; dot?: string; muted?: boolean;
}) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={cn("rounded-xl px-4 py-3 text-left transition-colors", active ? "bg-slate-900 text-white" : "hover:bg-slate-50", muted && !active && "opacity-80")}>
      <span className={cn("flex items-center gap-2 text-xs font-semibold uppercase tracking-wider", active ? "text-white/70" : "text-slate-500")}>
        {dot && <span className={cn("h-2 w-2 rounded-full", dot)} aria-hidden="true" />}
        {step ? `${step}. ` : ""}{label}
      </span>
      <span className="mt-1 block text-2xl font-semibold tabular-nums">{count}</span>
      <span className={cn("block truncate text-xs", active ? "text-white/70" : "text-slate-500")}>{hint}</span>
    </button>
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

function PartnerDetail({ partner, canDelete, onDeleted }: { partner: PartnerRecord; canDelete: boolean; onDeleted: () => void }) {
  const router = useRouter();
  const [status, setStatus] = useState<string>(partner.status);
  const [agreedRates, setAgreedRates] = useState(partner.agreedRates ?? "");
  const [notes, setNotes] = useState(partner.notes ?? "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const dirty = status !== partner.status || agreedRates !== (partner.agreedRates ?? "") || notes !== (partner.notes ?? "");
  const questions = partnerQuestions[partner.partnerType as PartnerType] ?? [];
  const labels: Record<string, string> = { ...legacyDetailLabels, ...Object.fromEntries(questions.map((q) => [q.key, q.label])) };

  async function save() {
    setBusy(true);
    setMessage(null);
    try {
      unwrapActionResult(await updatePartner(partner.id, { status, agreedRates, notes }));
      setMessage({ ok: true, text: "Saved." });
      router.refresh();
    } catch (error) {
      setMessage({ ok: false, text: error instanceof Error ? error.message : "Could not save." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4 p-5 sm:p-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <TypeAvatar type={partner.partnerType} size="lg" />
          <div className="min-w-0">
            <p className="font-semibold text-slate-900">{partner.contactName}</p>
            <p className="mt-0.5 flex items-center gap-1 text-sm text-slate-500"><MapPin className="h-3.5 w-3.5" aria-hidden="true" />{place(partner)}</p>
            <div className="mt-2"><StatusPill status={partner.status} /></div>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <a href={`https://wa.me/${whatsappDigits(partner.phone)}`} target="_blank" rel="noopener noreferrer" className={contactButton}><FaWhatsapp className="h-4 w-4 text-[#25D366]" aria-hidden="true" />WhatsApp</a>
          <a href={`tel:${partner.phone.replace(/\s/g, "")}`} className={contactButton}><Phone className="h-4 w-4" aria-hidden="true" />{partner.phone}</a>
          {partner.email && <a href={`mailto:${partner.email}`} className={contactButton}><Mail className="h-4 w-4" aria-hidden="true" />Email</a>}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        <h3 className="text-sm font-semibold text-slate-900">Stage</h3>
        <div role="radiogroup" aria-label="Stage" className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
          {partnerStatuses.map((s) => {
            const value = s.value as Status;
            const selected = status === value;
            return (
              <button key={value} type="button" role="radio" aria-checked={selected} onClick={() => setStatus(value)}
                className={cn("flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-sm font-medium transition-colors", selected ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white text-slate-700 hover:border-slate-300")}>
                <span className={cn("h-1.5 w-1.5 rounded-full", STATUS_STYLE[value].dot)} aria-hidden="true" />{s.label}
              </button>
            );
          })}
        </div>
        <label className={labelClass + " mt-4"}>Agreed rates and terms
          <textarea value={agreedRates} onChange={(e) => setAgreedRates(e.target.value)} rows={3} placeholder="GHS 30 per person for groups of 15+, guide GHS 70; pay on the day" className={inputClass} />
        </label>
        <label className={labelClass + " mt-3"}>Notes and contact history
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={5} placeholder="17 Dec: called, will send price list. 20 Dec: visit booked." className={inputClass} />
        </label>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="button" onClick={save} disabled={busy || !dirty} className={primaryButton}>{busy ? "Saving…" : "Save changes"}</button>
          {message ? <span className={cn("text-sm", message.ok ? "text-emerald-700" : "text-red-700")} role="status">{message.text}</span>
            : <span className="text-xs text-slate-500">Last changed {formatDate(partner.updatedAt)}. Stage changes go in the audit log.</span>}
        </div>
      </section>

      {partner.pricing && <PricingCard pricing={partner.pricing} />}

      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        <h3 className="text-sm font-semibold text-slate-900">What they told us</h3>
        {partner.description && <p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-700">{partner.description}</p>}
        <dl className="mt-3 divide-y divide-slate-100 text-sm">
          {Object.entries(partner.details).map(([key, value]) => <Row key={key} label={labels[key] ?? key}>{value}</Row>)}
          {partner.email && <Row label="Email"><span className="break-all">{partner.email}</span></Row>}
          {partner.links && <Row label="Links"><span className="inline-flex items-start gap-1 break-all"><Globe className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />{partner.links}</span></Row>}
          <Row label="Reference">{partner.reference}</Row>
          <Row label="Received">{formatDate(partner.createdAt)} · {partner.source === "website" ? "website form" : "added by team"}</Row>
        </dl>
      </section>

      {canDelete && <DeletePartner partner={partner} onDeleted={onDeleted} />}
    </div>
  );
}

/** The partner's own price list and terms, as sent on the form. */
function PricingCard({ pricing }: { pricing: PartnerPricing }) {
  const terms = pricingSummary({ ...pricing, lines: [], quoteOnly: false });
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-900">Their prices</h3>
        <span className="flex flex-wrap gap-1.5">
          {pricing.priceBasis === "trade" && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800 ring-1 ring-inset ring-emerald-200">Trade rates</span>}
          {pricing.priceBasis === "public" && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 ring-1 ring-inset ring-slate-200">Public prices</span>}
          {pricing.quoteOnly && <span className="rounded-full bg-brand-orange-50 px-2 py-0.5 text-xs font-medium text-brand-orange-800 ring-1 ring-inset ring-brand-orange-200">Quotes per trip</span>}
        </span>
      </div>
      {pricing.lines.length > 0 ? (
        <table className="mt-3 w-full text-sm">
          <caption className="sr-only">Price list in Ghana cedis</caption>
          <tbody className="divide-y divide-slate-100">
            {pricing.lines.map((l, i) => (
              <tr key={i}>
                <th scope="row" className="py-2 pr-3 text-left font-normal text-slate-700">
                  {l.item}
                  {l.note && <span className="block text-xs text-slate-500">{l.note}</span>}
                </th>
                <td className="whitespace-nowrap py-2 text-right align-top">
                  <span className="font-semibold tabular-nums text-slate-900">{l.amount !== null ? ghs(l.amount) : "—"}</span>
                  <span className="block text-xs text-slate-500">{l.unit}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="mt-2 text-sm text-slate-500">No prices listed. Ask them for a quote.</p>
      )}
      {terms.length > 0 && (
        <dl className="mt-3 divide-y divide-slate-100 border-t border-slate-100 text-sm">
          {terms.map((t) => <Row key={t.label} label={t.label}>{t.value}</Row>)}
        </dl>
      )}
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return <div className="grid grid-cols-[minmax(0,140px)_1fr] gap-3 py-2"><dt className="text-slate-500">{label}</dt><dd className="text-slate-900">{children}</dd></div>;
}

function AddPartnerForm({ onDone }: { onDone: () => void }) {
  const router = useRouter();
  const [partnerType, setPartnerType] = useState<PartnerType>("tour_guide");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const get = (key: string) => String(form.get(key) || "");
    setBusy(true);
    setError("");
    try {
      unwrapActionResult(await addPartner({
        partnerType, businessName: get("businessName"), contactName: get("contactName"), phone: get("phone"), email: get("email"),
        region: get("region"), town: get("town"), description: get("description"), links: get("links"), details: {}, consent: true,
        status: get("status"), agreedRates: get("agreedRates"), notes: get("notes"),
      }));
      router.refresh();
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 p-5 sm:p-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        <h3 className="text-sm font-semibold text-slate-900">What they do</h3>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {partnerTypes.map((t) => {
            const Icon = TYPE_ICON[t.value] ?? Handshake;
            const selected = partnerType === t.value;
            return (
              <button key={t.value} type="button" onClick={() => setPartnerType(t.value)} aria-pressed={selected}
                className={cn("flex items-center gap-2 rounded-lg border px-3 py-2.5 text-left text-sm font-medium transition-colors", selected ? "border-brand-blue-500 bg-brand-blue-50 text-brand-blue-900" : "border-slate-200 bg-white text-slate-700 hover:border-slate-300")}>
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />{SHORT_TYPE[t.value]}
              </button>
            );
          })}
        </div>
      </section>

      <section className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 sm:p-5">
        <h3 className="text-sm font-semibold text-slate-900 sm:col-span-2">Who they are</h3>
        <label className={labelClass}>Business name<input name="businessName" className={inputClass} /></label>
        <label className={labelClass}>Contact person *<input name="contactName" required className={inputClass} /></label>
        <label className={labelClass}>Phone / WhatsApp *<input name="phone" required className={inputClass} placeholder="024 000 0000" /></label>
        <label className={labelClass}>Email<input name="email" type="email" className={inputClass} /></label>
        <label className={labelClass}>Region *
          <select name="region" required defaultValue="" className={inputClass}>
            <option value="" disabled>Select</option>
            {partnerRegions.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </label>
        <label className={labelClass}>Town<input name="town" className={inputClass} /></label>
        <label className={labelClass + " sm:col-span-2"}>What they offer<textarea name="description" rows={2} className={inputClass} /></label>
        <label className={labelClass + " sm:col-span-2"}>Website or social link<input name="links" className={inputClass} /></label>
      </section>

      <section className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 sm:p-5">
        <h3 className="text-sm font-semibold text-slate-900 sm:col-span-2">Where things stand</h3>
        <label className={labelClass + " sm:col-span-2"}>Stage
          <select name="status" defaultValue="contacted" className={inputClass}>
            {partnerStatuses.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </label>
        <label className={labelClass}>Agreed rates and terms<textarea name="agreedRates" rows={3} className={inputClass} /></label>
        <label className={labelClass}>Notes<textarea name="notes" rows={3} className={inputClass} /></label>
      </section>

      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={busy} className={primaryButton}>{busy ? "Saving…" : "Save partner"}</button>
        <button type="button" onClick={onDone} className="inline-flex h-10 items-center rounded-lg px-4 text-sm font-medium text-slate-600 hover:bg-slate-100">Cancel</button>
      </div>
    </form>
  );
}

/** Owner only. Permanent: the record is removed; the audit log keeps who deleted it and when. */
function DeletePartner({ partner, onDeleted }: { partner: PartnerRecord; onDeleted: () => void }) {
  const router = useRouter();
  const name = displayName(partner);
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const normalise = (value: string) => value.trim().replace(/\s+/g, " ").toLowerCase();
  const matches = normalise(typed) === normalise(name);

  async function remove() {
    setBusy(true);
    setError("");
    try {
      unwrapActionResult(await deletePartner(partner.id, typed));
      onDeleted();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete.");
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-red-200 bg-white p-4 sm:p-5">
      <h3 className="text-sm font-semibold text-slate-900">Delete partner</h3>
      <p className="mt-1 text-sm text-slate-500">Permanently removes {name} and everything saved about them: contact details, rates and notes. This can&apos;t be undone. To keep them on file but stop working with them, set the stage to Declined instead.</p>
      {!open ? (
        <button type="button" onClick={() => setOpen(true)} className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-200 px-3 text-sm font-medium text-red-700 transition-colors hover:bg-red-50">
          <Trash2 className="h-4 w-4" aria-hidden="true" />Delete permanently…
        </button>
      ) : (
        <div className="mt-3 space-y-3 rounded-xl bg-red-50 p-3">
          <label className="block text-sm text-red-900">Type <span className="font-semibold">{name}</span> to confirm
            <input value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus autoComplete="off" className={inputClass + " border-red-200 focus:border-red-500 focus:ring-red-100"} />
          </label>
          {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={remove} disabled={!matches || busy} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-red-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50">
              <Trash2 className="h-4 w-4" aria-hidden="true" />{busy ? "Deleting…" : "Delete forever"}
            </button>
            <button type="button" onClick={() => { setOpen(false); setTyped(""); setError(""); }} className="inline-flex h-9 items-center rounded-lg px-3 text-sm font-medium text-slate-600 hover:bg-white">Cancel</button>
          </div>
        </div>
      )}
    </section>
  );
}
