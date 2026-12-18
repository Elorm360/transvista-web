"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Globe, Handshake, Mail, MapPin, Phone, Plus, Search, UserPlus } from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import { addPartner, updatePartner } from "@/app/actions/partners";
import { unwrapActionResult } from "@/lib/actions/result";
import type { PartnerRecord } from "@/lib/dashboard/getPartners";
import {
  partnerQuestions,
  partnerRegions,
  partnerStatuses,
  partnerStatusLabel,
  partnerTypeLabel,
  partnerTypes,
  type PartnerType,
} from "@/lib/partners/config";
import { buttonClass, Card, EmptyState, StatCard, StatusBadge } from "@/components/admin/ui";
import { cn } from "@/lib/utils";

type View = "all" | PartnerRecord["status"];

const inputClass =
  "mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-blue-500 focus:outline-none focus:ring-2 focus:ring-brand-blue-100";

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

/** Ghana numbers → international digits for wa.me links. */
function whatsappDigits(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("233")) return digits;
  if (digits.startsWith("0")) return `233${digits.slice(1)}`;
  return digits;
}

export default function PartnersBoard({ partners }: { partners: PartnerRecord[] }) {
  const counts = useMemo(() => {
    const by = (status: PartnerRecord["status"]) => partners.filter((p) => p.status === status).length;
    return { new: by("new"), contacted: by("contacted"), verifying: by("verifying"), approved: by("approved"), declined: by("declined") };
  }, [partners]);

  const [view, setView] = useState<View>(counts.new ? "new" : "all");
  const [type, setType] = useState("");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const shown = partners.filter((p) => {
    if (view !== "all" && p.status !== view) return false;
    if (type && p.partnerType !== type) return false;
    if (query) {
      const haystack = [p.businessName, p.contactName, p.phone, p.email, p.region, p.town, p.reference]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(query.toLowerCase())) return false;
    }
    return true;
  });

  const tabs: Array<{ value: View; label: string; count: number }> = [
    { value: "all", label: "All", count: partners.length },
    ...partnerStatuses.map((s) => ({ value: s.value as View, label: s.label, count: counts[s.value] })),
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="New applications" value={String(counts.new)} hint="Call or WhatsApp within 2 working days" tone="orange" icon={UserPlus} />
        <StatCard label="In progress" value={String(counts.contacted + counts.verifying)} hint="Contacted or verifying" tone="blue" />
        <StatCard label="Approved partners" value={String(counts.approved)} tone="green" icon={Handshake} />
        <StatCard label="Declined" value={String(counts.declined)} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Partner status">
          {tabs.map((tab) => (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={view === tab.value}
              onClick={() => setView(tab.value)}
              className={cn(
                "rounded-full px-3.5 py-1.5 text-sm font-medium transition",
                view === tab.value ? "bg-brand-blue-600 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50",
              )}
            >
              {tab.label} <span className="opacity-70">{tab.count}</span>
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setAdding((v) => !v)} className={buttonClass("primary")}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add partner
        </button>
      </div>

      {adding && <AddPartnerForm onDone={() => setAdding(false)} />}

      <div className="flex flex-col gap-3 sm:flex-row">
        <label className="relative flex-1">
          <span className="sr-only">Search partners</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, phone, town or reference"
            className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm focus:border-brand-blue-500 focus:outline-none"
          />
        </label>
        <label>
          <span className="sr-only">Partner type</span>
          <select
            value={type}
            onChange={(e) => setType(e.target.value)}
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-brand-blue-500 focus:outline-none"
          >
            <option value="">All partner types</option>
            {partnerTypes.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <Card bodyClassName="divide-y divide-slate-100">
        {shown.length === 0 ? (
          <EmptyState
            icon={Handshake}
            title={partners.length ? "No partners match" : "No partners yet"}
            description={
              partners.length
                ? "Try another status, type or search."
                : "Applications from www.transvistaafrica.com/partners appear here. You can also add partners you're already talking to."
            }
          />
        ) : (
          shown.map((partner) => (
            <PartnerRow
              key={partner.id}
              partner={partner}
              open={openId === partner.id}
              onToggle={() => setOpenId(openId === partner.id ? null : partner.id)}
            />
          ))
        )}
      </Card>
    </div>
  );
}

function PartnerRow({ partner, open, onToggle }: { partner: PartnerRecord; open: boolean; onToggle: () => void }) {
  const name = partner.businessName || partner.contactName;
  const questions = partnerQuestions[partner.partnerType as PartnerType] ?? [];
  const labels = Object.fromEntries(questions.map((q) => [q.key, q.label]));

  return (
    <div>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center gap-4 px-5 py-4 text-left hover:bg-slate-50"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-slate-900">{name}</span>
            <StatusBadge status={partner.status} label={partnerStatusLabel(partner.status)} />
            {partner.source === "outreach" && (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">Added by team</span>
            )}
          </div>
          <p className="mt-1 truncate text-sm text-slate-500">
            {partnerTypeLabel(partner.partnerType)} · {[partner.town, partner.region].filter(Boolean).join(", ")}
            {partner.businessName ? ` · ${partner.contactName}` : ""}
          </p>
        </div>
        <span className="hidden text-xs text-slate-400 sm:block">{formatDate(partner.createdAt)}</span>
        <ChevronDown className={cn("h-4 w-4 shrink-0 text-slate-400 transition", open && "rotate-180")} aria-hidden="true" />
      </button>

      {open && (
        <div className="grid gap-6 border-t border-slate-100 bg-slate-50/60 px-5 py-5 lg:grid-cols-2">
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap gap-2">
              <a href={`tel:${partner.phone.replace(/\s/g, "")}`} className={buttonClass("secondary")}>
                <Phone className="h-4 w-4" aria-hidden="true" />
                {partner.phone}
              </a>
              <a
                href={`https://wa.me/${whatsappDigits(partner.phone)}`}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClass("secondary")}
              >
                <FaWhatsapp className="h-4 w-4 text-[#25D366]" aria-hidden="true" />
                WhatsApp
              </a>
              {partner.email && (
                <a href={`mailto:${partner.email}`} className={buttonClass("secondary")}>
                  <Mail className="h-4 w-4" aria-hidden="true" />
                  Email
                </a>
              )}
            </div>
            <dl className="grid grid-cols-[auto,1fr] gap-x-4 gap-y-2">
              <dt className="text-slate-500">Contact</dt>
              <dd className="text-slate-900">{partner.contactName}</dd>
              {partner.email && (
                <>
                  <dt className="text-slate-500">Email</dt>
                  <dd className="break-all text-slate-900">{partner.email}</dd>
                </>
              )}
              <dt className="text-slate-500">Location</dt>
              <dd className="flex items-center gap-1 text-slate-900">
                <MapPin className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                {[partner.town, partner.region].filter(Boolean).join(", ")}
              </dd>
              {Object.entries(partner.details).map(([key, value]) => (
                <div key={key} className="contents">
                  <dt className="text-slate-500">{labels[key] ?? key}</dt>
                  <dd className="text-slate-900">{value}</dd>
                </div>
              ))}
              {partner.links && (
                <>
                  <dt className="text-slate-500">Links</dt>
                  <dd className="flex items-start gap-1 break-all text-slate-900">
                    <Globe className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                    {partner.links}
                  </dd>
                </>
              )}
              <dt className="text-slate-500">Reference</dt>
              <dd className="text-slate-900">{partner.reference}</dd>
              <dt className="text-slate-500">Received</dt>
              <dd className="text-slate-900">
                {formatDate(partner.createdAt)} · {partner.source === "website" ? "website form" : "added by team"}
              </dd>
            </dl>
            {partner.description && (
              <div>
                <p className="text-slate-500">About</p>
                <p className="mt-1 whitespace-pre-line text-slate-900">{partner.description}</p>
              </div>
            )}
          </div>
          <PartnerEditor partner={partner} />
        </div>
      )}
    </div>
  );
}

function PartnerEditor({ partner }: { partner: PartnerRecord }) {
  const router = useRouter();
  const [status, setStatus] = useState<string>(partner.status);
  const [agreedRates, setAgreedRates] = useState(partner.agreedRates ?? "");
  const [notes, setNotes] = useState(partner.notes ?? "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const dirty = status !== partner.status || agreedRates !== (partner.agreedRates ?? "") || notes !== (partner.notes ?? "");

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
    <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
      <label className="block text-sm font-medium text-slate-700">
        Stage
        <select value={status} onChange={(e) => setStatus(e.target.value)} className={inputClass}>
          {partnerStatuses.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-sm font-medium text-slate-700">
        Agreed rates and terms
        <textarea
          value={agreedRates}
          onChange={(e) => setAgreedRates(e.target.value)}
          rows={3}
          placeholder="For example: GHS 30 per person for groups of 15+, guide GHS 70; pay on the day"
          className={inputClass}
        />
      </label>
      <label className="block text-sm font-medium text-slate-700">
        Notes and contact history
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={5}
          placeholder="17 Dec: called, will send price list. 20 Dec: visit booked."
          className={inputClass}
        />
      </label>
      <div className="flex items-center gap-3">
        <button type="button" onClick={save} disabled={busy || !dirty} className={buttonClass("primary")}>
          {busy ? "Saving…" : "Save changes"}
        </button>
        {message && (
          <span className={cn("text-sm", message.ok ? "text-emerald-700" : "text-red-700")} role="status">
            {message.text}
          </span>
        )}
      </div>
      <p className="text-xs text-slate-400">Last changed {formatDate(partner.updatedAt)}. Stage changes are recorded in the audit log.</p>
    </div>
  );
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
      unwrapActionResult(
        await addPartner({
          partnerType,
          businessName: get("businessName"),
          contactName: get("contactName"),
          phone: get("phone"),
          email: get("email"),
          region: get("region"),
          town: get("town"),
          description: get("description"),
          links: get("links"),
          details: {},
          consent: true,
          status: get("status"),
          agreedRates: get("agreedRates"),
          notes: get("notes"),
        }),
      );
      router.refresh();
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="Add a partner" description="For partners you found yourselves (WhatsApp, calls, visits).">
      <form onSubmit={handleSubmit} className="grid gap-4 p-5 sm:grid-cols-2">
        <label className="block text-sm font-medium text-slate-700">
          Partner type
          <select value={partnerType} onChange={(e) => setPartnerType(e.target.value as PartnerType)} className={inputClass}>
            {partnerTypes.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Stage
          <select name="status" defaultValue="contacted" className={inputClass}>
            {partnerStatuses.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Business name
          <input name="businessName" className={inputClass} />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Contact person *
          <input name="contactName" required className={inputClass} />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Phone / WhatsApp *
          <input name="phone" required className={inputClass} />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Email
          <input name="email" type="email" className={inputClass} />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Region *
          <select name="region" required defaultValue="" className={inputClass}>
            <option value="" disabled>
              Select
            </option>
            {partnerRegions.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Town
          <input name="town" className={inputClass} />
        </label>
        <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
          What they offer
          <textarea name="description" rows={2} className={inputClass} />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Agreed rates and terms
          <textarea name="agreedRates" rows={3} className={inputClass} />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Notes
          <textarea name="notes" rows={3} className={inputClass} />
        </label>
        <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
          Website or social link
          <input name="links" className={inputClass} />
        </label>
        {error && (
          <p role="alert" className="text-sm text-red-700 sm:col-span-2">
            {error}
          </p>
        )}
        <div className="flex gap-3 sm:col-span-2">
          <button type="submit" disabled={busy} className={buttonClass("primary")}>
            {busy ? "Saving…" : "Save partner"}
          </button>
          <button type="button" onClick={onDone} className={buttonClass("secondary")}>
            Cancel
          </button>
        </div>
      </form>
    </Card>
  );
}
