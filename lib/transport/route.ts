import "server-only";
import { duration, extraTime, orderStops, timeStops, type TimedStop } from "@/lib/transport/routeTimes";

type Item = { name: string; kind: string; hours: number | null; lat: number | null; lng: number | null; meet: string | null };
export type RouteInput = { trip: string; date: string; time: string; pickup: string; items: Item[] };
export type RoutePoint = { lat: number; lng: number; label: string };
export type TripRouteView = {
  points: RoutePoint[]; line: { lat: number; lng: number }[]; stops: TimedStop[];
  start: string; back: string; backNextDay: boolean; drive: string; km: number;
  /** Two-day trips show driving times only. */
  oneDay: boolean; pickupUnsure: boolean;
  /** Counted in the return time, but with no place on the map. */
  allowsFor: string[];
};

/** Where a trip goes when none of its choices has a map location. */
const areas: Record<string, { name: string; lat: number; lng: number }> = {
  "accra-day": { name: "Central Accra", lat: 5.5449, lng: -0.2026 },
  "aburi-day": { name: "Aburi", lat: 5.8545, lng: -0.1769 },
  "akosombo-day": { name: "Akosombo", lat: 6.28929, lng: 0.05538 },
  "cape-coast-day": { name: "Cape Coast", lat: 5.1036, lng: -1.2412 },
  "cape-coast-weekend": { name: "Cape Coast", lat: 5.1036, lng: -1.2412 },
  "volta-day": { name: "Hohoe", lat: 7.1519, lng: 0.4738 },
  "volta-weekend": { name: "Hohoe", lat: 7.1519, lng: 0.4738 },
};

type LatLng = { latLng: { latitude: number; longitude: number } };
type GoogleRoute = {
  optimizedIntermediateWaypointIndex?: number[]; distanceMeters: number;
  legs: { duration: string; startLocation: LatLng; endLocation: LatLng }[];
  polyline: { geoJsonLinestring: { coordinates: [number, number][] } };
};

const mask = ["optimizedIntermediateWaypointIndex", "distanceMeters", "legs.duration", "legs.startLocation", "legs.endLocation", "polyline.geoJsonLinestring"]
  .map((f) => `routes.${f}`).concat("geocodingResults.origin").join(",");

async function ask(body: Record<string, unknown>) {
  const key = process.env.GOOGLE_ROUTES_KEY || process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY;
  if (!key) throw new Error("The route map isn’t set up yet.");
  const base = process.env.GOOGLE_ROUTES_URL || "https://routes.googleapis.com";
  const response = await fetch(`${base}/directions/v2:computeRoutes`, {
    method: "POST", cache: "no-store", signal: AbortSignal.timeout(12_000),
    headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": mask },
    body: JSON.stringify(body),
  });
  return { status: response.status, data: await response.json().catch(() => null) };
}

export type RoadLine = { line: [number, number][]; km: number; minutes: number };

/** Up to 6 points: the car or pickup, then at most 4 places, with room to spare. */
export function readPoints(value: unknown): [number, number][] | null {
  if (!Array.isArray(value) || value.length < 2 || value.length > 6) return null;
  const ok = value.every((p) => Array.isArray(p) && p.length === 2 && p.every((n) => typeof n === "number" && Number.isFinite(n)) && Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180);
  return ok ? (value as [number, number][]) : null;
}

/** The road through the points in the order given, for the ride maps in the app. Nothing is stored. */
export async function roadLine(points: [number, number][]): Promise<RoadLine> {
  const at = ([latitude, longitude]: [number, number]) => ({ location: { latLng: { latitude, longitude } } });
  const body = {
    origin: at(points[0]), destination: at(points[points.length - 1]), intermediates: points.slice(1, -1).map(at),
    travelMode: "DRIVE", regionCode: "GH", languageCode: "en-GB", polylineEncoding: "GEO_JSON_LINESTRING",
  };
  let answer = await ask({ ...body, routingPreference: "TRAFFIC_AWARE" });
  if (answer.status === 400 || answer.status === 403) answer = await ask(body);
  const route = answer.data?.routes?.[0] as GoogleRoute | undefined;
  if (answer.status !== 200 || !route?.polyline) {
    console.error("[roadLine]", answer.status, answer.data?.error?.message ?? "no route");
    throw new Error("The road could not be shown.");
  }
  const round = (n: number) => Math.round(n * 1e5) / 1e5;
  return {
    line: route.polyline.geoJsonLinestring.coordinates.map(([lng, lat]) => [round(lat), round(lng)]),
    km: route.distanceMeters / 1000,
    minutes: route.legs.reduce((sum, l) => sum + parseInt(l.duration, 10), 0) / 60,
  };
}

/** Google's terms don't let us store routes, so this runs each time someone opens the map. */
export async function planRoute(input: RouteInput): Promise<TripRouteView> {
  const placed = input.items.filter((i) => i.lat !== null && i.lng !== null);
  const area = areas[input.trip];
  if (!placed.length && !area) throw new Error("We don’t have a route for this trip yet.");
  const loose = input.items.filter((i) => i.lat === null && Number(i.hours) > 0);
  const meals = loose.filter((i) => ["food", "extra", "place"].includes(i.kind));
  const others = loose.filter((i) => !meals.includes(i));
  const sum = (items: Item[]) => items.reduce((total, i) => total + Number(i.hours), 0);
  const ordered = placed.length ? orderStops(placed, input.time) : { fixed: true, stops: [{ ...area, kind: "place", hours: sum(others) || null, meet: null }] };

  const pickup = { address: /ghana/i.test(input.pickup) ? input.pickup : `${input.pickup}, Greater Accra, Ghana` };
  const leaves = new Date(`${input.date}T${input.time}:00Z`); // Ghana is on GMT all year.
  const body = {
    origin: pickup, destination: pickup, travelMode: "DRIVE", regionCode: "GH", languageCode: "en-GB", polylineEncoding: "GEO_JSON_LINESTRING",
    intermediates: ordered.stops.map((s) => ({ location: { latLng: { latitude: Number(s.lat), longitude: Number(s.lng) } } })),
  };
  const best = {
    ...body, routingPreference: "TRAFFIC_AWARE", optimizeWaypointOrder: !ordered.fixed && ordered.stops.length > 1,
    ...(leaves.getTime() > Date.now() + 60_000 && { departureTime: leaves.toISOString() }),
  };
  let answer = await ask(best);
  // A free test key may not include traffic or choosing the best order.
  if (answer.status === 400 || answer.status === 403) {
    console.warn("[planRoute] Trying again without traffic:", answer.status, answer.data?.error?.message);
    answer = await ask(body);
  }
  if (answer.status === 429) throw new Error("The map has reached its limit for today. Please try again tomorrow.");
  const route = answer.data?.routes?.[0] as GoogleRoute | undefined;
  if (answer.status !== 200 || !route || route.legs?.length !== ordered.stops.length + 1) {
    console.error("[planRoute]", answer.status, answer.data?.error?.message ?? "no route");
    throw new Error("We couldn’t work out this route. Please check the pickup place, or ask us on WhatsApp.");
  }

  const index = route.optimizedIntermediateWaypointIndex;
  const stops = index?.length === ordered.stops.length && index.every((i) => i >= 0) ? index.map((i) => ordered.stops[i]) : ordered.stops;
  const drives = route.legs.map((l) => parseInt(l.duration, 10) / 60);
  const timed = timeStops(input.time, stops, drives, extraTime(stops.map((s) => s.hours), sum(meals), placed.length ? sum(others) : 0));
  const at = (l: LatLng) => ({ lat: l.latLng.latitude, lng: l.latLng.longitude });
  return {
    points: [{ ...at(route.legs[0].startLocation), label: "Pickup" }, ...stops.map((s) => ({ lat: Number(s.lat), lng: Number(s.lng), label: s.name }))],
    line: route.polyline.geoJsonLinestring.coordinates.map(([lng, lat]) => ({ lat, lng })),
    ...timed, start: input.time, drive: duration(drives.reduce((a, b) => a + b, 0)), km: Math.round(route.distanceMeters / 1000),
    oneDay: !input.trip.endsWith("-weekend"), pickupUnsure: Boolean(answer.data?.geocodingResults?.origin?.partialMatch),
    allowsFor: (placed.length ? loose : meals).map((i) => i.name),
  };
}
