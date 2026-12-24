"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { answerTripQuote } from "@/app/actions/tripBuilder";
import { errorClass } from "@/components/transport/fields";
import { Button } from "@/components/ui/button";
import { unwrapActionResult } from "@/lib/actions/result";

export function QuoteAnswer({ token, itemId, name }: { token: string; itemId: string; name: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function answer(accept: boolean) {
    setBusy(true);
    setError("");
    try {
      unwrapActionResult(await answerTripQuote(token, itemId, accept));
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 flex flex-col gap-3 sm:flex-row">
      <Button onClick={() => answer(true)} disabled={busy} aria-label={`Yes, add ${name}`}>Yes, add it</Button>
      <Button onClick={() => answer(false)} disabled={busy} variant="outline" aria-label={`No thanks to ${name}`}>No thanks</Button>
      {error && <p role="alert" className={errorClass}>{error}</p>}
    </div>
  );
}
