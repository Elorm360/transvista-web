"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, PenLine } from "lucide-react";
import SignaturePad from "@/components/admin/documents/SignaturePad";
import { buttonClass } from "@/components/admin/ui";
import type { countersignDocuments, reopenDocuments } from "@/app/actions/staff-documents";

/** The owner signs for the company, or sends the file back if something is wrong. */
export function CountersignForm({ memberId, memberName, lastSignature, action }: { memberId: string; memberName: string; lastSignature: string | null; action: typeof countersignDocuments }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [signature, setSignature] = useState<string | null>(lastSignature);
  const [error, setError] = useState<string | null>(null);

  function submit() {
    if (!signature) return setError("Draw your signature in the box.");
    setError(null);
    start(async () => {
      const result = await action({ memberId, signature });
      if (!result.ok) return setError(result.error);
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      <SignaturePad label="Your signature for TransVista Africa Ltd" value={signature} onChange={setSignature} />
      {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <button type="button" onClick={submit} disabled={pending} className={buttonClass("primary", "min-h-12 w-full text-base")}>
        {pending ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <PenLine className="h-5 w-5" aria-hidden="true" />}
        {pending ? "Signing…" : `Countersign everything for ${memberName}`}
      </button>
      <p className="text-sm text-slate-500">After this, nothing in the file can be changed.</p>
    </div>
  );
}

export function ReopenButton({ memberId, memberName, action }: { memberId: string; memberName: string; action: typeof reopenDocuments }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  if (!asking) {
    return <button type="button" onClick={() => setAsking(true)} className={buttonClass("ghost", "min-h-11")}>Something is wrong: let them sign again</button>;
  }
  return (
    <div className="space-y-3 rounded-lg border border-red-200 p-3">
      <p className="text-sm text-slate-700">This erases {memberName}&apos;s signatures and the witness&apos;s signature on every document. They will have to sign again.</p>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={pending}
          className={buttonClass("danger", "min-h-11")}
          onClick={() => start(async () => {
            const result = await action(memberId);
            if (!result.ok) return setError(result.error);
            setAsking(false);
            router.refresh();
          })}
        >
          {pending ? "Erasing…" : "Erase signatures"}
        </button>
        <button type="button" onClick={() => setAsking(false)} className={buttonClass("secondary", "min-h-11")}>Keep them</button>
      </div>
    </div>
  );
}
