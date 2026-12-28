"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, PenLine, Plus, Trash2 } from "lucide-react";
import SignaturePad from "@/components/admin/documents/SignaturePad";
import { buttonClass } from "@/components/admin/ui";
import { SIGNING_CONSENT, type ScheduleRow } from "@/lib/documents/types";
import type { signMyDocument } from "@/app/actions/staff-documents";

export const fieldClass =
  "min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 focus:border-brand-blue-600 focus:outline-none focus:ring-2 focus:ring-brand-blue-600/30";

const emptyRow: ScheduleRow = { description: "", period: "", owner: "", use: "" };
const rowFields: Array<[keyof ScheduleRow, string]> = [
  ["description", "What is it?"],
  ["period", "When was it made?"],
  ["owner", "Who owns it?"],
  ["use", "How will TransVista use it?"],
];

/** The signing form at the end of an agreement. */
export default function SignDocument({ id, hash, title, needsSchedule, lastName, lastSignature, nextHref, action }: {
  id: string; hash: string; title: string; needsSchedule: boolean;
  lastName: string; lastSignature: string | null;
  /** Where to go after signing: the next document, or back to the file. */
  nextHref: string;
  action: typeof signMyDocument;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [name, setName] = useState(lastName);
  const [agreed, setAgreed] = useState(false);
  const [signature, setSignature] = useState<string | null>(lastSignature);
  const [hasIp, setHasIp] = useState<boolean | null>(null);
  const [rows, setRows] = useState<ScheduleRow[]>([emptyRow]);
  const [error, setError] = useState<string | null>(null);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (needsSchedule && hasIp === null) return setError("Choose one of the two Schedule A answers.");
    if (needsSchedule && hasIp && rows.some((row) => rowFields.some(([key]) => !row[key].trim()))) return setError("Fill in every Schedule A box, or remove the empty item.");
    if (!/\S+\s+\S+/.test(name.trim())) return setError("Enter your full legal name, as shown on your Ghana Card.");
    if (!agreed) return setError("Tick the box to confirm that you have read and agree.");
    if (!signature) return setError("Draw your signature in the box.");
    setError(null);
    start(async () => {
      const result = await action({ id, hash, title, name, signature, schedule: needsSchedule ? (hasIp ? rows : []) : null });
      if (!result.ok) return setError(result.error);
      router.push(nextHref);
    });
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      {needsSchedule && (
        <fieldset className="space-y-3">
          <legend className="text-sm font-medium text-slate-700">Schedule A: did you make anything before joining that you will use in your TransVista work?</legend>
          {([[false, "No, I have nothing to list"], [true, "Yes, I want to list it"]] as const).map(([value, label]) => (
            <label key={label} className="flex min-h-11 items-center gap-3 rounded-lg border border-slate-200 px-3 text-[15px] text-slate-800">
              <input type="radio" name="has-ip" checked={hasIp === value} onChange={() => setHasIp(value)} className="h-5 w-5 accent-brand-blue-600" />
              {label}
            </label>
          ))}
          {hasIp && rows.map((row, i) => (
            <div key={i} className="space-y-3 rounded-lg border border-slate-200 p-3">
              {rowFields.map(([key, label]) => (
                <label key={key} className="block text-sm font-medium text-slate-700">
                  {label}
                  <input className={`${fieldClass} mt-1`} maxLength={200} value={row[key]} onChange={(e) => setRows(rows.map((r, j) => (j === i ? { ...r, [key]: e.target.value } : r)))} />
                </label>
              ))}
              {rows.length > 1 && (
                <button type="button" onClick={() => setRows(rows.filter((_, j) => j !== i))} className={buttonClass("ghost", "min-h-11")}>
                  <Trash2 className="h-4 w-4" aria-hidden="true" /> Remove item {i + 1}
                </button>
              )}
            </div>
          ))}
          {hasIp && rows.length < 10 && (
            <button type="button" onClick={() => setRows([...rows, emptyRow])} className={buttonClass("secondary", "min-h-11")}>
              <Plus className="h-4 w-4" aria-hidden="true" /> Add another
            </button>
          )}
        </fieldset>
      )}

      <label className="block text-sm font-medium text-slate-700">
        Full legal name
        <input className={`${fieldClass} mt-1.5`} value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoComplete="name" aria-describedby="legal-name-help" />
        <span id="legal-name-help" className="mt-1 block font-normal text-slate-500">Exactly as shown on your Ghana Card.</span>
      </label>

      <SignaturePad label="Your signature" value={signature} onChange={setSignature} />

      <label className="flex items-start gap-3 text-[15px] leading-6 text-slate-800">
        <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-brand-blue-600" />
        {SIGNING_CONSENT}
      </label>

      {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <button type="submit" disabled={pending} className={buttonClass("primary", "min-h-12 w-full text-base")}>
        {pending ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <PenLine className="h-5 w-5" aria-hidden="true" />}
        {pending ? "Signing…" : "Sign this document"}
      </button>
    </form>
  );
}
