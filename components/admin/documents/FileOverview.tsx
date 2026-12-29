import Link from "next/link";
import { CheckCircle2, ChevronRight, Circle, FileText } from "lucide-react";
import { fileStage, formatSignedAt, type StaffDocumentSummary } from "@/lib/documents/types";

/** One person's documents, with what's signed and what isn't. */
export default function FileOverview({ documents }: { documents: StaffDocumentSummary[] }) {
  const agreements = documents.filter((d) => d.kind === "agreement");
  const signed = agreements.filter((d) => d.signed_at).length;
  const complete = fileStage(documents) === "complete";
  const steps = [
    { label: "Founder & CEO signs", done: agreements.every((d) => d.company_signed_at) },
    { label: `Team member signs (${signed} of ${agreements.length})`, done: signed === agreements.length },
    { label: "Witness signs", done: agreements.every((d) => d.witnessed_at) },
  ];
  return (
    <div className="space-y-5">
      <ol className="grid gap-2 sm:grid-cols-3">
        {steps.map((step) => (
          <li key={step.label} className="flex items-center gap-2 text-sm text-slate-700">
            {step.done ? <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" /> : <Circle className="h-5 w-5 shrink-0 text-slate-300" aria-hidden="true" />}
            {step.label}<span className="sr-only">{step.done ? " (done)" : " (not yet)"}</span>
          </li>
        ))}
      </ol>
      <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
        {documents.map((doc) => {
          const done = doc.kind === "letter" ? complete : Boolean(doc.signed_at);
          const status = complete ? "Complete"
            : doc.kind === "letter" ? "Released when everyone has signed"
            : doc.signed_at ? `Signed by the team member, ${formatSignedAt(doc.signed_at)}`
            : doc.company_signed_at ? "Signed by the Founder & CEO. Waiting for the team member"
            : "Not signed yet";
          return (
            <li key={doc.id}>
              <Link href={`/admin/my-file/${doc.id}`} className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-slate-50">
                {done
                  ? <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
                  : <FileText className="h-5 w-5 shrink-0 text-slate-400" aria-hidden="true" />}
                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-slate-900">{doc.title}</span>
                  <span className="block text-sm text-slate-500">{status}</span>
                </span>
                <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" aria-hidden="true" />
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
