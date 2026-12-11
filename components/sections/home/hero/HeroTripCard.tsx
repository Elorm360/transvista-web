import Link from "next/link";
import { ArrowUpRight, CalendarDays } from "lucide-react";
import { pastEvents } from "@/lib/events/past-events";

/** Compact link to the latest completed group experience. */
export function HeroTripCard() {
  const latestEvent = pastEvents[0];

  if (!latestEvent) return null;

  return (
    <Link
      href={latestEvent.href}
      className="group block w-full max-w-sm rounded-[20px] border border-border bg-ivory p-5 text-brand-blue-600 shadow-[0_8px_30px_rgba(19,30,69,0.18)] transition-colors"
    >
      <div className="flex items-center justify-between gap-4">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-orange-800">
          Recent TransVista experience
        </p>
        <ArrowUpRight className="h-4 w-4 text-brand-blue-600 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
      </div>
      <p className="font-display mt-3 text-xl font-semibold leading-snug">{latestEvent.title}</p>
      <p className="mt-2 flex items-center gap-2 text-sm text-slate-700">
        <CalendarDays className="h-4 w-4" aria-hidden="true" />
        {latestEvent.dateLabel}
      </p>
      <span className="mt-5 inline-flex items-center rounded-full border-[1.5px] border-brand-blue-600 px-4 py-2 text-sm font-semibold text-brand-blue-600 transition-colors group-hover:bg-brand-blue-600 group-hover:text-ivory">
        View past event
      </span>
    </Link>
  );
}
