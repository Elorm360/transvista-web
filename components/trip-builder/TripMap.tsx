"use client";

import { useEffect, useRef, useState } from "react";
import type { RoutePoint } from "@/lib/transport/route";

type LatLng = { lat: number; lng: number };
type MapObject = { fitBounds: (bounds: unknown, padding: number) => void };
type Maps = {
  importLibrary: (name: string) => Promise<unknown>;
  Map: new (el: HTMLElement, options: object) => MapObject;
  Polyline: new (options: object) => unknown;
  LatLngBounds: new () => { extend: (point: LatLng) => void };
  marker: { AdvancedMarkerElement: new (options: object) => unknown };
};
type MapsWindow = Window & { google?: { maps: Maps }; transvistaMapsReady?: () => void; gm_authFailure?: () => void };

const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY;
let loading: Promise<Maps> | null = null;

function loadMaps() {
  loading ??= new Promise<Maps>((resolve, reject) => {
    const w = window as MapsWindow;
    w.transvistaMapsReady = () => resolve(w.google!.maps);
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key ?? "")}&v=weekly&loading=async&libraries=marker&language=en-GB&region=GH&callback=transvistaMapsReady`;
    script.async = true;
    script.onerror = () => { loading = null; script.remove(); reject(new Error("The map did not load.")); };
    document.head.append(script);
  });
  return loading;
}

function pin(text: string, first: boolean) {
  const el = document.createElement("span");
  el.className = `flex h-8 min-w-8 items-center justify-center rounded-full border-2 border-white px-2 text-sm font-semibold shadow ${first ? "bg-sunrise text-indigo-deep" : "bg-indigo text-ivory"}`;
  el.textContent = text;
  return el;
}

/** The list of stops beside it says the same thing, so the page still works if the map can't load. */
export function TripMap({ points, line }: { points: RoutePoint[]; line: LatLng[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(!key);

  useEffect(() => {
    if (!key) return;
    let current = true;
    (window as MapsWindow).gm_authFailure = () => setFailed(true);
    loadMaps().then((maps) => {
      if (!current || !box.current) return;
      const map = new maps.Map(box.current, { mapId: "DEMO_MAP_ID", center: points[0], zoom: 11, streetViewControl: false, mapTypeControl: false, gestureHandling: "cooperative" });
      new maps.Polyline({ map, path: line, strokeColor: "#1b2a5e", strokeWeight: 5, strokeOpacity: 0.85 });
      const bounds = new maps.LatLngBounds();
      [...points, ...line].forEach((p) => bounds.extend(p));
      points.forEach((p, i) => new maps.marker.AdvancedMarkerElement({ map, position: { lat: p.lat, lng: p.lng }, title: p.label, content: pin(i ? String(i) : "Pickup", !i) }));
      map.fitBounds(bounds, 48);
    }).catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [points, line]);

  if (failed) return <p className="rounded-xl bg-slate-100 p-4 text-sm text-slate-700">The map couldn’t load, but your stops are listed below.</p>;
  return <div ref={box} role="region" aria-label="Map of the route" className="h-80 w-full overflow-hidden rounded-xl bg-slate-100" />;
}
