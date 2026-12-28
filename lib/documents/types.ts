/** One piece of an agreement. `x` may contain **bold** parts and line breaks. */
export type DocumentBlock =
  | { t: "h1" | "h2" | "h3" | "p"; x: string }
  | { t: "ul"; i: string[] }
  /** Where the signer lists work they made before joining (Schedule A). `none` is what they declare if there is none. */
  | { t: "ip"; none: string };

export type ScheduleRow = { description: string; period: string; owner: string; use: string };

export type StaffDocument = {
  id: string;
  member_id: string;
  kind: "agreement" | "letter";
  position: number;
  title: string;
  party_label: string;
  role_title: string;
  body: DocumentBlock[];
  body_hash: string;
  signer_name: string | null;
  signer_consent: string | null;
  signer_signature: string | null;
  signer_schedule: ScheduleRow[] | null;
  signed_at: string | null;
  witness_name: string | null;
  witness_contact: string | null;
  witness_signature: string | null;
  witnessed_at: string | null;
  company_name: string | null;
  company_position: string | null;
  company_signature: string | null;
  company_signed_at: string | null;
};

/** A document without its text and signatures, for lists. */
export type StaffDocumentSummary = Pick<
  StaffDocument,
  "id" | "member_id" | "kind" | "position" | "title" | "role_title" | "signer_name" | "signed_at" | "witness_name" | "witnessed_at" | "company_signed_at"
>;

export const SIGNING_CONSENT =
  "I have read this document and I agree to it. I agree to sign it electronically, and that my electronic signature counts as my signature.";

export type FileStage = "empty" | "signing" | "witness" | "countersign" | "complete";

/** Where one person's file has got to. */
export function fileStage(documents: StaffDocumentSummary[]): FileStage {
  const agreements = documents.filter((d) => d.kind === "agreement");
  if (agreements.length === 0) return "empty";
  if (agreements.some((d) => !d.signed_at)) return "signing";
  if (agreements.some((d) => !d.witnessed_at)) return "witness";
  if (agreements.some((d) => !d.company_signed_at)) return "countersign";
  return "complete";
}

export function formatSignedAt(value: string): string {
  return new Date(value).toLocaleString("en-GB", {
    day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Accra",
  }) + " GMT";
}
