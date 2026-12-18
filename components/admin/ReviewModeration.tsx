"use client";

import { useMemo, useState, useTransition } from "react";
import { BadgeCheck, Check, Eye, EyeOff, ImageIcon, ImageOff, Lock, RotateCcw, Search, Star } from "lucide-react";
import { moderatePhoto, moderateReview } from "@/app/actions/reviews";
import { AdinkraAvatar, isAdinkraId } from "@/components/reviews/AdinkraAvatars";
import { cn } from "@/lib/utils";

export type AdminReview = {
  id: string;
  full_name: string;
  location: string | null;
  trip_name: string;
  rating: number;
  review: string;
  email: string | null;
  booking_reference: string | null;
  verified: boolean;
  status: "pending" | "approved" | "hidden";
  created_at: string;
  avatar_choice: string | null;
  photo_status: "none" | "pending" | "approved" | "removed";
  photo_path: string | null;
  photo_url: string | null;
  /** Short-lived link for staff to view a pending photo. */
  photo_preview?: string | null;
};

type Tab = AdminReview["status"] | "photos";

const when = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Accra" });

export default function ReviewModeration({ reviews }: { reviews: AdminReview[] }) {
  const [items, setItems] = useState(reviews);
  const pendingCount = items.filter((r) => r.status === "pending").length;
  const photoCount = items.filter((r) => r.photo_status === "pending").length;
  const [tab, setTab] = useState<Tab>(pendingCount ? "pending" : photoCount ? "photos" : "approved");
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const live = items.filter((r) => r.status === "approved");
  const stats = useMemo(() => {
    const avg = live.length ? Math.round((live.reduce((s, r) => s + r.rating, 0) / live.length) * 10) / 10 : null;
    const dist = [5, 4, 3, 2, 1].map((n) => ({ n, count: live.filter((r) => r.rating === n).length }));
    const verified = live.filter((r) => r.verified).length;
    return { avg, dist, verified };
  }, [live]);

  const counts: Record<Tab, number> = {
    pending: pendingCount,
    approved: live.length,
    hidden: items.filter((r) => r.status === "hidden").length,
    photos: photoCount,
  };
  const visible = items
    .filter((r) => (tab === "photos" ? r.photo_status === "pending" : r.status === tab))
    .filter((r) => {
      const q = query.trim().toLowerCase();
      return !q || [r.full_name, r.trip_name, r.review, r.location, r.email, r.booking_reference].some((v) => String(v ?? "").toLowerCase().includes(q));
    });

  function change(id: string, status: AdminReview["status"]) {
    setMessage(null);
    startTransition(async () => {
      const result = await moderateReview(id, status);
      if (result.success) {
        setItems((all) => all.map((r) => (r.id === id ? { ...r, status } : r)));
        setMessage({ ok: true, text: status === "approved" ? "Review is now live on the website." : status === "hidden" ? "Review hidden from the website." : "Review moved back to Waiting." });
      } else {
        setMessage({ ok: false, text: result.message || "Something went wrong." });
      }
    });
  }

  function photo(id: string, action: "approve" | "remove") {
    setMessage(null);
    startTransition(async () => {
      const result = await moderatePhoto(id, action);
      if (result.success) {
        setItems((all) => all.map((r) => (r.id === id
          ? { ...r, photo_status: action === "approve" ? "approved" : "removed", photo_url: action === "approve" ? (r.photo_preview ?? r.photo_url) : null, photo_path: action === "approve" ? r.photo_path : null }
          : r)));
        setMessage({ ok: true, text: action === "approve" ? "Photo approved. It now shows with the review." : "Photo removed and deleted." });
      } else {
        setMessage({ ok: false, text: result.message || "Something went wrong." });
      }
    });
  }

  const waiting = pendingCount + photoCount;

  return (
    <div className="space-y-6">
      {/* Summary: what the website shows, and what's waiting. */}
      <div className="grid gap-4 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Rating on the website</p>
          <div className="mt-2 flex flex-wrap items-end gap-x-6 gap-y-4">
            <div>
              <p className="flex items-baseline gap-2">
                <span className="text-4xl font-semibold tabular-nums text-slate-900">{stats.avg ?? "—"}</span>
                <span className="text-sm text-slate-500">out of 5</span>
              </p>
              <Stars rating={Math.round(stats.avg ?? 0)} />
              <p className="mt-1 text-xs text-slate-500">
                {live.length ? `${live.length} live ${live.length === 1 ? "review" : "reviews"} · ${stats.verified} verified traveller${stats.verified === 1 ? "" : "s"}` : "No live reviews yet"}
              </p>
            </div>
            <ul className="min-w-[180px] flex-1 space-y-1">
              {stats.dist.map((d) => (
                <li key={d.n} className="grid grid-cols-[2rem_1fr_1.5rem] items-center gap-2 text-xs text-slate-500">
                  <span className="flex items-center gap-0.5">{d.n}<Star className="h-3 w-3 fill-current" aria-hidden="true" /></span>
                  <span className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <span className="block h-full rounded-full bg-brand-orange-500" style={{ width: `${live.length ? (d.count / live.length) * 100 : 0}%` }} />
                  </span>
                  <span className="text-right tabular-nums">{d.count}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
        <section className={cn("rounded-2xl border p-5 shadow-sm", waiting ? "border-brand-orange-200 bg-brand-orange-50/60" : "border-slate-200 bg-white")}>
          <p className="text-sm font-medium text-slate-500">Waiting for you</p>
          <p className="mt-2 text-4xl font-semibold tabular-nums text-slate-900">{waiting}</p>
          <p className="mt-1 text-sm text-slate-600">
            {waiting
              ? [pendingCount && `${pendingCount} ${pendingCount === 1 ? "review" : "reviews"} to approve`, photoCount && `${photoCount} ${photoCount === 1 ? "photo" : "photos"} to check`].filter(Boolean).join(" · ")
              : "All caught up. Verified reviews go live on their own; others wait here."}
          </p>
          {waiting > 0 && (
            <button type="button" onClick={() => setTab(pendingCount ? "pending" : "photos")} className="mt-3 inline-flex h-9 items-center rounded-lg bg-brand-blue-600 px-3.5 text-sm font-semibold text-white transition-colors hover:bg-brand-blue-700">
              Review now
            </button>
          )}
        </section>
      </div>

      {/* Status strip, also the filter. */}
      <section aria-label="Review status" className="rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
        <div className="grid grid-cols-2 gap-1 sm:grid-cols-4">
          <StageButton active={tab === "pending"} onClick={() => setTab("pending")} dot="bg-brand-orange-500" label="Waiting" count={counts.pending} hint="Not verified, needs a look" warn={counts.pending > 0} />
          <StageButton active={tab === "photos"} onClick={() => setTab("photos")} dot="bg-violet-500" label="Photos" count={counts.photos} hint="Uploaded, not shown yet" warn={counts.photos > 0} />
          <StageButton active={tab === "approved"} onClick={() => setTab("approved")} dot="bg-emerald-500" label="Live" count={counts.approved} hint="On transvistaafrica.com" />
          <StageButton active={tab === "hidden"} onClick={() => setTab("hidden")} dot="bg-slate-400" label="Hidden" count={counts.hidden} hint="Not on the website" muted />
        </div>
      </section>

      <label className="relative block">
        <span className="sr-only">Search reviews</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, trip or words in the review"
          className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-brand-blue-500 focus:ring-2 focus:ring-brand-blue-100" />
      </label>

      {message && <p role="status" className={cn("rounded-lg px-3 py-2 text-sm font-medium", message.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700")}>{message.text}</p>}

      {visible.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 px-5 py-10 text-center">
          <Star className="mx-auto h-7 w-7 text-slate-300" aria-hidden="true" />
          <p className="mt-2 text-sm font-semibold text-slate-800">
            {query ? "No reviews match" : tab === "pending" || tab === "photos" ? "All caught up" : tab === "hidden" ? "No hidden reviews" : "No live reviews yet"}
          </p>
          <p className="mt-1 text-sm text-slate-500">
            {query ? "Try another name or word." : tab === "pending" ? "New reviews from unverified travellers will wait here for you." : tab === "photos" ? "Photos travellers upload with their review wait here until you approve them." : tab === "hidden" ? "Reviews you hide stay here, so you can publish them again later." : "Reviews appear on the website once approved."}
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {visible.map((r) => (
            <li key={r.id} className="rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="p-4 sm:p-5">
                <div className="flex items-start gap-3">
                  <Avatar review={r} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                      <p className="flex flex-wrap items-center gap-2 font-semibold text-slate-900">
                        {r.full_name}
                        {r.verified && <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800 ring-1 ring-inset ring-emerald-200"><BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />Verified traveller</span>}
                      </p>
                      <Stars rating={r.rating} />
                    </div>
                    <p className="mt-0.5 text-sm text-slate-500">{[r.trip_name, r.location, when.format(new Date(r.created_at))].filter(Boolean).join(" · ")}</p>
                  </div>
                </div>
                <p className="mt-3 whitespace-pre-line text-[15px] leading-7 text-slate-700">{r.review}</p>
                <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-400">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  Private, never shown: {r.email || "no email given"}{r.booking_reference ? ` · ref ${r.booking_reference}` : ""}
                </p>

                {r.photo_status === "pending" && (
                  <div className="mt-4 flex flex-wrap items-center gap-4 rounded-xl border border-violet-200 bg-violet-50/60 p-3">
                    {r.photo_preview ? (
                      // eslint-disable-next-line @next/next/no-img-element -- private, short-lived staff preview
                      <img src={r.photo_preview} alt={`Photo uploaded by ${r.full_name}`} className="h-20 w-20 rounded-full object-cover" />
                    ) : (
                      <span className="flex h-20 w-20 items-center justify-center rounded-full bg-white text-slate-300"><ImageIcon className="h-6 w-6" aria-hidden="true" /></span>
                    )}
                    <div>
                      <p className="text-sm font-semibold text-slate-900">Photo waiting for approval</p>
                      <p className="text-xs text-slate-600">Approve only a clear, appropriate photo of the person who wrote the review.</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button type="button" disabled={pending} onClick={() => photo(r.id, "approve")}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />Approve photo
                        </button>
                        <button type="button" disabled={pending} onClick={() => photo(r.id, "remove")}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
                          <ImageOff className="h-3.5 w-3.5" aria-hidden="true" />Remove photo
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 bg-slate-50/60 px-4 py-3 sm:px-5">
                {r.status !== "approved" && (
                  <button type="button" disabled={pending} onClick={() => change(r.id, "approved")}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-blue-600 px-3.5 text-sm font-semibold text-white transition-colors hover:bg-brand-blue-700 disabled:opacity-50">
                    <Eye className="h-4 w-4" aria-hidden="true" />{r.status === "hidden" ? "Publish again" : "Approve and publish"}
                  </button>
                )}
                {r.status !== "hidden" && (
                  <button type="button" disabled={pending} onClick={() => change(r.id, "hidden")}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50">
                    <EyeOff className="h-4 w-4" aria-hidden="true" />{r.status === "approved" ? "Hide from website" : "Hide"}
                  </button>
                )}
                {r.status === "hidden" && (
                  <button type="button" disabled={pending} onClick={() => change(r.id, "pending")}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-slate-600 transition-colors hover:bg-white disabled:opacity-50">
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />Back to Waiting
                  </button>
                )}
                {r.photo_status === "approved" && (
                  <button type="button" disabled={pending} onClick={() => photo(r.id, "remove")}
                    className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-slate-500 transition-colors hover:bg-white hover:text-red-700 disabled:opacity-50">
                    <ImageOff className="h-4 w-4" aria-hidden="true" />Remove photo
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Avatar({ review: r }: { review: AdminReview }) {
  return (
    <div className="h-11 w-11 shrink-0 overflow-hidden rounded-full bg-slate-100">
      {r.photo_status === "approved" && r.photo_url ? (
        // eslint-disable-next-line @next/next/no-img-element -- staff view of an approved photo
        <img src={r.photo_url} alt="" className="h-full w-full object-cover" />
      ) : isAdinkraId(r.avatar_choice) ? (
        <AdinkraAvatar id={r.avatar_choice} size={44} />
      ) : (
        <span className="flex h-full w-full items-center justify-center text-sm font-semibold text-slate-600">{r.full_name.slice(0, 1).toUpperCase()}</span>
      )}
    </div>
  );
}

function Stars({ rating }: { rating: number }) {
  return (
    <span className="mt-1 flex gap-0.5" role="img" aria-label={`Rated ${rating} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => <Star key={n} className={cn("h-4 w-4", n <= rating ? "fill-brand-orange-500 text-brand-orange-500" : "text-slate-200")} aria-hidden="true" />)}
    </span>
  );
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
