"use server";

import { createClient } from "@/lib/supabase/server";
import { allowFormSubmission } from "@/lib/security/rateLimit";
import { sendWelcomeEmail } from "@/lib/email/sendWelcomeEmail";
import { sendAdminNotification } from "@/lib/email/sendAdminNotification";

/**
 * joinWaitlist
 *
 * Server Action that validates and inserts a waitlist lead into Supabase,
 * then sends the welcome email and an internal admin notification.
 *
 * Architecture:
 *   Browser → Client Validation → Server Action → Supabase → Welcome Email
 *            → Admin Notification → Success
 *
 * Order of operations:
 *   1. Save lead to database — this is the most important action.
 *   2. Send welcome email — if this fails, we still return success.
 *      The lead is never lost, and we can retry the email later.
 *   2.5 Send admin notification — independently wrapped in its own
 *       try/catch so a failure here never blocks the welcome email or
 *       the success response.
 *   3. Return success to the user.
 *
* Centralizing all database writes in a single action makes it easy to
 * extend with email automation, Slack notifications, analytics, and
 * rate limiting later — without changing any component code.
 */

/**
 * classifySupabaseError
 *
 * Maps common Postgres/Supabase error codes to a human-friendly
 * message so the user sees something actionable instead of the
 * generic "couldn't complete your request" catch-all.
 *
 *   - 42P01  undefined_table       → table missing → run the migration
 *   - 42501  insufficient_privilege → RLS/policy blocks the operation
 *   - 23505  unique_violation      → email already exists (duplicate)
 *
 * @param error - The Supabase error object
 * @returns A user-facing message string
 */
function classifySupabaseError(error: {
  code?: string;
  message?: string;
}): string {
  switch (error?.code) {
case "42P01":
      return "Our database isn't ready yet. Please try again later.";
    case "42501":
      return "We couldn't save your details due to a permissions issue. Please try again later.";
    case "23505":
      return "This email is already registered.";
    default:
      return error?.message || "We couldn't complete your request at the moment.";
  }
}

export async function joinWaitlist(data: {
  fullName: string;
  email: string;
  phone?: string;
  country: string;
  interest: string;
  /** Honeypot: hidden from people, so any value means a bot. */
  website?: string;
}) {
  // Bots fill every field; quietly pretend it worked and save nothing.
  if (data.website?.trim()) {
    return { success: true, duplicate: false, emailSent: true, adminNotified: false };
  }

  const fullName = data.fullName.trim().slice(0, 120);
  const normalizedEmail = data.email.trim().toLowerCase();
  const phone = data.phone?.trim().slice(0, 30) || null;
  const country = data.country.trim().slice(0, 80);
  const interest = data.interest.trim().slice(0, 200);

  /* ── Server-side validation (never trust client input) ── */
  if (!fullName) {
    throw new Error("Full name is required.");
  }

  if (!normalizedEmail) {
    throw new Error("Email is required.");
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new Error("Please enter a valid email address.");
  }

  if (!country) {
    throw new Error("Country is required.");
  }

  if (!interest) {
    throw new Error("Interest is required.");
  }

  /* ── Step 0: Rate limit (returned as a flag; thrown errors are masked in production) ── */
  if (!(await allowFormSubmission("waitlist", { email: normalizedEmail }))) {
    return {
      success: false,
      duplicate: false,
      rateLimited: true,
      emailSent: false,
      adminNotified: false,
    };
  }

  /* ── Step 1: Insert into Supabase ── */
  const supabase = await createClient();
  const { error } = await supabase.from("leads").insert({
    full_name: fullName,
    email: normalizedEmail,
    phone,
    country,
    interest,
  });

  if (error) {
    // Log the real Supabase error so the root cause is visible in the
    // server console (e.g. 42P01 = table missing, 42501 = RLS/permission,
    // 23505 = unique violation on email).
    console.error("[joinWaitlist] Insert failed:", {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });

    if (error.code === "23505") {
      return {
        success: false,
        duplicate: true,
        emailSent: false,
        adminNotified: false,
      };
    }

    // If the table is missing or RLS blocks the insert, surface a
    // clearer message instead of the generic one.
    throw new Error(classifySupabaseError(error));
  }

  /* ── Step 2: Send welcome email (graceful failure) ── */
  let emailSent = false;
  try {
    await sendWelcomeEmail(fullName, normalizedEmail, interest);
    emailSent = true;
  } catch (emailError) {
    console.error("[joinWaitlist] Failed to send welcome email:", {
      error:
        emailError instanceof Error
          ? {
              name: emailError.name,
              message: emailError.message,
              stack: emailError.stack,
            }
          : emailError,
      lead: {
        email: normalizedEmail,
        fullName,
      },
    });
  }

  /* ── Step 2.5: Send admin notification (graceful failure) ── */
  let adminNotified = false;
  try {
    await sendAdminNotification({
      fullName,
      email: normalizedEmail,
      phone: phone ?? undefined,
      country,
      interest,
    });
    adminNotified = true;
  } catch (notificationError) {
    console.error("[joinWaitlist] Failed to send admin notification:", {
      error:
        notificationError instanceof Error
          ? {
              name: notificationError.name,
              message: notificationError.message,
              stack: notificationError.stack,
            }
          : notificationError,
      lead: {
        email: normalizedEmail,
        fullName,
      },
    });
  }

/* ── Step 3: Return success ── */
  return {
    success: true,
    duplicate: false,
    emailSent,
    adminNotified,
  };
}
