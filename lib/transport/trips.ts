import type { AdminBooking, BookingView, Driver, TransportOption } from "@/lib/transport/server";
import type { ServiceKind, TripService } from "@/content/tripBuilder";

export type TripCatalog = { transport: TransportOption[]; services: TripService[] };
/** "held": every place is kept for the customer until they pay or run out of time. */
export type PlanState = "held" | "waiting" | "attention" | "quoted" | "confirmed" | "cancelled" | "completed";

/** Someone the customer meets. The phone is null until the customer has paid. */
export type TripHost = { partner: string; items: string; name: string | null; phone: string | null; place: string | null; time: string | null };
export type JobContact = { name: string; phone: string; place: string; time: string };

export type TripView = {
  reference: string; state: PlanState; trip: string; date: string; time: string; people: number; children: number; paid: number; due: number;
  request: string | null; total: number; isTest: boolean;
  heldUntil: string | null;
  /** Not paid in time, so we let the places go. */
  released: boolean;
  transport: (BookingView & { driver: Driver | null }) | null;
  hosts: TripHost[];
  items: { id: string; name: string; quantity: number; unitLabel: string; price: number; state: "quoted" | "ours" | "asked" | "confirmed" | "changing" }[];
};

export type JobStatus = "offered" | "accepted" | "declined" | "expired" | "withdrawn";
export type ServiceJobView = {
  reference: string; partner: string; status: JobStatus; held: boolean; planStatus: "open" | "cancelled" | "completed";
  trip: string; date: string; time: string; residents: number; visitors: number; children: number; expiresAt: string; isTest: boolean; payout: number;
  items: { name: string; quantity: number; unitLabel: string; pay: number }[];
  contact: JobContact | null;
  customer: { name: string; phone: string; pickup: string | null } | null;
};

export type AdminPlanItem = {
  id: string; job_id: string | null; kind: ServiceKind; name: string; partner_name: string | null; quantity: number;
  unit_label: string; hours: number | null; cost: number; price: number; status: "active" | "quoted" | "refused" | "removed";
};
export type AdminPlanJob = { id: string; token: string; partner_name: string; partner_phone: string | null; status: JobStatus; held: boolean; expires_at: string; decline_reason: string | null; contact_name: string | null; contact_phone: string | null; meet_place: string | null; meet_time: string | null };
export type AdminPlan = {
  id: string; reference: string; token: string; trip: string; travel_date: string; start_time: string; residents: number; visitors: number; children: number;
  full_name: string; email: string; phone: string; request: string | null; request_done: boolean; held_until: string | null; is_test: boolean;
  state: PlanState; total: number; amount_paid: number; due: number; payment: "none" | "deposit" | "paid"; items: AdminPlanItem[]; jobs: AdminPlanJob[]; transport: AdminBooking | null;
};
export type AdminService = {
  id: string; kind: ServiceKind; name: string; description: string | null; partner_name: string | null; partner_phone: string | null;
  trips: string[]; unit: "person" | "group"; unit_label: string | null; covers: number | null; hours: number | null; cost: number; price: number;
  cost_visitor: number | null; price_visitor: number | null; min_notice_days: number; held_per_day: number | null; held_days: number[] | null; active: boolean; is_test: boolean;
  lat: number | null; lng: number | null;
};
export type TripOverview = { plans: AdminPlan[]; services: AdminService[] };
