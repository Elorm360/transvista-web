import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BadgeCheck, Download } from "lucide-react";
import { signMyDocument } from "@/app/actions/staff-documents";
import DocumentBody from "@/components/admin/documents/DocumentBody";
import SignDocument from "@/components/admin/documents/SignDocument";
import SectionCard from "@/components/admin/SectionCard";
import { buttonClass } from "@/components/admin/ui";
import { getAdminSession } from "@/lib/auth/requireAdminArea";
import { getLastSignature, getStaffDocument, getStaffDocuments } from "@/lib/documents/getStaffDocuments";
import { formatSignedAt, type StaffDocument } from "@/lib/documents/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "My file" };

export default async function StaffDocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const { access } = await getAdminSession();
  const doc = await getStaffDocument((await params).id);
  if (!doc) notFound();
  const mine = doc.member_id === access.memberId;
  const back = mine ? "/admin/my-file" : `/admin/my-file?member=${doc.member_id}`;
  const agreements = (await getStaffDocuments(doc.member_id)).filter((d) => d.kind === "agreement");
  const canSign = mine && doc.kind === "agreement" && !doc.signed_at;
  const next = agreements.find((d) => !d.signed_at && d.id !== doc.id);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href={back} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand-blue-700 hover:underline"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to the file</Link>
        <a href={`/admin/my-file/${doc.id}/pdf`} target="_blank" rel="noopener" className={buttonClass("secondary", "min-h-11")}><Download className="h-4 w-4" aria-hidden="true" /> PDF copy</a>
      </div>
      <article className="rounded-xl border border-slate-200 bg-white p-5 sm:p-8">
        {doc.kind === "agreement" && <p className="text-sm text-slate-500">Document {agreements.findIndex((d) => d.id === doc.id) + 1} of {agreements.length}</p>}
        <h1 className="mb-4 mt-1 text-2xl font-semibold tracking-tight text-slate-900">{doc.title}</h1>
        {canSign && doc.company_signed_at && (
          <p className="mb-4 flex items-start gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
            <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> {doc.company_name} has already signed this for TransVista. You&apos;ll see the signature at the end.
          </p>
        )}
        <DocumentBody body={doc.body} schedule={doc.signer_schedule} />
        <Signatures doc={doc} />
      </article>
      {canSign && (
        <SectionCard title="Sign" subtitle="Read the whole document first. If you have a question, ask before you sign.">
          <SignDocument
            key={doc.id}
            id={doc.id}
            hash={doc.body_hash}
            title={doc.title}
            needsSchedule={doc.body.some((block) => block.t === "ip")}
            lastName={agreements.find((d) => d.signer_name)?.signer_name ?? ""}
            lastSignature={await getLastSignature("signer", doc.member_id)}
            nextHref={next ? `/admin/my-file/${next.id}` : "/admin/my-file"}
            action={signMyDocument}
          />
        </SectionCard>
      )}
    </div>
  );
}

function Signatures({ doc }: { doc: StaffDocument }) {
  const signatures = [
    { label: "For TransVista Africa Ltd", name: doc.company_name, sub: doc.company_position, image: doc.company_signature, at: doc.company_signed_at },
    ...(doc.kind === "agreement"
      ? [
          { label: doc.party_label, name: doc.signer_name, sub: doc.role_title, image: doc.signer_signature, at: doc.signed_at },
          { label: "Witness", name: doc.witness_name, sub: doc.witness_contact, image: doc.witness_signature, at: doc.witnessed_at },
        ]
      : []),
  ].filter((s) => s.at);
  if (signatures.length === 0) return null;
  return (
    <div className="mt-8 grid gap-4 border-t border-slate-200 pt-6 sm:grid-cols-3">
      {signatures.map((s) => (
        <div key={s.label} className="text-sm">
          <p className="font-semibold text-slate-900">{s.label}</p>
          <div className="my-2 h-20 rounded-lg border border-slate-200" style={{ background: "#fff" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s.image!} alt={`Signature of ${s.name}`} className="h-full w-full object-contain p-1" />
          </div>
          <p className="font-medium text-slate-900">{s.name}</p>
          <p className="text-slate-600">{s.sub}</p>
          <p className="text-slate-500">{formatSignedAt(s.at!)}</p>
        </div>
      ))}
    </div>
  );
}
