"use server";

import { revalidatePath } from "next/cache";
import { render } from "@react-email/render";
import { createClient } from "@/lib/supabase/server";
import { hasAdminArea, NO_ACCESS_MESSAGE, resolveAdminAccess } from "@/lib/auth/access";
import { toActionResult } from "@/lib/actions/result";
import { logAudit } from "@/lib/audit";
import { getResend } from "@/lib/email/resend";
import FamilyAnnouncement from "@/emails/family-announcement";
import { familyStatuses, familyStatusLabel, SITE_URL, type FamilyStatus } from "@/lib/family/config";
import { cleanAudience, firstName, inAudience, type FamilyAudience } from "@/lib/family/audience";

const FROM = "TransVista Africa <trips@transvistaafrica.com>";
const REPLY_TO = "info@transvistaafrica.com";
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function requireCommunity() {
  if (!(await hasAdminArea("community"))) throw new Error(NO_ACCESS_MESSAGE);
  const access = await resolveAdminAccess();
  if (access.status !== "ok") throw new Error(NO_ACCESS_MESSAGE);
  return access.access;
}

function cleanBlock(value: unknown, max: number) {
  return String(value ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/[ \t]+/g, " "))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, max);
}

/** Team: move a Family member to another stage and keep notes. */
export async function updateFamilyMember(id: string, changes: { status: string; notes: string }) {
  return toActionResult(async () => {
    const me = await requireCommunity();
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error("This member could not be found. Refresh the page.");
    if (!familyStatuses.some((s) => s.value === changes.status)) throw new Error("Choose a stage.");
    const notes = cleanBlock(changes.notes, 4000);

    const supabase = await createClient();
    const { data: before } = await supabase.from("leads").select("full_name, status").eq("id", id).maybeSingle();
    if (!before) throw new Error("This member could not be found. Refresh the page.");

    const { error } = await supabase
      .from("leads")
      .update({ status: changes.status, notes: notes || null, updated_by: me.memberId })
      .eq("id", id);
    if (error) {
      console.error("[updateFamilyMember]", error);
      throw new Error("The changes could not be saved. Please try again.");
    }

    const moved = before.status !== changes.status;
    await logAudit(
      moved ? "family.status_changed" : "family.updated",
      moved
        ? `Moved ${before.full_name} from ${familyStatusLabel(before.status)} to ${familyStatusLabel(changes.status)}`
        : `Updated notes for ${before.full_name}`,
      { type: "lead", id },
      { from: before.status, to: changes.status },
    );
    revalidatePath("/admin/community");
    return { ok: true };
  });
}

type AnnouncementInput = {
  subject: string;
  body: string;
  ctaLabel?: string;
  ctaUrl?: string;
  audience: Partial<FamilyAudience>;
};

function cleanAnnouncement(input: AnnouncementInput) {
  const subject = String(input.subject ?? "").trim().replace(/\s+/g, " ").slice(0, 150);
  const body = cleanBlock(input.body, 6000);
  const ctaLabel = String(input.ctaLabel ?? "").trim().slice(0, 60);
  let ctaUrl = String(input.ctaUrl ?? "").trim().slice(0, 500);

  if (subject.length < 3) throw new Error("Add a subject.");
  if (body.length < 10) throw new Error("Write the message (at least a sentence).");
  if (ctaUrl && ctaUrl.startsWith("/")) ctaUrl = `${SITE_URL}${ctaUrl}`;
  if (ctaUrl && !/^https:\/\/[^\s]+$/i.test(ctaUrl)) throw new Error("The button link must start with https:// (or / for a page on our website).");
  if (Boolean(ctaLabel) !== Boolean(ctaUrl)) throw new Error("Give the button both a label and a link, or leave both empty.");

  return { subject, body, ctaLabel, ctaUrl, audience: cleanAudience(input.audience) };
}

async function renderFor(
  a: ReturnType<typeof cleanAnnouncement>,
  name: string,
  unsubscribeUrl: string,
) {
  return render(
    <FamilyAnnouncement
      firstName={firstName(name)}
      subject={a.subject}
      body={a.body}
      ctaLabel={a.ctaLabel || undefined}
      ctaUrl={a.ctaUrl || undefined}
      unsubscribeUrl={unsubscribeUrl}
    />,
  );
}

/** Team: send one copy of the announcement to a single address to check it. */
export async function sendFamilyTest(input: AnnouncementInput & { testEmail: string }) {
  return toActionResult(async () => {
    const me = await requireCommunity();
    const a = cleanAnnouncement(input);
    const to = String(input.testEmail ?? "").trim().toLowerCase();
    if (!emailPattern.test(to)) throw new Error("Enter an email address for the test.");

    const html = await renderFor(a, me.memberName, `${SITE_URL}/unsubscribe`);
    const { error } = await getResend().emails.send({
      from: FROM,
      to,
      replyTo: REPLY_TO,
      subject: `[Test] ${a.subject}`,
      html,
    });
    if (error) {
      console.error("[sendFamilyTest]", error);
      throw new Error("The test email could not be sent. Please try again.");
    }
    return { ok: true, to };
  });
}

/** Team: email the announcement to every Family member in the audience. */
export async function sendFamilyAnnouncement(input: AnnouncementInput) {
  return toActionResult(async () => {
    const me = await requireCommunity();
    const a = cleanAnnouncement(input);
    const supabase = await createClient();

    const { data: rows, error } = await supabase
      .from("leads")
      .select("id, full_name, email, interest, status, regions, trip_length, unsubscribed_at, unsubscribe_token");
    if (error) {
      console.error("[sendFamilyAnnouncement] load", error);
      throw new Error("The Family list could not be loaded. Please try again.");
    }

    const recipients = (rows ?? []).filter((r) =>
      inAudience(
        {
          email: r.email,
          interest: r.interest ?? "",
          status: r.status ?? "new",
          regions: r.regions ?? [],
          tripLength: r.trip_length,
          unsubscribedAt: r.unsubscribed_at,
        },
        a.audience,
      ),
    );
    if (recipients.length === 0) throw new Error("Nobody matches this audience. Widen the filters.");
    if (recipients.length > 2000) throw new Error("This audience is too large to send from here. Narrow the filters.");

    const { data: log, error: logError } = await supabase
      .from("family_announcements")
      .insert({
        subject: a.subject,
        body: a.body,
        cta_label: a.ctaLabel || null,
        cta_url: a.ctaUrl || null,
        audience: a.audience,
        recipients: recipients.length,
        sent_by: me.memberId,
      })
      .select("id")
      .single();
    if (logError || !log) {
      console.error("[sendFamilyAnnouncement] log", logError);
      throw new Error("The announcement could not be started. Please try again.");
    }

    const sentIds: string[] = [];
    let failed = 0;

    for (let i = 0; i < recipients.length; i += 100) {
      const chunk = recipients.slice(i, i + 100);
      const emails = await Promise.all(
        chunk.map(async (r) => {
          const unsubscribeUrl = `${SITE_URL}/unsubscribe?t=${r.unsubscribe_token}`;
          return {
            from: FROM,
            to: r.email,
            replyTo: REPLY_TO,
            subject: a.subject,
            html: await renderFor(a, r.full_name, unsubscribeUrl),
            headers: {
              "List-Unsubscribe": `<${SITE_URL}/api/unsubscribe?t=${r.unsubscribe_token}>`,
              "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
            },
          };
        }),
      );
      const { error: sendError } = await getResend().batch.send(emails);
      if (sendError) {
        console.error("[sendFamilyAnnouncement] batch", sendError);
        failed += chunk.length;
      } else {
        sentIds.push(...chunk.map((r) => r.id));
      }
    }

    await supabase.from("family_announcements").update({ sent: sentIds.length, failed }).eq("id", log.id);

    if (sentIds.length) {
      const now = new Date().toISOString();
      await supabase.from("leads").update({ last_emailed_at: now, updated_by: me.memberId }).in("id", sentIds);
      // Someone we've now written to is no longer "New".
      await supabase
        .from("leads")
        .update({ status: "contacted" satisfies FamilyStatus, updated_by: me.memberId })
        .in("id", sentIds)
        .eq("status", "new");
    }

    await logAudit(
      "family.announcement_sent",
      `Emailed "${a.subject}" to ${sentIds.length} Family member${sentIds.length === 1 ? "" : "s"}${failed ? ` (${failed} failed)` : ""}`,
      { type: "family_announcement", id: log.id },
      { audience: a.audience, sent: sentIds.length, failed },
    );
    revalidatePath("/admin/community");

    if (sentIds.length === 0) throw new Error("The emails could not be sent. Nothing went out; please try again.");
    return { sent: sentIds.length, failed };
  });
}
