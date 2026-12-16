"use server";

import { logAudit } from "@/lib/audit";
import { getSiteUrl } from "@/lib/siteUrl";
import { hasAdminArea, NO_ACCESS_MESSAGE } from "@/lib/auth/access";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { sendBookingUpdateEmail } from "@/lib/email/sendBookingUpdateEmail";
import { sendPaymentRequestEmail } from "@/lib/email/sendPaymentRequestEmail";

export type BookingOperationState = {
  success: boolean;
  message: string;
  completedAt?: string;
};

const customStatuses = [
  "new",
  "reviewing",
  "contacted",
  "quoted",
  "confirmed",
  "in-progress",
  "completed",
  "cancelled",
  "closed",
] as const;

const packageStatuses = [
  "pending-review",
  "confirmed-awaiting-deposit",
  "deposit-paid",
  "paid",
  "in-progress",
  "completed",
  "waitlisted",
  "cancelled",
] as const;

const paymentStatuses = [
  "not-requested",
  "payment-requested",
  "deposit-requested",
  "deposit-paid",
  "paid",
  "refunded",
  "partially-refunded",
] as const;

const paymentMethods = [
  "mobile-money",
  "card",
  "bank-transfer",
  "cash",
] as const;

const priorities = ["low", "normal", "high", "urgent"] as const;
const currencies = ["GHS", "USD", "GBP", "EUR"] as const;
const paymentRequestTypes = ["deposit", "balance", "full", "installment"] as const;

function textValue(formData: FormData, key: string, max = 200) {
  return String(formData.get(key) ?? "").trim().slice(0, max);
}

function optionalAmount(formData: FormData, key: string) {
  const raw = textValue(formData, key, 30);
  if (!raw) return null;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0 || value > 100_000_000) {
    throw new Error("Enter valid non-negative payment amounts.");
  }
  return Math.round(value * 100) / 100;
}

function label(value: string) {
  return value.replaceAll("-", " ").replace(/\b\w/g, (character) =>
    character.toUpperCase(),
  );
}

export async function updateBookingOperation(
  _previousState: BookingOperationState,
  formData: FormData,
): Promise<BookingOperationState> {
  if (!(await hasAdminArea("requests"))) return { success: false, message: NO_ACCESS_MESSAGE };
  try {
    const kind = textValue(formData, "requestKind", 20);
    const requestId = Number(textValue(formData, "requestId", 20));
    const status = textValue(formData, "status", 60);
    const assignedTo = textValue(formData, "assignedTo", 60) || null;
    const priority = textValue(formData, "priority", 20);
    const followUpInput = textValue(formData, "followUpAt", 40);
    const quoteCurrency = textValue(formData, "quoteCurrency", 10) || null;
    const paymentStatus = textValue(formData, "paymentStatus", 40);
    const paymentMethod = textValue(formData, "paymentMethod", 40) || null;
    const note = textValue(formData, "note", 1500);
    const notifyTraveller = formData.get("notifyTraveller") === "on";

    if (!Number.isInteger(requestId) || requestId < 1) {
      return { success: false, message: "This request could not be identified." };
    }
    if (kind !== "custom" && kind !== "package") {
      return { success: false, message: "This request type is not supported." };
    }

    const allowedStatuses = kind === "custom" ? customStatuses : packageStatuses;
    if (!(allowedStatuses as readonly string[]).includes(status)) {
      return { success: false, message: "Choose a valid booking status." };
    }
    if (!(priorities as readonly string[]).includes(priority)) {
      return { success: false, message: "Choose a valid priority." };
    }
    // Group-trip payments are recorded in the payment ledger (Payments page),
    // so payment fields are only accepted for custom trips.
    // Changing what was received needs the Payments section (Finance, Super Admin).
    const editsPayment = kind === "custom" && (await hasAdminArea("payments"));
    if (editsPayment && !(paymentStatuses as readonly string[]).includes(paymentStatus)) {
      return { success: false, message: "Choose a valid payment status." };
    }
    if (
      paymentMethod &&
      !(paymentMethods as readonly string[]).includes(paymentMethod)
    ) {
      return { success: false, message: "Choose a valid payment method." };
    }
    if (
      quoteCurrency &&
      !(currencies as readonly string[]).includes(quoteCurrency)
    ) {
      return { success: false, message: "Choose a valid quote currency." };
    }

    let followUpAt: string | null = null;
    if (followUpInput) {
      const parsedFollowUp = new Date(followUpInput);
      if (Number.isNaN(parsedFollowUp.getTime())) {
        return { success: false, message: "Choose a valid follow-up date." };
      }
      followUpAt = parsedFollowUp.toISOString();
    }

    const quotedAmount = optionalAmount(formData, "quotedAmount");
    const depositAmount = optionalAmount(formData, "depositAmount");
    const amountPaid = optionalAmount(formData, "amountPaid");
    if ((quotedAmount !== null || depositAmount !== null) && !quoteCurrency) {
      return { success: false, message: "Choose the currency for this quote." };
    }
    if (
      quotedAmount !== null &&
      depositAmount !== null &&
      depositAmount > quotedAmount
    ) {
      return { success: false, message: "The deposit cannot exceed the quoted amount." };
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return { success: false, message: "Your session has expired. Please sign in again." };
    }

    const { data: member, error: memberError } = await supabase
      .from("admin_team_members")
      .select("id, full_name, role, status")
      .eq("user_id", user.id)
      .maybeSingle();

    if (
      memberError ||
      !member ||
      member.status !== "active" ||
      !["owner", "admin", "support"].includes(member.role)
    ) {
      return { success: false, message: "You do not have permission to manage requests." };
    }

    let assigneeName = "Unassigned";
    if (assignedTo) {
      const { data: operators, error: operatorError } = await supabase.rpc(
        "list_request_operators",
      );
      if (operatorError) {
        console.error("[updateBookingOperation] Operator lookup failed:", operatorError);
        return { success: false, message: "The assignee could not be verified." };
      }
      const assignee = (operators ?? []).find(
        (operator: { id: string; full_name: string }) =>
          operator.id === assignedTo,
      );
      if (!assignee) {
        return { success: false, message: "Choose an active booking operator." };
      }
      assigneeName = assignee.full_name;
    }

    const table = kind === "custom" ? "trip_requests" : "package_reservations";
    const { data: current, error: lookupError } = await supabase
      .from(table)
      .select("id, reference, full_name, email, status, assigned_to, payment_status, amount_paid, follow_up_at")
      .eq("id", requestId)
      .maybeSingle();

    if (lookupError || !current) {
      console.error("[updateBookingOperation] Request lookup failed:", lookupError);
      return { success: false, message: "This request could not be loaded." };
    }

    // What the traveller is told must match what is actually stored. For group
    // trips the form never changes payment, so use the recorded values.
    const recordedPaymentStatus = editsPayment ? paymentStatus : String(current.payment_status ?? "");
    const recordedAmountPaid = editsPayment
      ? amountPaid ?? Number(current.amount_paid ?? 0)
      : Number(current.amount_paid ?? 0);

    const paymentIsVerified = [
      "deposit-paid",
      "paid",
      "refunded",
      "partially-refunded",
    ].includes(paymentStatus);
    const now = new Date().toISOString();
    const { error: updateError } = await supabase
      .from(table)
      .update({
        status,
        assigned_to: assignedTo,
        priority,
        follow_up_at: followUpAt,
        quoted_amount: quotedAmount,
        quote_currency: quoteCurrency,
        deposit_amount: depositAmount,
        ...(editsPayment ? { ...(amountPaid !== null ? { amount_paid: amountPaid } : {}), payment_status: paymentStatus, payment_method: paymentMethod, payment_verified_at: paymentIsVerified ? now : null, payment_verified_by: paymentIsVerified ? member.id : null } : {}),
        updated_by: member.id,
        updated_at: now,
      })
      .eq("id", requestId);

    if (updateError) {
      console.error("[updateBookingOperation] Request update failed:", updateError);
      return { success: false, message: "The booking changes could not be saved." };
    }

    const changes: string[] = [];
    if (current.status !== status) {
      changes.push(`Status: ${label(current.status)} → ${label(status)}`);
    }
    if (current.assigned_to !== assignedTo) {
      changes.push(`Assigned to ${assigneeName}`);
    }
    if (editsPayment && (current.payment_status !== paymentStatus || (amountPaid !== null && Number(current.amount_paid) !== amountPaid))) {
      changes.push(`Payment: ${label(paymentStatus)} · ${quoteCurrency ?? "GHS"} ${(amountPaid ?? 0).toFixed(2)} received`);
    }
    if (current.follow_up_at !== followUpAt) {
      changes.push(
        followUpAt
          ? `Follow-up set for ${new Date(followUpAt).toLocaleString("en-GB", { timeZone: "Africa/Accra" })}`
          : "Follow-up cleared",
      );
    }
    if (note) changes.push(note);
    if (!changes.length) changes.push("Booking details reviewed and saved.");

    const activityType = note
      ? "note"
      : current.status !== status
        ? "status"
        : kind === "custom" && current.payment_status !== paymentStatus
          ? "payment"
          : current.assigned_to !== assignedTo
            ? "assignment"
            : current.follow_up_at !== followUpAt
              ? "follow-up"
              : "update";

    const { error: activityError } = await supabase
      .from("request_activity")
      .insert({
        request_kind: kind,
        request_id: requestId,
        reference: current.reference,
        activity_type: activityType,
        summary: changes.join("\n"),
        from_status: current.status,
        to_status: status,
        author_member_id: member.id,
      });

    if (activityError) {
      console.error("[updateBookingOperation] Activity insert failed:", activityError);
      return {
        success: true,
        message: "Booking saved, but the activity note could not be recorded.",
        completedAt: now,
      };
    }

    let emailWarning = "";
    if (notifyTraveller) {
      try {
        const sent = await sendBookingUpdateEmail({
          fullName: current.full_name,
          email: current.email,
          reference: current.reference,
          status: label(status),
          paymentStatus: label(recordedPaymentStatus),
          amountPaid: recordedAmountPaid,
          currency: quoteCurrency ?? "GHS",
          note: note || undefined,
        });
        if (!sent) emailWarning = " The traveller email could not be delivered.";
      } catch (emailError) {
        console.error("[updateBookingOperation] Traveller email failed:", emailError);
        emailWarning = " The traveller email could not be delivered.";
      }
    }

    revalidatePath("/admin/requests");
    return {
      success: true,
      message: `Booking operations updated.${emailWarning}`,
      completedAt: now,
    };
  } catch (error) {
    console.error("[updateBookingOperation] Unexpected error:", error);
    return {
      success: false,
      message: error instanceof Error ? error.message : "The booking could not be updated.",
    };
  }
}

async function sendBookingPaymentRequestImpl(
  _previousState: BookingOperationState,
  formData: FormData,
): Promise<BookingOperationState> {
  if (!(await hasAdminArea("requests"))) return { success: false, message: NO_ACCESS_MESSAGE };
  try {
    const kind = textValue(formData, "requestKind", 20);
    const requestId = Number(textValue(formData, "requestId", 20));
    const paymentType = textValue(formData, "paymentRequestType", 30);
    const currency = textValue(formData, "paymentCurrency", 10);
    const dueDate = textValue(formData, "paymentDueDate", 20);
    const itinerary = textValue(formData, "confirmedItinerary", 8000);
    const message = textValue(formData, "paymentMessage", 1500);
    const amountDue = optionalAmount(formData, "paymentRequestAmount");

    if (!Number.isInteger(requestId) || requestId < 1) {
      return { success: false, message: "This request could not be identified." };
    }
    if (kind !== "custom" && kind !== "package") {
      return { success: false, message: "This request type is not supported." };
    }
    if (!(paymentRequestTypes as readonly string[]).includes(paymentType)) {
      return { success: false, message: "Choose a valid payment request type." };
    }
    if (!(currencies as readonly string[]).includes(currency)) {
      return { success: false, message: "Choose a valid payment currency." };
    }
    if (!amountDue || amountDue <= 0) {
      return { success: false, message: "Enter the amount the traveller should pay." };
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
      return { success: false, message: "Choose the payment deadline." };
    }
    const dueTime = Date.parse(dueDate + "T23:59:59+00:00");
    if (!Number.isFinite(dueTime) || dueTime < Date.now() - 86_400_000) {
      return { success: false, message: "The payment deadline cannot be in the past." };
    }
    if (itinerary.length < 10) {
      return { success: false, message: "Add the confirmed itinerary before sending." };
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return { success: false, message: "Your session has expired. Please sign in again." };
    }

    const { data: member, error: memberError } = await supabase
      .from("admin_team_members")
      .select("id, role, status")
      .eq("user_id", user.id)
      .maybeSingle();
    if (
      memberError ||
      !member ||
      member.status !== "active" ||
      !["owner", "admin", "support"].includes(member.role)
    ) {
      return { success: false, message: "You do not have permission to send payment requests." };
    }

    const table = kind === "custom" ? "trip_requests" : "package_reservations";
    const { data: current, error: lookupError } = await supabase
      .from(table)
      .select("id, reference, full_name, email, status, quoted_amount, quote_currency, amount_paid, pay_token")
      .eq("id", requestId)
      .maybeSingle();
    if (lookupError || !current) {
      console.error("[sendBookingPaymentRequest] Request lookup failed:", lookupError);
      return { success: false, message: "This booking could not be loaded." };
    }

    const quotedAmount = Number(current.quoted_amount ?? 0);
    const amountPaid = Number(current.amount_paid ?? 0);
    if (!Number.isFinite(quotedAmount) || quotedAmount <= 0) {
      return { success: false, message: "Save a valid quoted amount before sending payment." };
    }
    if (amountDue > Math.max(0, quotedAmount - amountPaid)) {
      return {
        success: false,
        message: "The requested payment cannot exceed the outstanding balance.",
      };
    }

    const summary = textValue(formData, "bookingSummary", 500);
    const emailSent = await sendPaymentRequestEmail({
      fullName: current.full_name,
      email: current.email,
      reference: current.reference,
      bookingSummary: summary,
      travellers: Number(textValue(formData, "travellers", 10)) || 1,
      currency,
      quotedAmount,
      amountPaid,
      amountDue,
      paymentType,
      dueDate,
      itinerary,
      message: message || undefined,
      // Online payment (Paystack) takes cedis only.
      payUrl:
        currency === "GHS" && current.pay_token
          ? `${await getSiteUrl()}/pay/${current.pay_token}`
          : undefined,
    });
    if (!emailSent) {
      return {
        success: false,
        message: "The payment request email could not be delivered. No booking status was changed.",
      };
    }

    const now = new Date().toISOString();
    const paymentStatus =
      paymentType === "deposit" ? "deposit-requested" : "payment-requested";
    const { error: updateError } = await supabase
      .from(table)
      .update({
        payment_status: paymentStatus,
        payment_due_at: dueDate,
        payment_request_sent_at: now,
        payment_request_amount: amountDue,
        payment_request_type: paymentType,
        payment_reference: current.reference,
        confirmed_itinerary: itinerary,
        updated_by: member.id,
        updated_at: now,
      })
      .eq("id", requestId);
    if (updateError) {
      console.error("[sendBookingPaymentRequest] Booking update failed:", updateError);
      return {
        success: true,
        message: "Email sent, but its dashboard record could not be updated.",
        completedAt: now,
      };
    }

    const { error: activityError } = await supabase
      .from("request_activity")
      .insert({
        request_kind: kind,
        request_id: requestId,
        reference: current.reference,
        activity_type: "payment",
        summary:
          "Payment request emailed: " +
          currency +
          " " +
          amountDue.toFixed(2) +
          " due " +
          dueDate +
          ". Invoice, confirmed itinerary and payment policy attached.",
        from_status: current.status,
        to_status: current.status,
        author_member_id: member.id,
      });
    if (activityError) {
      console.error("[sendBookingPaymentRequest] Activity insert failed:", activityError);
    }

    revalidatePath("/admin/requests");
    return {
      success: true,
      message: "Payment request and all three PDF documents were emailed successfully.",
      completedAt: now,
    };
  } catch (error) {
    console.error("[sendBookingPaymentRequest] Unexpected error:", error);
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "The payment request could not be sent.",
    };
  }
}


async function setRequestArchiveStateImpl(
  _previousState: BookingOperationState,
  formData: FormData,
): Promise<BookingOperationState> {
  if (!(await hasAdminArea("requests"))) return { success: false, message: NO_ACCESS_MESSAGE };
  try {
    const kind = textValue(formData, "requestKind", 20);
    const requestId = Number(textValue(formData, "requestId", 20));
    const operation = textValue(formData, "archiveOperation", 20);
    const reason = textValue(formData, "archiveReason", 500);

    if ((kind !== "custom" && kind !== "package") || !Number.isInteger(requestId) || requestId < 1) {
      return { success: false, message: "This request could not be identified." };
    }
    if (operation !== "archive" && operation !== "restore") {
      return { success: false, message: "Choose a valid archive action." };
    }
    if (operation === "archive" && reason.length < 3) {
      return { success: false, message: "Add a short reason for archiving this request." };
    }

    const supabase = await createClient();
    const { error } = await supabase.rpc("set_request_archive", {
      p_kind: kind,
      p_request_id: requestId,
      p_archived: operation === "archive",
      p_reason: operation === "archive" ? reason : null,
    });

    if (error) {
      console.error("[setRequestArchiveState]", error);
      return { success: false, message: error.message || "The request could not be updated." };
    }

    const completedAt = new Date().toISOString();
    revalidatePath("/admin/requests");
    return {
      success: true,
      message: operation === "archive"
        ? "Request archived and removed from the active queue."
        : "Request restored to the active queue.",
      completedAt,
    };
  } catch (error) {
    console.error("[setRequestArchiveState] Unexpected error:", error);
    return {
      success: false,
      message: error instanceof Error ? error.message : "The request could not be updated.",
    };
  }
}

async function permanentlyDeleteRequestImpl(
  _previousState: BookingOperationState,
  formData: FormData,
): Promise<BookingOperationState> {
  if (!(await hasAdminArea("requests"))) return { success: false, message: NO_ACCESS_MESSAGE };
  try {
    const kind = textValue(formData, "requestKind", 20);
    const requestId = Number(textValue(formData, "requestId", 20));
    const confirmationReference = textValue(formData, "confirmationReference", 120);

    if ((kind !== "custom" && kind !== "package") || !Number.isInteger(requestId) || requestId < 1) {
      return { success: false, message: "This request could not be identified." };
    }
    if (!confirmationReference) {
      return { success: false, message: "Type the booking reference to confirm permanent deletion." };
    }

    const supabase = await createClient();
    const { error } = await supabase.rpc("delete_archived_request", {
      p_kind: kind,
      p_request_id: requestId,
      p_confirmation_reference: confirmationReference,
    });

    if (error) {
      console.error("[permanentlyDeleteRequest]", error);
      return { success: false, message: error.message || "The request could not be deleted." };
    }

    const completedAt = new Date().toISOString();
    revalidatePath("/admin/requests");
    return {
      success: true,
      message: "Request permanently deleted. Its deletion audit entry was retained.",
      completedAt,
    };
  } catch (error) {
    console.error("[permanentlyDeleteRequest] Unexpected error:", error);
    return {
      success: false,
      message: error instanceof Error ? error.message : "The request could not be deleted.",
    };
  }
}


async function assignSelectedBookingsImpl(input: { ids: string[]; assignedTo: string }): Promise<BookingOperationState> {
  if (!(await hasAdminArea("requests"))) return { success: false, message: NO_ACCESS_MESSAGE };
  try {
    const ids = Array.from(new Set(input.ids)).slice(0, 50);
    if (!ids.length || ids.length !== input.ids.length || ids.some((id) => !/^(custom|package)-\d+$/.test(id))) {
      return { success: false, message: "Select up to 50 valid bookings." };
    }
    if (!input.assignedTo) return { success: false, message: "Choose an active team member." };
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, message: "Your session has expired. Please sign in again." };
    const { data: member, error: memberError } = await supabase.from("admin_team_members")
      .select("id, role, status").eq("user_id", user.id).maybeSingle();
    if (memberError || !member || member.status !== "active" || !["owner", "admin", "support"].includes(member.role)) {
      return { success: false, message: "You do not have permission to assign bookings." };
    }
    const { data: operators, error: operatorsError } = await supabase.rpc("list_request_operators");
    if (operatorsError) return { success: false, message: "Team member could not be verified." };
    const assignee = (operators ?? []).find((operator: { id: string; full_name: string }) => operator.id === input.assignedTo);
    if (!assignee) return { success: false, message: "Choose an active team member." };
    let updated = 0;
    for (const id of ids) {
      const [kind, rawId] = id.split("-");
      const requestId = Number(rawId);
      const table = kind === "custom" ? "trip_requests" : "package_reservations";
      const { data: current, error: lookupError } = await supabase.from(table)
        .select("id, reference, status, assigned_to").eq("id", requestId).maybeSingle();
      if (lookupError || !current) continue;
      if (current.assigned_to === input.assignedTo) { updated += 1; continue; }
      const now = new Date().toISOString();
      const { error: updateError } = await supabase.from(table)
        .update({ assigned_to: input.assignedTo, updated_by: member.id, updated_at: now }).eq("id", requestId);
      if (updateError) continue;
      const { error: activityError } = await supabase.from("request_activity").insert({
        request_kind: kind, request_id: requestId, reference: current.reference,
        activity_type: "assignment", summary: `Bulk assignment: assigned to ${assignee.full_name}`,
        from_status: current.status, to_status: current.status, author_member_id: member.id,
      });
      if (!activityError) updated += 1;
    }
    revalidatePath("/admin/requests");
    return { success: updated === ids.length, message: `Assigned ${updated} of ${ids.length} selected bookings.`, completedAt: new Date().toISOString() };
  } catch (error) {
    console.error("[assignSelectedBookings]", error);
    return { success: false, message: "The selected bookings could not be assigned." };
  }
}

/** Audited entry point: runs sendBookingPaymentRequestImpl and records it in the audit log on success. */
export async function sendBookingPaymentRequest(...args: Parameters<typeof sendBookingPaymentRequestImpl>) {
  const result = await sendBookingPaymentRequestImpl(...args);
  if (result.success) await logAudit("booking.payment_requested", result.message || "Sent a payment request", { type: String(args[1].get("requestKind") ?? "booking"), id: String(args[1].get("requestId") ?? "") });
  return result;
}

/** Audited entry point: runs setRequestArchiveStateImpl and records it in the audit log on success. */
export async function setRequestArchiveState(...args: Parameters<typeof setRequestArchiveStateImpl>) {
  const result = await setRequestArchiveStateImpl(...args);
  if (result.success) await logAudit("booking.archive_changed", result.message || "Archived or restored a booking", { type: String(args[1].get("requestKind") ?? "booking"), id: String(args[1].get("requestId") ?? "") });
  return result;
}

/** Audited entry point: runs permanentlyDeleteRequestImpl and records it in the audit log on success. */
export async function permanentlyDeleteRequest(...args: Parameters<typeof permanentlyDeleteRequestImpl>) {
  const result = await permanentlyDeleteRequestImpl(...args);
  if (result.success) await logAudit("booking.deleted", result.message || "Permanently deleted a booking", { type: String(args[1].get("requestKind") ?? "booking"), id: String(args[1].get("requestId") ?? "") });
  return result;
}

/** Audited entry point: runs assignSelectedBookingsImpl and records it in the audit log on success. */
export async function assignSelectedBookings(...args: Parameters<typeof assignSelectedBookingsImpl>) {
  const result = await assignSelectedBookingsImpl(...args);
  if (result.success) await logAudit("booking.bulk_assigned", result.message || "Assigned bookings in bulk", { type: "booking" }, { count: args[0].ids.length, assignedTo: args[0].assignedTo });
  return result;
}
