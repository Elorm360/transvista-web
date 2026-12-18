"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, Download, Mail, MapPin, MessageSquareHeart, Search, Target } from "lucide-react";
import {
  categoryAverages,
  destinationDemand,
  needsAttention,
  nps,
  npsLabel,
  toCsv,
  travelAgain,
  weakestCategory,
  average,
  type FeedbackRow,
} from "@/lib/dashboard/feedbackStats";

export type EventOption = { slug: string; title: string; date: string | null; eligible: number | null };

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Accra" });

function scoreColour(avg: number | null) {
  if (avg === null) return "bg-slate-300";
  if (avg >= 4.5) return "bg-emerald-500";
  if (avg >= 3.5) return "bg-brand-blue-600";
  if (avg >= 2.5) return "bg-amber-500";
  return "bg-red-500";
}

function Kpi({ label, value, sub, tone = "neutral" }: { label: string; value: string; sub?: string; tone?: "neutral" | "good" | "warn" }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-sm font-medium text-slate-500">{label}</p>
      <p className={`mt-2 text-3xl font-semibold tabular-nums ${tone === "good" ? "text-emerald-700" : tone === "warn" ? "text-brand-orange-700" : "text-slate-900"}`}>{value}</p>
      {sub && <p className="mt-1 text-xs leading-5 text-slate-500">{sub}</p>}
    </div>
  );
}

const initials = (name: string) => name.split(/\s+/).filter(Boolean).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
const pill = (active: boolean) => `inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${active ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`;

export default function FeedbackDashboard({ rows, events }: { rows: FeedbackRow[]; events: EventOption[] }) {
  const [eventSlug, setEventSlug] = useState<string>(events.length === 1 ? events[0].slug : "all");
  const [filter, setFilter] = useState<"all" | "attention" | "promoters">("all");
  const [query, setQuery] = useState("");

  const scoped = useMemo(() => (eventSlug === "all" ? rows : rows.filter((r) => r.event_slug === eventSlug)), [rows, eventSlug]);
  const eligible = eventSlug === "all"
    ? events.reduce((sum, e) => sum + (e.eligible ?? 0), 0)
    : events.find((e) => e.slug === eventSlug)?.eligible ?? 0;

  const stats = useMemo(() => ({
    overall: average(scoped, "overall_rating"),
    nps: nps(scoped),
    again: travelAgain(scoped),
    categories: categoryAverages(scoped),
    weakest: weakestCategory(scoped),
    demand: destinationDemand(scoped),
  }), [scoped]);

  const responseRate = eligible ? Math.round((scoped.length / eligible) * 100) : null;
  const attentionCount = scoped.filter(needsAttention).length;

  const visible = scoped
    .filter((r) => (filter === "attention" ? needsAttention(r) : filter === "promoters" ? r.recommendation_score >= 9 : true))
    .filter((r) => {
      const q = query.trim().toLowerCase();
      if (!q) return true;
      return [r.full_name, r.email, r.booking_reference, r.favourite_part, r.improvement_suggestion, r.next_destination_interest]
        .some((v) => String(v ?? "").toLowerCase().includes(q));
    });

  function exportCsv() {
    const blob = new Blob(["\ufeff" + toCsv(scoped)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `transvista-feedback-${eventSlug}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (!rows.length) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 px-5 py-12 text-center">
        <MessageSquareHeart className="mx-auto h-7 w-7 text-slate-300" aria-hidden="true" />
        <p className="mt-2 text-sm font-semibold text-slate-800">No feedback yet</p>
        <p className="mt-1 text-sm text-slate-500">After each trip, share the feedback link with travellers who paid. Their answers show here.</p>
      </div>
    );
  }

  const n = stats.nps;
  const pct = (x: number) => (n.total ? (x / n.total) * 100 : 0);
  const selected = events.find((e) => e.slug === eventSlug);

  return (
    <div className="space-y-6">
      {/* Which trip, and export */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {events.length <= 4 ? (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Choose a trip">
            {events.length > 1 && <button type="button" onClick={() => setEventSlug("all")} className={pill(eventSlug === "all")} aria-pressed={eventSlug === "all"}>All trips</button>}
            {events.map((e) => (
              <button key={e.slug} type="button" onClick={() => setEventSlug(e.slug)} className={pill(eventSlug === e.slug)} aria-pressed={eventSlug === e.slug}>
                {e.title}
              </button>
            ))}
          </div>
        ) : (
          <label className="flex items-center gap-2 text-sm text-slate-600">
            Trip
            <select value={eventSlug} onChange={(e) => setEventSlug(e.target.value)}
              className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-brand-blue-500 focus:ring-2 focus:ring-brand-blue-100">
              <option value="all">All trips</option>
              {events.map((e) => <option key={e.slug} value={e.slug}>{e.title}</option>)}
            </select>
          </label>
        )}
        <button type="button" onClick={exportCsv}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50">
          <Download className="h-4 w-4" aria-hidden="true" />Download for Excel
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Responses" value={String(scoped.length)}
          sub={responseRate !== null ? `${responseRate}% of ${eligible} paid travellers${selected ? "" : " across these trips"}` : "Paid traveller count not available"} />
        <Kpi label="Overall rating" value={stats.overall !== null ? `${stats.overall} / 5` : "—"} tone={stats.overall !== null && stats.overall >= 4.5 ? "good" : stats.overall !== null && stats.overall < 3.5 ? "warn" : "neutral"}
          sub="Average of every response" />
        <Kpi label="Net Promoter Score" value={n.score !== null ? (n.score > 0 ? `+${n.score}` : String(n.score)) : "—"} tone={n.score !== null && n.score >= 50 ? "good" : n.score !== null && n.score < 0 ? "warn" : "neutral"}
          sub={`${npsLabel(n.score)}. Scale −100 to +100`} />
        <Kpi label="Would travel again" value={stats.again.yesPercent !== null ? `${stats.again.yesPercent}%` : "—"}
          sub={`${stats.again.yes} yes · ${stats.again.maybe} maybe · ${stats.again.no} no`} />
      </div>

      {stats.weakest && (
        <section className="flex items-start gap-3 rounded-2xl border border-brand-orange-200 bg-brand-orange-50/60 p-4 sm:p-5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-brand-orange-600 shadow-sm"><Target className="h-5 w-5" aria-hidden="true" /></span>
          <div>
            <p className="text-sm font-semibold text-slate-900">Improve next: {stats.weakest.label}</p>
            <p className="mt-0.5 text-sm text-slate-600">It&apos;s the lowest-scoring part of the trip ({stats.weakest.average} / 5). Lifting it will improve the overall experience the most.</p>
          </div>
        </section>
      )}

      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-sm font-semibold text-slate-900">How each part of the trip scored</h2>
          <p className="mt-0.5 text-xs text-slate-500">Average out of 5</p>
          <ul className="mt-5 space-y-4">
            {stats.categories.map((c) => (
              <li key={c.key}>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-700">{c.label}</span>
                  <span className="font-semibold tabular-nums text-slate-900">{c.average ?? "—"}</span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div className={`h-full rounded-full ${scoreColour(c.average)}`} style={{ width: `${((c.average ?? 0) / 5) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-sm font-semibold text-slate-900">Would they recommend TransVista?</h2>
          <p className="mt-0.5 text-xs text-slate-500">From the 0–10 &ldquo;recommend to a friend&rdquo; question</p>
          <div className="mt-5 flex h-3 overflow-hidden rounded-full bg-slate-100">
            <div className="bg-emerald-500" style={{ width: `${pct(n.promoters)}%` }} />
            <div className="bg-slate-300" style={{ width: `${pct(n.passives)}%` }} />
            <div className="bg-red-400" style={{ width: `${pct(n.detractors)}%` }} />
          </div>
          <dl className="mt-5 space-y-3 text-sm">
            {[
              ["bg-emerald-500", "Promoters (9–10)", n.promoters, "Likely to recommend you"],
              ["bg-slate-300", "Passives (7–8)", n.passives, "Happy, but not enthusiastic"],
              ["bg-red-400", "Detractors (0–6)", n.detractors, "Unhappy: follow up personally"],
            ].map(([dot, label, count, hint]) => (
              <div key={String(label)} className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${dot}`} aria-hidden="true" />
                  <div><dt className="text-slate-800">{label}</dt><dd className="text-xs text-slate-500">{hint}</dd></div>
                </div>
                <span className="font-semibold tabular-nums text-slate-900">{String(count)}</span>
              </div>
            ))}
          </dl>
          <p className="mt-5 border-t border-slate-100 pt-4 text-xs leading-5 text-slate-500">
            Score = % promoters − % detractors. Above +50 is excellent for travel.
          </p>
        </section>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900"><MapPin className="h-4 w-4 text-slate-400" aria-hidden="true" />Where travellers want to go next</h2>
        <p className="mt-0.5 text-xs text-slate-500">From &ldquo;What destination would you like next?&rdquo;. Use it to plan upcoming trips.</p>
        {stats.demand.ranked.length === 0 && stats.demand.other.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">No suggestions yet.</p>
        ) : (
          <>
            <ul className="mt-5 space-y-3">
              {stats.demand.ranked.map((d) => (
                <li key={d.name} className="grid grid-cols-[1fr_auto] items-center gap-3 sm:grid-cols-[260px_1fr_auto]">
                  <span className="text-sm text-slate-700">{d.name}</span>
                  <div className="hidden h-2 overflow-hidden rounded-full bg-slate-100 sm:block">
                    <div className="h-full rounded-full bg-brand-orange-500" style={{ width: `${(d.count / stats.demand.ranked[0].count) * 100}%` }} />
                  </div>
                  <span className="text-sm font-semibold tabular-nums text-slate-900">{d.count}</span>
                </li>
              ))}
            </ul>
            {stats.demand.other.length > 0 && (
              <div className="mt-5 border-t border-slate-100 pt-4">
                <p className="text-xs font-medium text-slate-500">Other suggestions</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {stats.demand.other.map((o, i) => <span key={i} className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700">{o}</span>)}
                </div>
              </div>
            )}
          </>
        )}
      </section>

      <section className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-sm font-semibold text-slate-900">What each traveller said</h2>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter responses">
            <button type="button" onClick={() => setFilter("all")} className={pill(filter === "all")} aria-pressed={filter === "all"}>All {scoped.length}</button>
            <button type="button" onClick={() => setFilter("attention")} className={pill(filter === "attention")} aria-pressed={filter === "attention"}>
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />Follow up {attentionCount}
            </button>
            <button type="button" onClick={() => setFilter("promoters")} className={pill(filter === "promoters")} aria-pressed={filter === "promoters"}>Promoters {n.promoters}</button>
          </div>
        </div>
        <label className="relative block">
          <span className="sr-only">Search responses</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, email or comment"
            className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-brand-blue-500 focus:ring-2 focus:ring-brand-blue-100" />
        </label>

        {visible.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-300 px-5 py-8 text-center text-sm text-slate-500">
            {filter === "attention" && !query ? "Nobody needs a follow-up. Every response rated 4+ with a recommend score of 7+." : "No responses match."}
          </p>
        ) : (
          <ul className="space-y-3">
            {visible.map((r) => {
              const attention = needsAttention(r);
              return (
                <li key={r.id} className={`rounded-2xl border bg-white shadow-sm ${attention ? "border-red-200" : "border-slate-200"}`}>
                  <div className="p-4 sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm font-semibold text-slate-700">{initials(r.full_name)}</span>
                        <div className="min-w-0">
                          <p className="flex flex-wrap items-center gap-2 font-semibold text-slate-900">
                            {r.full_name}
                            {attention && <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700 ring-1 ring-inset ring-red-200"><AlertTriangle className="h-3 w-3" aria-hidden="true" />Follow up</span>}
                          </p>
                          <p className="mt-0.5 truncate text-xs text-slate-500">{eventSlug === "all" ? `${r.event_title} · ` : ""}Ref {r.booking_reference} · {dateFormat.format(new Date(r.created_at))}</p>
                        </div>
                      </div>
                      <div className="flex shrink-0 gap-1.5">
                        <span className="rounded-full bg-brand-orange-50 px-2.5 py-1 text-xs font-semibold text-brand-orange-800">{r.overall_rating} / 5 overall</span>
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">{r.recommendation_score} / 10 recommend</span>
                      </div>
                    </div>
                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      <div>
                        <h3 className="text-xs font-medium text-slate-500">Favourite part</h3>
                        <p className="mt-1 whitespace-pre-line text-sm leading-6 text-slate-700">{r.favourite_part || <span className="text-slate-400">Not given</span>}</p>
                      </div>
                      <div>
                        <h3 className="text-xs font-medium text-slate-500">What to improve</h3>
                        <p className="mt-1 whitespace-pre-line text-sm leading-6 text-slate-700">{r.improvement_suggestion || <span className="text-slate-400">Not given</span>}</p>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/60 px-4 py-3 text-xs text-slate-500 sm:px-5">
                    <span>
                      Transport {r.transport_rating} · Organisation {r.organisation_rating} · Itinerary {r.itinerary_rating} · Guides {r.guide_rating} · Value {r.value_rating}
                      {" · "}Travel again: <strong className="font-medium text-slate-700">{r.would_travel_again}</strong>
                      {r.next_destination_interest ? <> · Next: <strong className="font-medium text-slate-700">{r.next_destination_interest}</strong></> : null}
                    </span>
                    {r.email && (
                      <a href={`mailto:${r.email}?subject=${encodeURIComponent(`Your ${r.event_title} feedback`)}`}
                        className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors ${attention ? "border-red-200 bg-white text-red-700 hover:bg-red-50" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"}`}>
                        <Mail className="h-3.5 w-3.5" aria-hidden="true" />Email {r.full_name.split(/\s+/)[0]}
                      </a>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
