import { getAdminSession } from "@/lib/auth/requireAdminArea";
import { getStaffDocument } from "@/lib/documents/getStaffDocuments";
import { createStaffDocumentPdf } from "@/lib/pdf/createStaffDocumentPdf";

export const dynamic = "force-dynamic";

/** A PDF copy of one document. The database only returns it to its owner or the company owner. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  await getAdminSession();
  const doc = await getStaffDocument((await params).id);
  if (!doc) return new Response("Not found", { status: 404 });
  const pdf = await createStaffDocumentPdf(doc);
  const name = `TransVista ${doc.title}`.replace(/[^A-Za-z0-9 ]+/g, "").trim().replace(/ +/g, "-");
  return new Response(pdf as BodyInit, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${name}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
