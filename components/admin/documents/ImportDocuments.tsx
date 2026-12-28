"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { importDocuments } from "@/app/actions/staff-documents";

/** Owner only: add prepared documents to team files. */
export default function ImportDocuments() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-slate-700">
        Documents file
        <input
          type="file"
          accept="application/json,.json"
          disabled={pending}
          className="mt-1.5 block w-full text-sm text-slate-600 file:mr-3 file:min-h-11 file:rounded-lg file:border-0 file:bg-slate-100 file:px-4 file:font-semibold file:text-slate-700"
          onChange={(event) => {
            const input = event.target;
            const file = input.files?.[0];
            if (!file) return;
            start(async () => {
              const result = await importDocuments(await file.text());
              setMessage(result.ok ? `${result.data} documents added.` : result.error);
              input.value = "";
              router.refresh();
            });
          }}
        />
      </label>
      <p role="status" className="text-sm text-slate-600">{pending ? "Adding…" : message}</p>
    </div>
  );
}
