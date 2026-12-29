import Link from "next/link";
import { ArrowLeft, BadgeCheck, ChevronRight, PenLine } from "lucide-react";
import { reopenDocuments, signForCompany, witnessMyDocuments } from "@/app/actions/staff-documents";
import { CompanySignForm, ReopenButton } from "@/components/admin/documents/CompanySignForm";
import FileOverview from "@/components/admin/documents/FileOverview";
import ImportDocuments from "@/components/admin/documents/ImportDocuments";
import WitnessForm from "@/components/admin/documents/WitnessForm";
import PageHeader from "@/components/admin/PageHeader";
import SectionCard from "@/components/admin/SectionCard";
import { buttonClass } from "@/components/admin/ui";
import { getAdminSession } from "@/lib/auth/requireAdminArea";
import { getLastSignature, getStaffDocuments } from "@/lib/documents/getStaffDocuments";
import { fileStage, type FileStage, type StaffDocumentSummary } from "@/lib/documents/types";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = { title: "My file" };

const stageLabel: Record<FileStage, string> = {
  empty: "No documents yet",
  signing: "Still signing",
  witness: "Needs a witness",
  countersign: "Needs your signature",
  complete: "Complete",
};

export default async function MyFilePage({ searchParams }: { searchParams: Promise<{ member?: string }> }) {
  const { access } = await getAdminSession();
  if (access.role === "owner") return <OwnerView member={(await searchParams).member} />;

  const documents = await getStaffDocuments(access.memberId);
  const stage = fileStage(documents);
  const next = documents.find((d) => d.kind === "agreement" && !d.signed_at);
  const started = documents.some((d) => d.signed_at);
  const signerName = documents.find((d) => d.signer_name)?.signer_name ?? access.memberName;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="My file" description="Your agreements with TransVista Africa Ltd. Only you and the Founder & CEO can see them." />
      {stage === "empty" && <SectionCard title="Nothing here yet"><p className="text-sm text-slate-600">Your documents will appear here when they are ready to sign.</p></SectionCard>}
      {next && (
        <Link href={`/admin/my-file/${next.id}`} className={buttonClass("primary", "min-h-12 w-full text-base")}>
          <PenLine className="h-5 w-5" aria-hidden="true" /> {started ? "Continue signing" : "Start reading and signing"}
        </Link>
      )}
      {stage === "witness" && (
        <SectionCard title="Now hand your phone to your witness" subtitle="Someone who watched you sign. It can't be the Founder & CEO.">
          <WitnessForm signerName={signerName} action={witnessMyDocuments} />
        </SectionCard>
      )}
      {stage === "countersign" && <Notice title="You're done signing">Your documents are waiting for the Founder &amp; CEO to sign. Your letter of appointment will then appear here.</Notice>}
      {stage === "complete" && <Notice title="Everything is signed">Welcome to the team, {documents[0].role_title}. Open any document below to download your copy.</Notice>}
      {stage !== "empty" && <SectionCard title="Your documents"><FileOverview documents={documents} /></SectionCard>}
    </div>
  );
}

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
      <BadgeCheck className="h-6 w-6 shrink-0" aria-hidden="true" />
      <div><p className="font-semibold">{title}</p><p className="mt-0.5 text-sm">{children}</p></div>
    </div>
  );
}

function signedByCompany(documents: StaffDocumentSummary[]) {
  return documents.every((d) => d.company_signed_at);
}

async function OwnerView({ member }: { member?: string }) {
  const supabase = await createClient();
  const [documents, { data: members }] = await Promise.all([
    getStaffDocuments(),
    supabase.from("admin_team_members").select("id, full_name").order("full_name"),
  ]);
  const files = (members ?? [])
    .map((m) => ({ ...m, documents: documents.filter((d) => d.member_id === m.id) }))
    .filter((m) => m.documents.length > 0);
  const file = files.find((f) => f.id === member);
  const unsigned = files.filter((f) => !signedByCompany(f.documents));

  if (file) {
    const stage = fileStage(file.documents);
    const legalName = file.documents.find((d) => d.signer_name)?.signer_name;
    const witness = file.documents.find((d) => d.witness_name)?.witness_name;
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <Link href="/admin/my-file" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand-blue-700 hover:underline"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> All files</Link>
        <PageHeader title={file.full_name} description={file.documents[0].role_title} />
        {!signedByCompany(file.documents) && (
          <SectionCard title="Sign for TransVista" subtitle={legalName ? `Signed as ${legalName}${witness ? `, witnessed by ${witness}` : ""}. Check the names before you sign.` : `${file.full_name} will see your signature before they sign.`}>
            <CompanySignForm memberIds={[file.id]} label={`Sign ${file.full_name}'s file`} lastSignature={await getLastSignature("company")} action={signForCompany} />
          </SectionCard>
        )}
        {stage === "complete" && <Notice title="Fully signed">{legalName} is officially your {file.documents[0].role_title}.</Notice>}
        <SectionCard title="Documents"><FileOverview documents={file.documents} /></SectionCard>
        {stage !== "complete" && file.documents.some((d) => d.signed_at || d.company_signed_at) && <ReopenButton memberId={file.id} memberName={file.full_name} action={reopenDocuments} />}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Team files" description="Everyone's agreements. Each person sees only their own." />
      {unsigned.length > 0 && (
        <SectionCard title="Sign for TransVista" subtitle={`Your signature goes on the files of ${unsigned.map((f) => f.full_name).join(", ")}. They see it when they open their documents.`}>
          <CompanySignForm memberIds={unsigned.map((f) => f.id)} label={unsigned.length === 1 ? "Sign this file" : `Sign all ${unsigned.length} files`} lastSignature={await getLastSignature("company")} action={signForCompany} />
        </SectionCard>
      )}
      {files.length > 0 && (
        <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
          {files.map((f) => {
            const stage = fileStage(f.documents);
            const agreements = f.documents.filter((d) => d.kind === "agreement");
            return (
              <li key={f.id}>
                <Link href={`/admin/my-file?member=${f.id}`} className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-slate-50">
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium text-slate-900">{f.full_name}</span>
                    <span className="block text-sm text-slate-500">{f.documents[0].role_title}</span>
                  </span>
                  <span className={`text-right text-sm font-medium ${stage === "complete" ? "text-emerald-700" : !signedByCompany(f.documents) ? "text-brand-orange-900" : "text-slate-600"}`}>
                    {!signedByCompany(f.documents) ? "Needs your signature" : stage === "signing" ? `Signed ${agreements.filter((d) => d.signed_at).length} of ${agreements.length}` : stageLabel[stage]}
                  </span>
                  <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <SectionCard title="Add documents" subtitle="Choose a prepared documents file. Unsigned documents for the same people are replaced.">
        <ImportDocuments />
      </SectionCard>
    </div>
  );
}
