import { createClient } from "@/lib/supabase/server";
import type { StaffDocument, StaffDocumentSummary } from "@/lib/documents/types";

/**
 * Read as the signed-in person: the database only returns their own documents,
 * or everyone's for the owner.
 */
export async function getStaffDocuments(memberId?: string): Promise<StaffDocumentSummary[]> {
  const supabase = await createClient();
  let query = supabase
    .from("staff_documents")
    .select("id, member_id, kind, position, title, role_title, signer_name, signed_at, witness_name, witnessed_at, company_signed_at")
    .order("position");
  if (memberId) query = query.eq("member_id", memberId);
  const { data, error } = await query;
  if (error) {
    console.error("[getStaffDocuments]", error);
    throw new Error("The documents could not be loaded.");
  }
  return data as StaffDocumentSummary[];
}

export async function getStaffDocument(id: string): Promise<StaffDocument | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("staff_documents").select("*").eq("id", id).maybeSingle();
  if (error) {
    console.error("[getStaffDocument]", error);
    throw new Error("The document could not be loaded.");
  }
  return data as StaffDocument | null;
}

/** The last signature this person drew, so they don't have to draw it for every document. */
export async function getLastSignature(by: "signer" | "company", memberId?: string): Promise<string | null> {
  const supabase = await createClient();
  const [signature, at] = by === "signer" ? (["signer_signature", "signed_at"] as const) : (["company_signature", "company_signed_at"] as const);
  let query = supabase.from("staff_documents").select("signer_signature, company_signature").not(at, "is", null).order(at, { ascending: false }).limit(1);
  if (memberId) query = query.eq("member_id", memberId);
  const { data } = await query;
  return data?.[0]?.[signature] ?? null;
}
