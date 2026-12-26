"use client";

import { useState } from "react";
import { getTripRoute } from "@/app/actions/tripBuilder";
import { TripMap } from "@/components/trip-builder/TripMap";
import { hoursLabel } from "@/content/tripBuilder";
import { unwrapActionResult } from "@/lib/actions/result";
import type { TripRouteView } from "@/lib/transport/route";
import { duration } from "@/lib/transport/routeTimes";

/** Opened on request, because each look uses some of our daily map allowance. */
export function TripRoute({ token, team = false }: { token: string; team?: boolean }) {
  const [route, setRoute] = useState<TripRouteView | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function show() {
    setBusy(true);
    setError("");
    try {
      setRoute(unwrapActionResult(await getTripRoute(token)));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (!route) {
    return (
      <div>
        <button type="button" onClick={show} disabled={busy} className={team
          ? "inline-flex h-10 items-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60"
          : "inline-flex h-12 items-center justify-center rounded-full border border-indigo px-6 text-base font-semibold text-indigo transition-colors hover:bg-indigo hover:text-ivory disabled:opacity-60"}>
          {busy ? "Working out the route…" : "Show the route"}
        </button>
        {error && <p role="alert" className="mt-3 text-sm font-medium text-red-700">{error}</p>}
      </div>
    );
  }

  const muted = "text-sm leading-6 text-slate-600";
  return (
    <div className="space-y-4">
      <TripMap points={route.points} line={route.line} />
      <p className="text-base text-ink">
        {route.oneDay && <><strong>Back at about {route.back}{route.backNextDay && " the next day"}.</strong> </>}
        About {route.drive} of driving in total, {route.km} km.
      </p>
      <ol className="divide-y divide-slate-200 border-y border-slate-200">
        <li className="py-3"><p className="font-semibold text-ink">Pickup{route.oneDay && ` at ${route.start}`}</p></li>
        {route.stops.map((s, i) => (
          <li key={`${s.name}-${i}`} className="py-3">
            <p className="font-semibold text-ink">{i + 1}. {s.name}</p>
            <p className={muted}>Drive {duration(s.drive)}. {route.oneDay ? `Arrive about ${s.arrive}, stay ${hoursLabel(s.hours)}, leave about ${s.leave}.` : `Stay ${hoursLabel(s.hours)}.`}</p>
            {team && route.oneDay && s.late && <p className="text-sm font-semibold text-red-700">The partner expects them at {s.meet}. Agree a new time or an earlier pickup.</p>}
          </li>
        ))}
        <li className="py-3"><p className="font-semibold text-ink">Back to the pickup place{route.oneDay && ` at about ${route.back}`}</p></li>
      </ol>
      {route.pickupUnsure && <p className="rounded-xl bg-brand-orange-50 p-4 text-sm text-slate-800">{team ? "Google wasn’t sure where the pickup place is. Check it with the customer." : "We weren’t sure where your pickup place is. If the pin looks wrong, please tell us."}</p>}
      <p className={muted}>
        {route.oneDay && route.allowsFor.length > 0 && `The return time also allows for: ${route.allowsFor.join(", ")}. `}
        {!route.oneDay && "This trip is longer than a day, so we’ll agree the times with you. "}
        This is a plan, not a promise. Traffic and the order of stops can change. Driving times are from Google Maps.
      </p>
    </div>
  );
}
