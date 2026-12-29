"use server";

import { revalidatePath } from "next/cache";
import { logAudit } from "@/lib/audit";
import { toActionResult } from "@/lib/actions/result";
import { getAdminSession } from "@/lib/auth/requireAdminArea";
import { SIGNING_CONSENT, type ScheduleRow } from "@/lib/documents/types";
import { createClient } from "@/lib/supabase/server";

/**
 * Signing for "My file". The database decides who may sign what and in which
 * order (see the staff_documents migration); these only pass the request on as
 * the signed-in person.
 */
async function call<T = void>(name: string, args: Record<string, unknown>): Promise<T> {
  await getAdminSession();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(name, args);
  if (error) {
    // P0001 = a message written for the person; anything else is a fault.
    if (error.code === "P0001") throw new Error(error.message);
    console.error(`[${name}]`, error);
    throw new Error("That could not be saved. Check your connection and try again.");
  }
  revalidatePath("/admin", "layout");
  return data as T;
}

export async function signMyDocument(input: { id: string; hash: string; title: string; name: string; signature: string; schedule: ScheduleRow[] | null }) {
  return toActionResult(async () => {
    await call("sign_my_document", {
      p_id: input.id, p_hash: input.hash, p_name: input.name, p_consent: SIGNING_CONSENT, p_signature: input.signature, p_schedule: input.schedule,
    });
    await logAudit("document.signed", `Signed ${input.title}`, { type: "staff_document", id: input.id });
  });
}

export async function witnessMyDocuments(input: { name: string; contact: string; signature: string }) {
  return toActionResult(async () => {
    await call("witness_my_documents", { p_name: input.name, p_contact: input.contact, p_signature: input.signature });
    await logAudit("document.witnessed", "A witness signed their documents", { type: "staff_document" });
  });
}

export async function signForCompany(input: { memberIds: string[]; signature: string }) {
  return toActionResult(async () => {
    const files = await call<number>("sign_documents_for_company", { p_members: input.memberIds, p_signature: input.signature });
    await logAudit("document.company_signed", `Signed ${files} team ${files === 1 ? "file" : "files"} for the company`, { type: "staff_document" }, { members: input.memberIds });
  });
}

export async function reopenDocuments(memberId: string) {
  return toActionResult(async () => {
    await call("reopen_staff_documents", { p_member: memberId });
    await logAudit("document.reopened", "Cleared signatures so a team member can sign again", { type: "team_member", id: memberId });
  });
}

export async function importDocuments(json: string) {
  return toActionResult(async () => {
    let documents: unknown;
    try {
      documents = JSON.parse(json);
    } catch {
      throw new Error("This is not a documents file.");
    }
    const count = await call<number>("import_staff_documents", { p_documents: documents });
    await logAudit("document.added", `Added ${count} documents to team files`, { type: "staff_document" });
    return count;
  });
}
