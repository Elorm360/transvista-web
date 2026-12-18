import { CalendarDays, ChevronDown } from "lucide-react";
import PageHeader from "@/components/admin/PageHeader";
import TripDepartureManager, { type DepartureDriverOption } from "@/components/admin/TripDepartureManager";
import TripOperationsCalendar from "@/components/admin/TripOperationsCalendar";
import { getTripOperations } from "@/lib/dashboard/getTripOperations";
import { getTripDepartureOperations } from "@/lib/dashboard/getTripDepartureOperations";
import { getDrivers } from "@/lib/dashboard/getDrivers";
import { requireAdminArea } from "@/lib/auth/requireAdminArea";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AdminTripOperationsPage() {
  await requireAdminArea("departures");
  const supabase = await createClient();
  const [{ trips, operators }, drivers, partnersResult] = await Promise.all([
    getTripOperations(),
    getDrivers().catch((error) => { console.error("[Departures] drivers unavailable:", error); return []; }),
    supabase.from("partner_applications").select("business_name").eq("partner_type", "transport").eq("status", "approved").order("business_name"),
  ]);
  const { departures, candidates } = await getTripDepartureOperations(trips, operators);

  // Only approved, real drivers are offered as a quick fill on a departure.
  const driverOptions: DepartureDriverOption[] = drivers
    .filter((d) => d.status === "approved" && !d.isTest)
    .map((d) => ({ id: d.applicationId, name: d.fullName, phone: d.phone, vehicleType: d.vehicleType, vehiclePlate: d.vehiclePlate, seats: d.seatCount }));
  const transportPartners = [...new Set((partnersResult.data ?? []).map((p) => p.business_name).filter(Boolean))] as string[];

  return (
    <div className="mx-auto max-w-[1300px]">
      <PageHeader
        icon={CalendarDays}
        title="Departures"
        description="Each trip day, with its travellers, transport and readiness checklist."
      />
      <TripDepartureManager
        departures={departures}
        candidates={candidates}
        operators={operators}
        drivers={driverOptions}
        transportPartners={transportPartners}
        readOnly={process.env.VERCEL_ENV === "preview"}
      />
      <details className="group mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
          <span>
            <span className="block text-sm font-semibold text-slate-900">Bookings calendar</span>
            <span className="block text-sm text-slate-500">Every individual booking by trip date, including ones not yet in a departure.</span>
          </span>
          <ChevronDown className="h-5 w-5 shrink-0 text-slate-400 transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="border-t border-slate-100 p-5"><TripOperationsCalendar trips={trips} operators={operators} /></div>
      </details>
    </div>
  );
}
