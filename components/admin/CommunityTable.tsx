"use client";

import { unwrapActionResult } from "@/lib/actions/result";
import { useMemo, useState, useEffect } from "react";
import {
  Search,
  MoreVertical,
  Eye,
  Copy,
  Trash2,
  X,
  CheckCircle2,
  Mail,
  Phone,
  MapPin,
  User,
  Tag,
  Download,
  Users,
  Filter,
  Megaphone,
  Compass,
  CalendarDays,
  Wallet,
} from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import FamilyAnnounce from "@/components/admin/FamilyAnnounce";
import { StatusBadge, buttonClass } from "@/components/admin/ui";
import { updateFamilyMember } from "@/app/actions/family";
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
import InterestBadge from "@/components/admin/InterestBadge";
import { deleteMember } from "@/app/actions/community";
import { useRouter } from "next/navigation";
import type { CommunityMember } from "@/lib/dashboard/getCommunityMembers";

interface CommunityTableProps {
  members: CommunityMember[];
}

/** Map a member's interest to a soft initials avatar color. */
const avatarStyles: Record<string, string> = {
  Traveler: "bg-brand-blue-100 text-brand-blue-700",
  Partner: "bg-green-100 text-green-700",
  Investor: "bg-purple-100 text-purple-700",
  "Transport Provider": "bg-brand-orange-100 text-brand-orange-800",
  "Tour Operator": "bg-amber-100 text-amber-700",
  "Tour Guide": "bg-cyan-100 text-cyan-700",
  "Hotel / Accommodation": "bg-rose-100 text-rose-700",
  "Business Partner": "bg-teal-100 text-teal-700",
  "Tourism Organization": "bg-indigo-100 text-indigo-700",
  Student: "bg-lime-100 text-lime-700",
  Other: "bg-slate-200 text-slate-700",
};

/** Derive two initials from a full name. */
function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * CommunityTable
 *
 * Client component that renders a premium, searchable, filterable table of
 * community members. Search covers name + email; country and interest are
 * filtered via dropdowns whose options come from the data itself.
 *
 * Each row has an action menu (⋮) offering:
 *   - View Details
 *   - Copy Email
 *   - Delete Member (with confirmation dialog)
 *
 * Toolbar also includes an Export CSV button that downloads the currently
 * filtered set of members as a spreadsheet-ready file.
 *
 * Mobile-friendly: the table scrolls horizontally instead of squeezing.
 */
export default function CommunityTable({ members }: CommunityTableProps) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [country, setCountry] = useState("");
  const [interest, setInterest] = useState("");
  const [stage, setStage] = useState("");
  const [announcing, setAnnouncing] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [detailMember, setDetailMember] = useState<CommunityMember | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CommunityMember | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Close the action menu when clicking outside it.
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as HTMLElement;

      if (!target.closest("[data-member-action-menu]")) {
        setOpenMenuId(null);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  // Auto-dismiss toast after 3 seconds.
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(timer);
  }, [toast]);

  // Derive filter options dynamically from the data — never hardcode.
  const countries = useMemo(
    () =>
      Array.from(new Set(members.map((m) => m.country).filter(Boolean))).sort(),
    [members],
  );
  const interests = useMemo(
    () =>
      Array.from(new Set(members.map((m) => m.interest).filter(Boolean))).sort(),
    [members],
  );

  const stageCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const m of members) counts[m.status] = (counts[m.status] ?? 0) + 1;
    return counts;
  }, [members]);

  const hasActiveFilters = search !== "" || country !== "" || interest !== "" || stage !== "";

  // Client-side filtering — instant, fine for small datasets.
  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();

    return members.filter((member) => {
      const matchesSearch =
        query === "" ||
        member.fullName.toLowerCase().includes(query) ||
        member.email.toLowerCase().includes(query);

      const matchesCountry = country === "" || member.country === country;
      const matchesInterest = interest === "" || member.interest === interest;
      const matchesStage = stage === "" || member.status === stage;

      return matchesSearch && matchesCountry && matchesInterest && matchesStage;
    });
  }, [members, search, country, interest, stage]);

  /** Export the currently filtered members as a CSV file. */
  function exportCsv() {
    if (filtered.length === 0) {
      setToast("Nothing to export — no members match the current filters.");
      return;
    }

    const headers = ["Name", "Email", "Phone", "Country", "Interest", "Stage", "Wants to visit", "Trip length", "Free to travel", "Travels with", "Budget", "Unsubscribed", "Joined"];
    const rows = filtered.map((member) => [
      member.fullName,
      member.email,
      member.phone ?? "",
      member.country,
      member.interest,
      familyStatusLabel(member.status),
      labelsFor(familyRegions, member.regions).join("; "),
      labelFor(familyTripLengths, member.tripLength),
      labelsFor(familyTravelTimes, member.travelTimes).join("; "),
      labelFor(familyTravelWith, member.travelWith),
      labelFor(familyBudgets, member.budget),
      member.unsubscribedAt ? "Yes" : "",
      formatDate(member.createdAt),
    ]);

    // Properly escape CSV fields (quotes, commas, newlines).
    const escape = (value: string) => {
      const needsQuoting = /[",\n\r]/.test(value);
      const sanitized = value.replace(/"/g, '""');
      return needsQuoting ? `"${sanitized}"` : sanitized;
    };

    const csv = [headers, ...rows]
      .map((row) => row.map(escape).join(","))
      .join("\n");

    const blob = new Blob([`\uFEFF${csv}`], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `transvista-community-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setToast(
      `Exported ${filtered.length} member${filtered.length === 1 ? "" : "s"} to CSV.`,
    );
  }

  /** Copy a member's email address to the clipboard. */
  async function copyEmail(email: string) {
    try {
      await navigator.clipboard.writeText(email);
      setToast("Email copied to clipboard.");
    } catch {
      setToast("Could not copy email.");
    }
    setOpenMenuId(null);
  }

  /** Confirm and delete a member via the server action. */
  async function confirmDelete() {
    if (!deleteTarget || isDeleting) return;

    setIsDeleting(true);

    try {
      unwrapActionResult(await deleteMember(deleteTarget.id));

      setDeleteTarget(null);
      setOpenMenuId(null);

      setToast("Member deleted successfully.");

      router.refresh();
    } catch (err) {
      console.error("[CommunityTable] Delete failed:", err);

      setToast(
        err instanceof Error
          ? err.message
          : "Failed to delete member.",
      );
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(19,30,69,0.04),0_8px_24px_-16px_rgba(19,30,69,0.12)]">
      {/* ── Toolbar: search + filters + export ── */}
      <div className="flex flex-col gap-4 border-b border-slate-100 p-5 sm:p-6 2xl:flex-row 2xl:items-center 2xl:justify-between">
        {/* Summary + Search */}
        <div className="flex flex-1 flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-blue-600 to-brand-blue-700 text-white shadow-sm">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Community Members
              </p>
              <p className="text-xs text-slate-500">
                {filtered.length} of {members.length} shown
              </p>
            </div>
          </div>

          {/* Search */}
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or email…"
              aria-label="Search community members"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 transition-all focus:border-brand-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-blue-600/20"
            />
          </div>
        </div>

        {/* Filters + Export */}
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-slate-400" />
            <select
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              aria-label="Filter by country"
              className="rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2.5 text-sm text-slate-700 transition-all focus:border-brand-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-blue-600/20"
            >
              <option value="">All Countries</option>
              {countries.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={interest}
              onChange={(e) => setInterest(e.target.value)}
              aria-label="Filter by interest"
              className="rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2.5 text-sm text-slate-700 transition-all focus:border-brand-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-blue-600/20"
            >
              <option value="">All Interests</option>
              {interests.map((i) => (
                <option key={i} value={i}>
                  {i}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setAnnouncing(true)}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-orange-600 px-4 py-2.5 text-sm font-semibold text-brand-blue-700 shadow-sm transition-all hover:bg-brand-orange-700"
          >
            <Megaphone className="h-4 w-4" />
            Announce a trip
          </button>

          {/* Export CSV */}
          <button
            type="button"
            onClick={exportCsv}
            aria-label="Export members to CSV"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/30"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>
        </div>
      </div>

      {/* ── Stage tabs ── */}
      <div className="flex flex-wrap gap-2 border-b border-slate-100 px-5 py-3 sm:px-6" role="tablist" aria-label="Follow-up stage">
        {[{ value: "", label: "All" }, ...familyStatuses].map((s) => {
          const count = s.value === "" ? members.length : (stageCounts[s.value] ?? 0);
          const on = stage === s.value;
          return (
            <button
              key={s.value || "all"}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setStage(s.value)}
              className={
                on
                  ? "rounded-full border border-brand-blue-600 bg-brand-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors"
                  : "rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-slate-300"
              }
            >
              {s.label} <span className={on ? "text-white/80" : "text-slate-400"}>{count}</span>
            </button>
          );
        })}
      </div>

      {/* ── Table ── */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[860px] border-collapse text-left">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80">
              <th className="px-6 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Member
              </th>
              <th className="px-6 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Stage
              </th>
              <th className="px-6 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Email
              </th>
              <th className="px-6 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Phone
              </th>
              <th className="px-6 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Country
              </th>
              <th className="px-6 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Interest
              </th>
              <th className="px-6 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Joined
              </th>
              <th className="px-6 py-3.5 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((member) => {
              const avatarColor =
                avatarStyles[member.interest] ?? avatarStyles.Other;

              return (
                <tr
                  key={member.id}
                  className="group transition-colors hover:bg-slate-50/70"
                >
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${avatarColor}`}
                        aria-hidden="true"
                      >
                        {getInitials(member.fullName)}
                      </div>
                      <span className="text-sm font-semibold text-slate-900">
                        {member.fullName}
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-col items-start gap-1">
                      <StatusBadge status={member.status} label={familyStatusLabel(member.status)} />
                      {member.unsubscribedAt && (
                        <span className="text-[11px] font-medium text-slate-400">Unsubscribed</span>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-sm">
                    <a
                      href={`mailto:${member.email}`}
                      className="text-brand-blue-600 transition-colors hover:text-brand-blue-700 hover:underline"
                    >
                      {member.email}
                    </a>
                  </td>
                  <td className="px-6 py-4 text-sm text-slate-500">
                    {member.phone ? (
                      <a
                        href={whatsappChatLink(member.phone)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 whitespace-nowrap text-slate-600 hover:text-emerald-700"
                        title="Open WhatsApp chat"
                      >
                        <FaWhatsapp className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                        {member.phone}
                      </a>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-6 py-4 text-sm text-slate-700">
                    {member.country}
                  </td>
                  <td className="px-6 py-4">
                    <InterestBadge interest={member.interest} />
                  </td>
                  <td className="px-6 py-4 text-sm text-slate-500">
                    {formatDate(member.createdAt)}
                  </td>
                  <td className="px-6 py-4 text-right">
                    {/* Row action menu */}
                    <div
                      className="relative inline-block"
                      data-member-action-menu
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setOpenMenuId((prev) =>
                            prev === member.id ? null : member.id,
                          )
                        }
                        aria-label={`Actions for ${member.fullName}`}
                        aria-haspopup="menu"
                        aria-expanded={openMenuId === member.id}
                        className="rounded-lg p-1.5 text-slate-400 transition-colors group-hover:text-slate-600 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue-600"
                      >
                        <MoreVertical className="h-4 w-4" />
                      </button>

                      {openMenuId === member.id && (
                        <div
                          role="menu"
                          className="absolute right-0 z-20 mt-1 w-44 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-[0_10px_40px_-10px_rgba(19,30,69,0.25)]"
                        >
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setDetailMember(member);
                              setOpenMenuId(null);
                            }}
                            className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-sm text-slate-700 transition-colors hover:bg-slate-50"
                          >
                            <Eye className="h-4 w-4 text-slate-400" />
                            View Details
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => copyEmail(member.email)}
                            className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-sm text-slate-700 transition-colors hover:bg-slate-50"
                          >
                            <Copy className="h-4 w-4 text-slate-400" />
                            Copy Email
                          </button>
                          <div className="my-1 border-t border-slate-100" />
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setDeleteTarget(member);
                              setOpenMenuId(null);
                            }}
                            className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-sm text-red-600 transition-colors hover:bg-red-50"
                          >
                            <Trash2 className="h-4 w-4" />
                            Delete Member
                          </button>
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {/* Empty state */}
        {filtered.length === 0 && (
          <div className="flex flex-col items-center justify-center px-6 py-20 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-slate-100">
              <Users className="h-7 w-7 text-slate-400" />
            </div>
            <p className="mt-4 text-sm font-semibold text-slate-900">
              {members.length === 0
                ? "No community members yet."
                : "No members found."}
            </p>
            <p className="mt-1 max-w-sm text-sm text-slate-500">
              {members.length === 0
                ? "Waitlist members will appear here once they join."
                : "Try adjusting your search or filters."}
            </p>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setCountry("");
                  setInterest("");
                  setStage("");
                }}
                className="mt-5 inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
              >
                <X className="h-4 w-4" />
                Clear filters
              </button>
            )}
          </div>
        )}
      </div>

      {/* ── Footer bar ── */}
      <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/60 px-6 py-3.5">
        <p className="text-xs text-slate-500">
          Showing{" "}
          <span className="font-semibold text-slate-700">
            {filtered.length}
          </span>{" "}
          of{" "}
          <span className="font-semibold text-slate-700">{members.length}</span>{" "}
          members
        </p>
        <p className="hidden text-xs text-slate-400 sm:block">
          Data refreshes automatically
        </p>
      </div>

      {/* ── Toast notification ── */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-slate-900 px-4 py-2.5 text-sm font-medium text-white shadow-lg">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          {toast}
        </div>
      )}

      {announcing && (
        <FamilyAnnounce members={members} onClose={() => setAnnouncing(false)} />
      )}

      {/* ── View Details modal ── */}
      {detailMember && (
        <MemberDetailModal
          member={detailMember}
          onClose={() => setDetailMember(null)}
        />
      )}

      {/* ── Delete confirmation modal ── */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-dialog-title"
        >
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => !isDeleting && setDeleteTarget(null)}
            aria-hidden="true"
          />
          <div className="relative w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50">
              <Trash2 className="h-6 w-6 text-red-600" />
            </div>
            <h2
              id="delete-dialog-title"
              className="mt-4 text-lg font-semibold text-slate-900"
            >
              Delete this waitlist member?
            </h2>
            <p className="mt-1.5 text-sm text-slate-500">
              <span className="font-medium text-slate-700">
                {deleteTarget.fullName}
              </span>{" "}
              ({deleteTarget.email}) will be permanently removed. This action
              cannot be undone.
            </p>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={isDeleting}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={isDeleting}
                className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-50"
              >
                {isDeleting ? "Deleting…" : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * MemberDetailModal
 *
 * Shows a member's full details in a premium modal dialog.
 */
function MemberDetailModal({
  member,
  onClose,
}: {
  member: CommunityMember;
  onClose: () => void;
}) {
  const avatarColor = avatarStyles[member.interest] ?? avatarStyles.Other;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-dialog-title"
    >
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-100 bg-slate-50/80 px-6 py-5">
          <div className="flex items-center gap-4">
            <div
              className={`flex h-12 w-12 items-center justify-center rounded-full text-sm font-bold ${avatarColor}`}
              aria-hidden="true"
            >
              {getInitials(member.fullName)}
            </div>
            <div>
              <h2
                id="detail-dialog-title"
                className="text-lg font-semibold text-slate-900"
              >
                {member.fullName}
              </h2>
              <div className="mt-1">
                <InterestBadge interest={member.interest} />
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue-600"
            aria-label="Close details"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-1 px-6 py-5">
          <DetailRow icon={Mail} label="Email" value={member.email} isLink />
          <DetailRow icon={Phone} label="Phone" value={member.phone ?? "—"} />
          <DetailRow icon={MapPin} label="Country" value={member.country} />
          <DetailRow icon={Tag} label="Interest" value={member.interest} />
          {member.regions.length > 0 && (
            <DetailRow icon={Compass} label="Wants to visit" value={labelsFor(familyRegions, member.regions).join(", ")} />
          )}
          {(member.tripLength || member.travelTimes.length > 0) && (
            <DetailRow
              icon={CalendarDays}
              label="Trips and timing"
              value={[labelFor(familyTripLengths, member.tripLength), ...labelsFor(familyTravelTimes, member.travelTimes)].filter(Boolean).join(" · ")}
            />
          )}
          {member.travelWith && (
            <DetailRow icon={Users} label="Travels with" value={labelFor(familyTravelWith, member.travelWith)} />
          )}
          {member.budget && (
            <DetailRow icon={Wallet} label="Budget per trip" value={labelFor(familyBudgets, member.budget)} />
          )}
          <DetailRow
            icon={CheckCircle2}
            label="Joined"
            value={formatDate(member.createdAt)}
          />
          {member.lastEmailedAt && (
            <DetailRow icon={Mail} label="Last trip email" value={formatDate(member.lastEmailedAt)} />
          )}
          {member.unsubscribedAt && (
            <DetailRow icon={X} label="Unsubscribed" value={formatDate(member.unsubscribedAt)} />
          )}
          <MemberEditor member={member} />
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-slate-100 bg-slate-50/60 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * DetailRow
 *
 * A labeled row inside the MemberDetails modal.
 */
function DetailRow({
  icon: Icon,
  label,
  value,
  isLink,
}: {
  icon: typeof User;
  label: string;
  value: string;
  isLink?: boolean;
}) {
  return (
    <div className="flex items-center gap-3 border-b border-slate-50 py-3 last:border-b-0">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100">
        <Icon className="h-4 w-4 text-slate-500" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
          {label}
        </p>
        {isLink && value !== "—" ? (
          <a
            href={`mailto:${value}`}
            className="break-all text-sm font-medium text-brand-blue-600 hover:text-brand-blue-700 hover:underline"
          >
            {value}
          </a>
        ) : (
          <p className="break-words text-sm font-medium text-slate-900">
            {value}
          </p>
        )}
      </div>
    </div>
  );
}

/**
 * Format an ISO date string to a short readable format.
 * e.g. "2 Aug 2026"
 */
function formatDate(isoString: string): string {
  const date = new Date(isoString);
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/**
 * MemberEditor
 *
 * Stage and notes for one Family member, saved with updateFamilyMember.
 */
function MemberEditor({ member }: { member: CommunityMember }) {
  const router = useRouter();
  const [status, setStatus] = useState(member.status);
  const [notes, setNotes] = useState(member.notes ?? "");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const changed = status !== member.status || notes !== (member.notes ?? "");

  async function save() {
    setSaving(true);
    setMessage(null);
    try {
      unwrapActionResult(await updateFamilyMember(member.id, { status, notes }));
      setMessage({ tone: "ok", text: "Saved." });
      router.refresh();
    } catch (err) {
      setMessage({ tone: "error", text: err instanceof Error ? err.message : "Could not save." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-3 pt-4">
      <label className="block">
        <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-400">Stage</span>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-brand-blue-500 focus:outline-none"
        >
          {familyStatuses.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-400">Notes</span>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          maxLength={4000}
          placeholder="18 Dec: WhatsApped about the Volta trip, will confirm by Friday."
          className="min-h-[90px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-blue-500 focus:outline-none"
        />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={save} disabled={!changed || saving} className={buttonClass("primary")}>
          {saving ? "Saving…" : "Save changes"}
        </button>
        {member.phone && (
          <a
            href={whatsappChatLink(member.phone)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:underline"
          >
            <FaWhatsapp className="h-4 w-4" aria-hidden="true" />
            WhatsApp
          </a>
        )}
        {message && (
          <span className={message.tone === "ok" ? "text-sm text-emerald-700" : "text-sm text-red-700"}>{message.text}</span>
        )}
      </div>
    </div>
  );
}
