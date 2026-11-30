import "server-only";

import { createClient } from "@/lib/supabase/server";

export type DriverRecord = {
  applicationId: string;
  userId: string;
  fullName: string;
  phone: string;
  operatingArea: string;
  serviceType: string;
  vehicleType: string;
  vehiclePlate: string;
  seatCount: number;
  status: "pending" | "approved" | "rejected";
  reviewNote: string | null;
  reviewedAt: string | null;
  createdAt: string;
  online: boolean;
  onlineSince: string | null;
  latitude: number | null;
  longitude: number | null;
  accuracyM: number | null;
  locationAt: string | null;
};

/** Driver applications with live status (operations team only; the database checks). */
export async function getDrivers(): Promise<DriverRecord[]> {
  const { data, error } = await (await createClient()).rpc("admin_list_drivers");
  if (error) {
    console.error("[getDrivers]", error);
    throw new Error("Drivers could not be loaded. Refresh the page to try again.");
  }
  return ((data ?? []) as Array<Record<string, unknown>>).map((r) => ({
    applicationId: r.application_id as string,
    userId: r.user_id as string,
    fullName: r.full_name as string,
    phone: r.phone as string,
    operatingArea: r.operating_area as string,
    serviceType: r.service_type as string,
    vehicleType: r.vehicle_type as string,
    vehiclePlate: r.vehicle_plate as string,
    seatCount: Number(r.seat_count ?? 0),
    status: r.status as DriverRecord["status"],
    reviewNote: (r.review_note as string | null) ?? null,
    reviewedAt: (r.reviewed_at as string | null) ?? null,
    createdAt: r.created_at as string,
    online: r.online === true,
    onlineSince: (r.online_since as string | null) ?? null,
    latitude: r.latitude == null ? null : Number(r.latitude),
    longitude: r.longitude == null ? null : Number(r.longitude),
    accuracyM: r.accuracy_m == null ? null : Number(r.accuracy_m),
    locationAt: (r.location_at as string | null) ?? null,
  }));
}
