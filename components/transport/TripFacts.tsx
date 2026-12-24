import { travelDay, tripLabel, vehicleLabel } from "@/content/transport";

type Trip = { trip: string; vehicle: string; date: string; time: string; pickup: string; dropoff: string | null; passengers: number };

export function TripFacts({ trip, extra = [] }: { trip: Trip; extra?: [string, string][] }) {
  const facts: [string, string][] = [
    ["Trip", tripLabel(trip.trip)],
    ["When", `${travelDay(trip.date)}, ${trip.time}`],
    ["Pickup", trip.pickup],
    ...(trip.dropoff ? [["Going to", trip.dropoff] as [string, string]] : []),
    ["Vehicle", `${vehicleLabel(trip.vehicle)}, ${trip.passengers} ${trip.passengers === 1 ? "person" : "people"}`],
    ...extra,
  ];
  return (
    <dl className="grid gap-4 rounded-2xl bg-ivory p-5 sm:grid-cols-2">
      {facts.map(([label, value]) => (
        <div key={label}><dt className="text-sm text-slate-600">{label}</dt><dd className="mt-0.5 text-base font-semibold text-ink">{value}</dd></div>
      ))}
    </dl>
  );
}
