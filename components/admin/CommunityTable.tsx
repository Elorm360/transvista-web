"use client";

import { unwrapActionResult } from "@/lib/actions/result";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, ChevronRight, Copy, Download, Mail, Megaphone, Search, Trash2, UserPlus, Users, X } from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import FamilyAnnounce from "@/components/admin/FamilyAnnounce";
import InterestBadge from "@/components/admin/InterestBadge";
import { updateFamilyMember } from "@/app/actions/family";
import { deleteMember } from "@/app/actions/community";
import {
  familyBudgets,
  familyRegions,
  familyStatuses,
  familyStatusLabel,
  familyTravelTimes,
  familyTravelWith,
  familyTripLengths,
  labelFor,
  labelsFor,
} from "@/lib/family/config";
import { whatsappChatLink } from "@/lib/whatsapp";
import { cn } from "@/lib/utils";
import type { CommunityMember } from "@/lib/dashboard/getCommunityMembers";

const stageStyle: Record<string, { dot: string; pill: string; hint: string }> = {
  new: { dot: "bg-brand-orange-500", pill: "bg-brand-orange-50 text-brand-orange-800 ring-brand-orange-200", hint: "Not contacted yet" },
  contacted: { dot: "bg-brand-blue-500", pill: "bg-brand-blue-50 text-brand-blue-700 ring-brand-blue-200", hint: "You reached out" },
  interested: { dot: "bg-violet-500", pill: "bg-violet-50 text-violet-700 ring-violet-200", hint: "Keen on a trip" },
  booked: { dot: "bg-emerald-500", pill: "bg-emerald-50 text-emerald-800 ring-emerald-200", hint: "Booked a trip" },
  not_interested: { dot: "bg-slate-400", pill: "bg-slate-100 text-slate-600 ring-slate-200", hint: "Not for now" },
};
const styleFor = (s: string) => stageStyle[s] ?? stageStyle.not_interested;

const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Accra" });
const formatDate = (iso: string) => dateFormat.format(new Date(iso));

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function CommunityTable({ members }: { members: CommunityMember[] }) {
  const [search, setSearch] = useState("");
  const [country, setCountry] = useState("");
  const [interest, setInterest] = useState("");
  const [stage, setStage] = useState("");
  const [announcing, setAnnouncing] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [now] = useState(() => Date.now());
  const close = useCallback(() => setOpenId(null), []);
  const open = members.find((m) => m.id === openId) ?? null;

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(timer);
  }, [toast]);

  const countries = useMemo(() => Array.from(new Set(members.map((m) => m.country).filter((c) => c && c !== "—"))).sort(), [members]);
  const interests = useMemo(() => Array.from(new Set(members.map((m) => m.interest).filter(Boolean))).sort(), [members]);

  const stageCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const m of members) counts[m.status] = (counts[m.status] ?? 0) + 1;
    return counts;
  }, [members]);

  const insights = useMemo(() => {
    const monthAgo = now - 30 * 24 * 60 * 60 * 1000;
    const joinedRecently = members.filter((m) => new Date(m.createdAt).getTime() >= monthAgo).length;
    const reachable = members.filter((m) => !m.unsubscribedAt).length;
    const regionCounts: Record<string, number> = {};
    for (const m of members) for (const r of m.regions) regionCounts[r] = (regionCounts[r] ?? 0) + 1;
    const topRegions = Object.entries(regionCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([value, count]) => ({ label: labelFor(familyRegions, value), count }));
    return { joinedRecently, reachable, topRegions };
  }, [members, now]);

  const hasFilters = search !== "" || country !== "" || interest !== "" || stage !== "";
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members.filter((m) =>
      (q === "" || [m.fullName, m.email, m.phone, m.notes].some((v) => String(v ?? "").toLowerCase().includes(q))) &&
      (country === "" || m.country === country) &&
      (interest === "" || m.interest === interest) &&
      (stage === "" || m.status === stage),
    );
  }, [members, search, country, interest, stage]);

  function exportCsv() {
    if (filtered.length === 0) {
      setToast("Nothing to download. No members match the filters.");
      return;
    }
    const headers = ["Name", "Email", "Phone", "Country", "Interest", "Stage", "Wants to visit", "Trip length", "Free to travel", "Travels with", "Budget", "Notes", "Unsubscribed", "Joined"];
    const rows = filtered.map((m) => [
      m.fullName, m.email, m.phone ?? "", m.country, m.interest, familyStatusLabel(m.status),
      labelsFor(familyRegions, m.regions).join("; "), labelFor(familyTripLengths, m.tripLength),
      labelsFor(familyTravelTimes, m.travelTimes).join("; "), labelFor(familyTravelWith, m.travelWith),
      labelFor(familyBudgets, m.budget), m.notes ?? "", m.unsubscribedAt ? "Yes" : "", formatDate(m.createdAt),
    ]);
    const escape = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
    const csv = [headers, ...rows].map((r) => r.map(escape).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8;" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `transvista-family-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setToast(`Downloaded ${filtered.length} member${filtered.length === 1 ? "" : "s"}.`);
  }

  const newCount = stageCounts.new ?? 0;

  return (
    <div className="space-y-6">
      {/* At a glance */}
      <div className="grid gap-4 md:grid-cols-3">
        <Summary label="Family members" value={String(members.length)} sub={insights.joinedRecently ? `${insights.joinedRecently} joined in the last 30 days` : "Nobody new in the last 30 days"} />
        <Summary label="Can get trip emails" value={String(insights.reachable)} sub={members.length - insights.reachable ? `${members.length - insights.reachable} unsubscribed` : "Nobody has unsubscribed"} />
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Most wanted places</p>
          {insights.topRegions.length ? (
            <ol className="mt-3 space-y-1.5">
              {insights.topRegions.map((r, i) => (
                <li key={r.label} className="flex items-center justify-between gap-3 text-sm">
                  <span className="truncate text-slate-800"><span className="mr-2 tabular-nums text-slate-400">{i + 1}</span>{r.label}</span>
                  <span className="shrink-0 tabular-nums text-slate-500">{r.count}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-3 text-sm text-slate-500">Members haven&apos;t picked places yet.</p>
          )}
        </section>
      </div>

      {newCount > 0 && stage !== "new" && (
        <section className="flex flex-col gap-3 rounded-2xl border border-brand-orange-200 bg-brand-orange-50/60 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-brand-orange-600 shadow-sm"><UserPlus className="h-5 w-5" aria-hidden="true" /></span>
            <div>
              <p className="text-sm font-semibold text-slate-900">{newCount} {newCount === 1 ? "member hasn't" : "members haven't"} been contacted yet</p>
              <p className="mt-0.5 text-sm text-slate-600">A quick WhatsApp hello soon after they join makes them far more likely to travel with you.</p>
            </div>
          </div>
          <button type="button" onClick={() => setStage("new")} className="inline-flex h-9 shrink-0 items-center justify-center rounded-lg bg-brand-blue-600 px-3.5 text-sm font-semibold text-white transition-colors hover:bg-brand-blue-700">
            Show them
          </button>
        </section>
      )}

      {/* Stage strip, also the filter */}
      <section aria-label="Follow-up stage" className="rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
        <div className="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-6">
          <StageButton active={stage === ""} onClick={() => setStage("")} label="Everyone" count={members.length} hint="All Family members" />
          {familyStatuses.map((s) => (
            <StageButton key={s.value} active={stage === s.value} onClick={() => setStage(s.value)} label={s.label} dot={styleFor(s.value).dot}
              count={stageCounts[s.value] ?? 0} hint={styleFor(s.value).hint} warn={s.value === "new" && newCount > 0} />
          ))}
        </div>
      </section>

      {/* Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <label className="relative block flex-1">
          <span className="sr-only">Search members</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, email, phone or notes"
            className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-brand-blue-500 focus:ring-2 focus:ring-brand-blue-100" />
        </label>
        <div className="flex flex-wrap gap-2">
          <select value={country} onChange={(e) => setCountry(e.target.value)} aria-label="Filter by country"
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-brand-blue-500 focus:ring-2 focus:ring-brand-blue-100">
            <option value="">All countries</option>
            {countries.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select value={interest} onChange={(e) => setInterest(e.target.value)} aria-label="Filter by interest"
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-brand-blue-500 focus:ring-2 focus:ring-brand-blue-100">
            <option value="">All interests</option>
            {interests.map((i) => <option key={i} value={i}>{i}</option>)}
          </select>
          <button type="button" onClick={exportCsv}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50">
            <Download className="h-4 w-4" aria-hidden="true" />Download for Excel
          </button>
          <button type="button" onClick={() => setAnnouncing(true)}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-brand-blue-600 px-3.5 text-sm font-semibold text-white transition-colors hover:bg-brand-blue-700">
            <Megaphone className="h-4 w-4" aria-hidden="true" />Announce a trip
          </button>
        </div>
      </div>

      {/* Members */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 sm:px-5">
          <p className="text-sm font-semibold text-slate-900">{stage ? familyStatusLabel(stage) : "Everyone"}</p>
          <p className="text-xs text-slate-500">{filtered.length} of {members.length}</p>
        </div>
        {filtered.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <Users className="mx-auto h-7 w-7 text-slate-300" aria-hidden="true" />
            <p className="mt-2 text-sm font-semibold text-slate-800">
              {members.length === 0 ? "No Family members yet" : stage === "new" && !search && !country && !interest ? "Everyone has been contacted" : "No members match"}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              {members.length === 0 ? "People who join the TransVista Family on the website appear here." : hasFilters ? "Try another search or filter." : ""}
            </p>
            {hasFilters && (
              <button type="button" onClick={() => { setSearch(""); setCountry(""); setInterest(""); setStage(""); }}
                className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50">
                <X className="h-4 w-4" aria-hidden="true" />Clear filters
              </button>
            )}
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {filtered.map((m) => {
              const wants = labelsFor(familyRegions, m.regions);
              return (
                <li key={m.id} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-slate-50 sm:px-5">
                  <button type="button" onClick={() => setOpenId(m.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-label={`Open ${m.fullName}`}>
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm font-semibold text-slate-700" aria-hidden="true">{getInitials(m.fullName)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-900">{m.fullName}</span>
                        <StagePill status={m.status} />
                        {m.unsubscribedAt && <span className="text-xs text-slate-400">Unsubscribed</span>}
                      </span>
                      <span className="mt-0.5 block truncate text-sm text-slate-500">
                        {[m.country !== "—" ? m.country : null, wants.length ? `Wants ${wants.slice(0, 2).join(", ")}${wants.length > 2 ? ` +${wants.length - 2}` : ""}` : m.interest, `Joined ${formatDate(m.createdAt)}`].filter(Boolean).join(" · ")}
                      </span>
                      {m.notes && <span className="mt-0.5 block truncate text-xs text-slate-400">Note: {m.notes}</span>}
                    </span>
                  </button>
                  <div className="flex shrink-0 items-center gap-1">
                    {m.phone && (
                      <a href={whatsappChatLink(m.phone)} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${m.fullName}`} title="WhatsApp"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-emerald-600 transition-colors hover:bg-emerald-50">
                        <FaWhatsapp className="h-4 w-4" aria-hidden="true" />
                      </a>
                    )}
                    <a href={`mailto:${m.email}`} aria-label={`Email ${m.fullName}`} title="Email"
                      className="hidden h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 sm:inline-flex">
                      <Mail className="h-4 w-4" aria-hidden="true" />
                    </a>
                    <button type="button" onClick={() => setOpenId(m.id)} aria-label={`Open ${m.fullName}`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-900">
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {toast && (
        <div role="status" className="fixed bottom-6 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-2 rounded-full bg-slate-900 px-4 py-2.5 text-sm font-medium text-white shadow-lg">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />{toast}
        </div>
      )}

      {announcing && <FamilyAnnounce members={members} onClose={() => setAnnouncing(false)} />}

      {open && (
        <Sheet title={open.fullName} eyebrow="Family member" onClose={close}>
          <MemberDetail key={open.id} member={open} onToast={setToast} onDeleted={close} />
        </Sheet>
      )}
    </div>
  );
}

function Summary({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-sm font-medium text-slate-500">{label}</p>
      <p className="mt-2 text-3xl font-semibold tabular-nums text-slate-900">{value}</p>
      <p className="mt-1 text-xs text-slate-500">{sub}</p>
    </section>
  );
}

function StagePill({ status }: { status: string }) {
  const s = styleFor(status);
  return <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset", s.pill)}>{familyStatusLabel(status)}</span>;
}

function StageButton({ active, onClick, label, count, hint, dot, warn }: {
  active: boolean; onClick: () => void; label: string; count: number; hint: string; dot?: string; warn?: boolean;
}) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={cn("rounded-xl px-4 py-3 text-left transition-colors", active ? "bg-slate-900 text-white" : "hover:bg-slate-50")}>
      <span className={cn("flex items-center gap-2 text-xs font-semibold uppercase tracking-wider", active ? "text-white/70" : "text-slate-500")}>
        {dot && <span className={cn("h-2 w-2 rounded-full", dot)} aria-hidden="true" />}{label}
      </span>
      <span className={cn("mt-1 block text-2xl font-semibold tabular-nums", warn && !active && "text-brand-orange-700")}>{count}</span>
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

function MemberDetail({ member, onToast, onDeleted }: { member: CommunityMember; onToast: (t: string) => void; onDeleted: () => void }) {
  const router = useRouter();
  const [status, setStatus] = useState(member.status);
  const [notes, setNotes] = useState(member.notes ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const changed = status !== member.status || notes !== (member.notes ?? "");

  async function save() {
    setSaving(true);
    setError(null);
    try {
      unwrapActionResult(await updateFamilyMember(member.id, { status, notes }));
      onToast("Saved.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    setDeleting(true);
    setError(null);
    try {
      unwrapActionResult(await deleteMember(member.id));
      onToast("Member deleted.");
      onDeleted();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete.");
      setDeleting(false);
    }
  }

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(member.email);
      onToast("Email copied.");
    } catch {
      onToast("Could not copy the email.");
    }
  }

  const prefs: [string, string][] = [
    ["Wants to visit", labelsFor(familyRegions, member.regions).join(", ")],
    ["Trip length", labelFor(familyTripLengths, member.tripLength)],
    ["Free to travel", labelsFor(familyTravelTimes, member.travelTimes).join(", ")],
    ["Travels with", labelFor(familyTravelWith, member.travelWith)],
    ["Budget per trip", labelFor(familyBudgets, member.budget)],
  ];
  const filledPrefs = prefs.filter(([, v]) => v);

  return (
    <div className="space-y-4 p-5 sm:p-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-slate-100 font-semibold text-slate-700" aria-hidden="true">{getInitials(member.fullName)}</span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2"><StagePill status={member.status} /><InterestBadge interest={member.interest} /></div>
            <p className="mt-1 text-sm text-slate-500">{[member.country !== "—" ? member.country : null, `Joined ${formatDate(member.createdAt)}`].filter(Boolean).join(" · ")}</p>
          </div>
        </div>
        <dl className="mt-4 space-y-2 text-sm">
          <div className="flex justify-between gap-4"><dt className="text-slate-500">Email</dt><dd className="truncate font-medium text-slate-900">{member.email}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-slate-500">Phone</dt><dd className="font-medium text-slate-900">{member.phone ?? "Not given"}</dd></div>
          {member.lastEmailedAt && <div className="flex justify-between gap-4"><dt className="text-slate-500">Last trip email</dt><dd className="text-slate-900">{formatDate(member.lastEmailedAt)}</dd></div>}
          {member.unsubscribedAt && <div className="flex justify-between gap-4"><dt className="text-slate-500">Unsubscribed</dt><dd className="text-slate-900">{formatDate(member.unsubscribedAt)}</dd></div>}
        </dl>
        <div className="mt-4 flex flex-wrap gap-2">
          {member.phone && (
            <a href={whatsappChatLink(member.phone)} target="_blank" rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-700">
              <FaWhatsapp className="h-4 w-4" aria-hidden="true" />WhatsApp
            </a>
          )}
          <a href={`mailto:${member.email}`} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50">
            <Mail className="h-4 w-4" aria-hidden="true" />Email
          </a>
          <button type="button" onClick={copyEmail} className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100">
            <Copy className="h-4 w-4" aria-hidden="true" />Copy email
          </button>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="text-sm font-semibold text-slate-900">What they told us</h3>
        {filledPrefs.length ? (
          <dl className="mt-3 space-y-2 text-sm">
            {filledPrefs.map(([k, v]) => (
              <div key={k} className="grid grid-cols-[8rem_1fr] gap-3"><dt className="text-slate-500">{k}</dt><dd className="text-slate-900">{v}</dd></div>
            ))}
          </dl>
        ) : (
          <p className="mt-2 text-sm text-slate-500">They joined before the travel questions were added.</p>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="text-sm font-semibold text-slate-900">Follow-up</h3>
        <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Stage">
          {familyStatuses.map((s) => (
            <button key={s.value} type="button" onClick={() => setStatus(s.value)} aria-pressed={status === s.value}
              className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors", status === s.value ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200")}>
              <span className={cn("h-1.5 w-1.5 rounded-full", styleFor(s.value).dot)} aria-hidden="true" />{s.label}
            </button>
          ))}
        </div>
        <label className="mt-4 block">
          <span className="mb-1 block text-xs font-medium text-slate-500">Notes (only the team sees these)</span>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={4000}
            placeholder="18 Dec: WhatsApped about the Volta trip, will confirm by Friday."
            className="min-h-[100px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-brand-blue-500 focus:ring-2 focus:ring-brand-blue-100" />
        </label>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button type="button" onClick={save} disabled={!changed || saving}
            className="inline-flex h-10 items-center rounded-lg bg-brand-blue-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-blue-700 disabled:cursor-not-allowed disabled:opacity-50">
            {saving ? "Saving…" : "Save changes"}
          </button>
          {error && <span className="text-sm text-red-700">{error}</span>}
        </div>
      </section>

      <section className="rounded-2xl border border-red-200 bg-white p-5 shadow-sm">
        <h3 className="text-sm font-semibold text-red-700">Delete member</h3>
        <p className="mt-1 text-sm text-slate-600">Removes {member.fullName} and their details for good. This can&apos;t be undone.</p>
        {confirmDelete ? (
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={remove} disabled={deleting}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-red-600 px-3.5 text-sm font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-50">
              <Trash2 className="h-4 w-4" aria-hidden="true" />{deleting ? "Deleting…" : "Yes, delete for good"}
            </button>
            <button type="button" onClick={() => setConfirmDelete(false)} disabled={deleting}
              className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
              Cancel
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirmDelete(true)}
            className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 text-sm font-medium text-red-700 transition-colors hover:bg-red-50">
            <Trash2 className="h-4 w-4" aria-hidden="true" />Delete member…
          </button>
        )}
      </section>
    </div>
  );
}
