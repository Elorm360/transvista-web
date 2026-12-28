"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, PenLine } from "lucide-react";
import SignaturePad from "@/components/admin/documents/SignaturePad";
import { fieldClass } from "@/components/admin/documents/SignDocument";
import { buttonClass } from "@/components/admin/ui";
import type { witnessMyDocuments } from "@/app/actions/staff-documents";

/** Filled in by the witness, on the team member's phone. */
export default function WitnessForm({ signerName, action }: { signerName: string; action: typeof witnessMyDocuments }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [signature, setSignature] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!/\S+\s+\S+/.test(name.trim())) return setError("Enter the witness's full name.");
    if (contact.trim().length < 3) return setError("Enter the witness's phone number or address.");
    if (!signature) return setError("The witness needs to sign in the box.");
    if (!confirmed) return setError("The witness needs to tick the box.");
    setError(null);
    start(async () => {
      const result = await action({ name, contact, signature });
      if (!result.ok) return setError(result.error);
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <label className="block text-sm font-medium text-slate-700">
        Witness&apos;s full name
        <input className={`${fieldClass} mt-1.5`} value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoComplete="off" />
      </label>
      <label className="block text-sm font-medium text-slate-700">
        Witness&apos;s phone number or address
        <input className={`${fieldClass} mt-1.5`} value={contact} onChange={(e) => setContact(e.target.value)} maxLength={200} autoComplete="off" />
      </label>
      <SignaturePad label="Witness's signature" value={signature} onChange={setSignature} />
      <label className="flex items-start gap-3 text-[15px] leading-6 text-slate-800">
        <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-brand-blue-600" />
        I was present and saw {signerName} sign these documents. I agree to sign as a witness electronically.
      </label>
      {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <button type="submit" disabled={pending} className={buttonClass("primary", "min-h-12 w-full text-base")}>
        {pending ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <PenLine className="h-5 w-5" aria-hidden="true" />}
        {pending ? "Signing…" : "Sign as witness"}
      </button>
    </form>
  );
}
