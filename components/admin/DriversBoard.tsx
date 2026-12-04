"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Car, CheckCircle2, MapPin, Phone, UserCheck, XCircle } from "lucide-react";
import { reviewDriverApplication } from "@/app/actions/drivers";
import { unwrapActionResult } from "@/lib/actions/result";
import type { DriverRecord } from "@/lib/dashboard/getDrivers";
import { buttonClass, Card, EmptyState, StatCard, TestBadge } from "@/components/admin/ui";
import { cn } from "@/lib/utils";

type View = "online" | "approved" | "pending" | "rejected";

const vehicleLabel: Record<string, string> = {
  saloon: "Saloon", sedan: "Business sedan", luxury: "Luxury sedan", suv: "SUV", minibus: "Minibus", bus: "Coach",
};
const serviceLabel: Record<string, string> = {
  airport_transfer: "Airport transfers", city_tour: "City rides and tours", intercity: "Intercity",
};

function ago(iso: string | null, now: number) {
  if (!iso) return "never";
  const minutes = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  return hours < 24 ? `${hours} h ago` : new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export default function DriversBoard({ drivers, now }: { drivers: DriverRecord[]; now: number }) {
  const router = useRouter();
  const online = drivers.filter((d) => d.status === "approved" && d.online);
  const approved = drivers.filter((d) => d.status === "approved");
  const pending = drivers.filter((d) => d.status === "pending");
  const rejected = drivers.filter((d) => d.status === "rejected");
  const [view, setView] = useState<View>(pending.length ? "pending" : "online");
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Online status changes minute to minute: refresh while the page is open.
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [router]);

  const lists: Record<View, DriverRecord[]> = { online, approved, pending, rejected };
  const tabs: Array<{ value: View; label: string }> = [
    { value: "online", label: "Online now" },
    { value: "approved", label: "Approved" },
    { value: "pending", label: "Applications" },
    { value: "rejected", label: "Not approved" },
  ];

  async function decide(id: string, decision: "approved" | "rejected") {
    setBusy(true);
    setError(null);
    try {
      unwrapActionResult(await reviewDriverApplication(id, decision, decision === "rejected" ? note : ""));
      setRejecting(null);
      setNote("");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const list = lists[view];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Online now" value={String(online.length)} hint="Approved drivers sharing a live location" icon={MapPin} tone="green" />
        <StatCard label="Approved drivers" value={String(approved.length)} hint="Can go online in TransVista Driver" icon={UserCheck} tone="blue" />
        <StatCard label="Waiting for review" value={String(pending.length)} hint="New applications to check" icon={Car} tone={pending.length ? "orange" : "neutral"} />
      </div>

      <div className="flex gap-1 overflow-x-auto border-b border-slate-200 [scrollbar-width:none]" role="tablist" aria-label="Driver views">
        {tabs.map((tab) => (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={view === tab.value}
            onClick={() => setView(tab.value)}
            className={cn("-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium", view === tab.value ? "border-brand-blue-600 text-brand-blue-700" : "border-transparent text-slate-500 hover:text-slate-800")}
          >
            {tab.label}
            <span className="ml-1.5 rounded-full bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">{lists[tab.value].length}</span>
          </button>
        ))}
      </div>

      {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <Card bodyClassName="divide-y divide-slate-100">
        {list.length ? (
          <ul className="divide-y divide-slate-100">
            {list.map((d) => (
              <li key={d.applicationId} className="flex flex-col gap-4 px-5 py-4 lg:flex-row lg:items-center">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <span className="relative mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-blue-50 text-sm font-bold text-brand-blue-800">
                    {d.fullName.split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase()}
                    {d.status === "approved" && <span className={cn("absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full ring-2 ring-white", d.online ? "bg-emerald-500" : "bg-slate-300")} aria-hidden="true" />}
                  </span>
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900">{d.fullName}{d.isTest && <TestBadge />}</p>
                    <p className="text-sm text-slate-600">{vehicleLabel[d.vehicleType] ?? d.vehicleType} · {d.vehiclePlate} · {d.seatCount} seats</p>
                    <p className="text-xs text-slate-500">{serviceLabel[d.serviceType] ?? d.serviceType} · {d.operatingArea} · applied {ago(d.createdAt, now)}</p>
                    {d.reviewNote && <p className="mt-1 text-xs text-slate-500">Note: {d.reviewNote}</p>}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                  <a href={`tel:${d.phone}`} className={buttonClass("ghost", "px-2 py-1")}><Phone className="h-4 w-4" aria-hidden="true" />{d.phone}</a>
                  {d.status === "approved" && (
                    <span className="text-sm text-slate-600">
                      {d.online ? <span className="font-semibold text-emerald-700">Online</span> : "Offline"}
                      {d.locationAt && <span className="text-slate-500"> · seen {ago(d.locationAt, now)}</span>}
                    </span>
                  )}
                  {d.status === "approved" && d.latitude != null && d.longitude != null && (
                    <a
                      href={`https://www.google.com/maps?q=${d.latitude},${d.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={buttonClass("secondary", "px-3 py-1.5")}
                    >
                      <MapPin className="h-4 w-4" aria-hidden="true" />Last location
                    </a>
                  )}
                  {d.status === "pending" && rejecting !== d.applicationId && (
                    <>
                      <button type="button" disabled={busy} className={buttonClass("danger", "px-3 py-1.5")} onClick={() => { setRejecting(d.applicationId); setNote(""); }}>
                        <XCircle className="h-4 w-4" aria-hidden="true" />Reject
                      </button>
                      <button type="button" disabled={busy} className={buttonClass("primary", "px-3 py-1.5")} onClick={() => decide(d.applicationId, "approved")}>
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />Approve
                      </button>
                    </>
                  )}
                </div>
                {rejecting === d.applicationId && (
                  <div className="w-full rounded-lg border border-slate-200 p-3 lg:max-w-md">
                    <label className="block text-sm font-medium text-slate-700">Reason (the driver sees this)
                      <textarea rows={2} value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                    </label>
                    <div className="mt-2 flex justify-end gap-2">
                      <button type="button" className={buttonClass("ghost")} onClick={() => setRejecting(null)}>Cancel</button>
                      <button type="button" disabled={busy || note.trim().length < 3} className={buttonClass("danger")} onClick={() => decide(d.applicationId, "rejected")}>Confirm rejection</button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            icon={Car}
            title={view === "online" ? "No drivers online" : view === "pending" ? "No applications waiting" : "Nobody here yet"}
            description={view === "pending" || approved.length === 0 ? "Drivers apply in the TransVista Driver app (or the Traveller app's Profile). Applications appear here for review." : "Approved drivers appear here when they go online in TransVista Driver."}
          />
        )}
      </Card>
      <p className="text-xs leading-5 text-slate-500">
        A driver counts as online while their phone has sent a location in the last 2 minutes. Locations are shared only while they are online. This page refreshes every 30 seconds.
      </p>
    </div>
  );
}
