"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { respondToJob, saveJobDriver } from "@/app/actions/transport";
import { errorClass, fieldClass, labelClass } from "@/components/transport/fields";
import { Button } from "@/components/ui/button";
import { unwrapActionResult } from "@/lib/actions/result";
import type { Driver } from "@/lib/transport/server";

const messageOf = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong. Please try again.");

export function JobResponse({ token, answerBy }: { token: string; answerBy: string }) {
  const router = useRouter();
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function answer(accept: boolean) {
    setBusy(true);
    setError("");
    try {
      unwrapActionResult(await respondToJob(token, accept, reason));
      router.refresh();
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-6">
      <p className="text-base text-body">Please answer by <strong>{answerBy}</strong>. After that we ask another company.</p>
      {declining ? (
        <div className="mt-4">
          <label className={labelClass}>Why not this time? (optional)<input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} placeholder="For example: no car free that day" className={fieldClass} /></label>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <Button onClick={() => answer(false)} disabled={busy} variant="secondary">{busy ? "Sending…" : "Decline this job"}</Button>
            <Button onClick={() => setDeclining(false)} disabled={busy} variant="ghost">Go back</Button>
          </div>
        </div>
      ) : (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Button onClick={() => answer(true)} disabled={busy} size="lg">{busy ? "Sending…" : "Accept job"}</Button>
          <Button onClick={() => setDeclining(true)} disabled={busy} size="lg" variant="outline">Decline</Button>
        </div>
      )}
      {error && <p role="alert" className={`mt-4 ${errorClass}`}>{error}</p>}
    </div>
  );
}

export function JobDriver({ token, driver }: { token: string; driver: Driver | null }) {
  const router = useRouter();
  const [editing, setEditing] = useState(!driver);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (key: string) => String(form.get(key) ?? "");
    setBusy(true);
    setError("");
    try {
      unwrapActionResult(await saveJobDriver(token, { name: text("name"), phone: text("phone"), plate: text("plate") }));
      setEditing(false);
      router.refresh();
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-6 border-t border-slate-200 pt-6">
      <h2 className="font-display text-xl font-semibold text-ink">Driver and car</h2>
      {!editing ? (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <p className="text-base text-body" role="status">{driver ? `${driver.name}, ${driver.phone}, ${driver.plate}` : "Saved."}</p>
          <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>Change</Button>
        </div>
      ) : (
        <form onSubmit={save} className="mt-3 grid gap-4 sm:grid-cols-2">
          <label className={`${labelClass} sm:col-span-2`}>Driver’s name<input name="name" required minLength={2} maxLength={120} defaultValue={driver?.name} className={fieldClass} /></label>
          <label className={labelClass}>Driver’s phone<input name="phone" type="tel" required minLength={7} maxLength={30} defaultValue={driver?.phone} className={fieldClass} /></label>
          <label className={labelClass}>Number plate<input name="plate" required minLength={4} maxLength={20} defaultValue={driver?.plate} className={fieldClass} /></label>
          <Button type="submit" disabled={busy} className="sm:col-span-2 sm:w-fit">{busy ? "Saving…" : "Save driver"}</Button>
        </form>
      )}
      {error && <p role="alert" className={`mt-4 ${errorClass}`}>{error}</p>}
    </div>
  );
}
