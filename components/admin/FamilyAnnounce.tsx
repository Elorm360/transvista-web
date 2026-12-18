"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, Mail, Megaphone, Send, X } from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import { sendFamilyAnnouncement, sendFamilyTest } from "@/app/actions/family";
import { unwrapActionResult } from "@/lib/actions/result";
import type { CommunityMember } from "@/lib/dashboard/getCommunityMembers";
import { defaultAudience, firstName, inAudience, type FamilyAudience } from "@/lib/family/audience";
import { familyRegions, familyStatuses, familyTripLengths, SITE_URL, type FamilyStatus } from "@/lib/family/config";
import { whatsappChatLink } from "@/lib/whatsapp";
import { buttonClass } from "@/components/admin/ui";
import { cn } from "@/lib/utils";

const field =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-blue-500 focus:outline-none focus:ring-2 focus:ring-brand-blue-600/20";

const exampleBody = `Our next group trip is open: a weekend in the Volta Region.

- Dates: ___
- Wli Waterfalls, Tafi Atome Monkey Sanctuary and a night at Waterfall Lodge
- Transport from Accra, guides, entry fees and the lodge are included
- Price: GHS ___ per person

Spaces are limited. Reply to this email or WhatsApp us to hold your place.`;

type Step = "compose" | "confirm" | "done";

export default function FamilyAnnounce({
  members,
  onClose,
}: {
  members: CommunityMember[];
  onClose: () => void;
}) {
  const router = useRouter();
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [ctaLabel, setCtaLabel] = useState("See the trip");
  const [ctaUrl, setCtaUrl] = useState("/trips");
  const [audience, setAudience] = useState<FamilyAudience>(defaultAudience);
  const [testEmail, setTestEmail] = useState("info@transvistaafrica.com");
  const [step, setStep] = useState<Step>("compose");
  const [busy, setBusy] = useState<"" | "test" | "send">("");
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [result, setResult] = useState<{ sent: number; failed: number } | null>(null);
  const [copied, setCopied] = useState(false);

  const matched = useMemo(
    () =>
      members.filter((m) =>
        inAudience(
          {
            email: m.email,
            interest: m.interest,
            status: m.status,
            regions: m.regions,
            tripLength: m.tripLength,
            unsubscribedAt: m.unsubscribedAt,
          },
          audience,
        ),
      ),
    [members, audience],
  );
  const withPhone = matched.filter((m) => m.phone);
  const unsubscribed = members.filter((m) => m.unsubscribedAt).length;

  const fullCtaUrl = ctaUrl.startsWith("/") ? `${SITE_URL}${ctaUrl}` : ctaUrl;
  const whatsappText = (name: string) =>
    [`Hi ${firstName(name)},`, subject, body, ctaUrl ? fullCtaUrl : "", "TransVista Africa"]
      .filter((part) => part.trim())
      .join("\n\n");

  const input = { subject, body, ctaLabel, ctaUrl, audience };
  const ready = subject.trim().length >= 3 && body.trim().length >= 10;

  function toggle<T extends string>(list: T[], value: T): T[] {
    return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
  }

  async function sendTest() {
    setBusy("test");
    setMessage(null);
    try {
      const r = unwrapActionResult(await sendFamilyTest({ ...input, testEmail }));
      setMessage({ tone: "ok", text: `Test sent to ${r.to}. Check how it looks before sending to everyone.` });
    } catch (e) {
      setMessage({ tone: "error", text: e instanceof Error ? e.message : "The test could not be sent." });
    } finally {
      setBusy("");
    }
  }

  async function sendAll() {
    setBusy("send");
    setMessage(null);
    try {
      const r = unwrapActionResult(await sendFamilyAnnouncement(input));
      setResult(r);
      setStep("done");
      router.refresh();
    } catch (e) {
      setStep("compose");
      setMessage({ tone: "error", text: e instanceof Error ? e.message : "The announcement could not be sent." });
    } finally {
      setBusy("");
    }
  }

  async function copyWhatsApp() {
    try {
      await navigator.clipboard.writeText(whatsappText("there").replace(/^Hi There,/, "Hi everyone,"));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setMessage({ tone: "error", text: "Could not copy. Select the text and copy it yourself." });
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-start justify-center overflow-y-auto p-4 sm:p-8" role="dialog" aria-modal="true" aria-labelledby="announce-title">
      <div className="fixed inset-0 bg-black/40 backdrop-blur-sm" onClick={() => !busy && onClose()} aria-hidden="true" />
      <div className="relative w-full max-w-3xl rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-100 px-6 py-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-orange-50 text-brand-orange-800">
              <Megaphone className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 id="announce-title" className="text-lg font-semibold text-slate-900">Announce a trip to the Family</h2>
              <p className="text-sm text-slate-500">Email everyone who matches, or message them one by one on WhatsApp.</p>
            </div>
          </div>
          <button type="button" onClick={onClose} disabled={!!busy} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        {step === "done" && result ? (
          <div className="space-y-4 px-6 py-8 text-center">
            <p className="text-2xl font-semibold text-slate-900">Sent to {result.sent} {result.sent === 1 ? "person" : "people"}</p>
            {result.failed > 0 && (
              <p className="text-sm text-red-700">{result.failed} could not be sent. Try those again later.</p>
            )}
            <p className="text-sm text-slate-600">
              Anyone who was &quot;New&quot; is now &quot;Contacted&quot;. Replies go to info@transvistaafrica.com.
            </p>
            <button type="button" onClick={onClose} className={buttonClass("primary")}>Done</button>
          </div>
        ) : (
          <div className="grid gap-6 px-6 py-6 lg:grid-cols-[1.4fr_1fr]">
            {/* ── Message ── */}
            <div className="space-y-4">
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-slate-700">Subject</span>
                <input className={field} value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={150} placeholder="New trip: Volta weekend" />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-slate-700">Message</span>
                <textarea className={cn(field, "min-h-[220px]")} value={body} onChange={(e) => setBody(e.target.value)} maxLength={6000} placeholder={exampleBody} />
                <span className="mt-1 block text-xs text-slate-500">
                  Each email starts with &quot;Hi [first name],&quot;. Leave a blank line between paragraphs; start lines with &quot;- &quot; for a list.{" "}
                  {!body && (
                    <button type="button" className="font-semibold text-brand-blue-600 underline" onClick={() => setBody(exampleBody)}>
                      Use the example
                    </button>
                  )}
                </span>
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1.5 block text-sm font-medium text-slate-700">Button text</span>
                  <input className={field} value={ctaLabel} onChange={(e) => setCtaLabel(e.target.value)} maxLength={60} />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-sm font-medium text-slate-700">Button link</span>
                  <input className={field} value={ctaUrl} onChange={(e) => setCtaUrl(e.target.value)} maxLength={500} placeholder="/trips/your-trip" />
                </label>
              </div>
            </div>

            {/* ── Audience ── */}
            <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <p className="text-sm font-semibold text-slate-900">Who gets it</p>
              <div className="flex gap-2">
                {(["travellers", "everyone"] as const).map((who) => (
                  <button
                    key={who}
                    type="button"
                    onClick={() => setAudience((a) => ({ ...a, who }))}
                    aria-pressed={audience.who === who}
                    className={chip(audience.who === who)}
                  >
                    {who === "travellers" ? "Travellers" : "Everyone"}
                  </button>
                ))}
              </div>
              <ChipFilter
                legend="Wants to visit (any of)"
                options={familyRegions.filter((r) => r.value !== "anywhere")}
                selected={audience.regions}
                onToggle={(v) => setAudience((a) => ({ ...a, regions: toggle(a.regions, v) }))}
              />
              <ChipFilter
                legend="Trip length"
                options={familyTripLengths.filter((t) => t.value !== "any")}
                selected={audience.tripLengths}
                onToggle={(v) => setAudience((a) => ({ ...a, tripLengths: toggle(a.tripLengths, v) }))}
              />
              <label className="flex items-start gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  className="mt-0.5"
                  checked={audience.includeUnknown}
                  onChange={(e) => setAudience((a) => ({ ...a, includeUnknown: e.target.checked }))}
                />
                Include people who didn&apos;t say (most early sign-ups)
              </label>
              <ChipFilter
                legend="Stages"
                options={familyStatuses.map((s) => ({ value: s.value, label: s.label }))}
                selected={audience.statuses}
                onToggle={(v) => setAudience((a) => ({ ...a, statuses: toggle(a.statuses, v as FamilyStatus) }))}
              />
              <div className="rounded-lg bg-white p-3 text-sm">
                <p className="font-semibold text-slate-900">
                  {matched.length} {matched.length === 1 ? "person" : "people"} will get this email
                </p>
                <p className="text-slate-500">
                  {withPhone.length} with a phone number{unsubscribed ? ` · ${unsubscribed} unsubscribed, left out` : ""}
                </p>
              </div>
            </div>

            {/* ── Feedback + actions ── */}
            <div className="space-y-4 lg:col-span-2">
              {message && (
                <p role="status" className={cn("rounded-xl border p-3 text-sm", message.tone === "ok" ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-red-200 bg-red-50 text-red-800")}>
                  {message.text}
                </p>
              )}

              {step === "confirm" ? (
                <div className="rounded-xl border border-brand-orange-200 bg-brand-orange-50 p-4">
                  <p className="text-sm font-semibold text-slate-900">
                    Send &quot;{subject.trim()}&quot; to {matched.length} {matched.length === 1 ? "person" : "people"} now?
                  </p>
                  <p className="mt-1 text-sm text-slate-600">Emails can&apos;t be called back once sent.</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" onClick={sendAll} disabled={!!busy} className={buttonClass("primary")}>
                      <Send className="h-4 w-4" aria-hidden="true" />
                      {busy === "send" ? "Sending…" : `Yes, send to ${matched.length}`}
                    </button>
                    <button type="button" onClick={() => setStep("compose")} disabled={!!busy} className={buttonClass("secondary")}>
                      Go back
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                  <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-end">
                    <label className="block flex-1">
                      <span className="mb-1.5 block text-sm font-medium text-slate-700">Send a test to</span>
                      <input className={field} type="email" value={testEmail} onChange={(e) => setTestEmail(e.target.value)} />
                    </label>
                    <button type="button" onClick={sendTest} disabled={!ready || !!busy} className={buttonClass("secondary")}>
                      <Mail className="h-4 w-4" aria-hidden="true" />
                      {busy === "test" ? "Sending…" : "Send test"}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep("confirm")}
                    disabled={!ready || matched.length === 0 || !!busy}
                    className={buttonClass("primary")}
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                    Email {matched.length} {matched.length === 1 ? "person" : "people"}
                  </button>
                </div>
              )}

              {/* ── WhatsApp, one by one ── */}
              <details className="rounded-xl border border-slate-200 p-4">
                <summary className="cursor-pointer text-sm font-semibold text-slate-900">
                  Or send on WhatsApp ({withPhone.length} with a number)
                </summary>
                <p className="mt-2 text-sm text-slate-600">
                  Each button opens WhatsApp with the message typed in for that person. Check it and press send yourself.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" onClick={copyWhatsApp} disabled={!ready} className={buttonClass("secondary")}>
                    <Copy className="h-4 w-4" aria-hidden="true" />
                    {copied ? "Copied" : "Copy message (for groups or Status)"}
                  </button>
                </div>
                {ready ? (
                  <ul className="mt-3 divide-y divide-slate-100">
                    {withPhone.map((m) => (
                      <li key={m.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                        <span className="text-slate-800">{m.fullName}</span>
                        <a
                          href={whatsappChatLink(m.phone ?? "", whatsappText(m.fullName))}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                        >
                          <FaWhatsapp className="h-3.5 w-3.5" aria-hidden="true" />
                          Open chat
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-xs text-slate-500">Write the subject and message first.</p>
                )}
              </details>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function chip(on: boolean) {
  return cn(
    "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
    on ? "border-brand-blue-600 bg-brand-blue-600 text-white" : "border-slate-200 bg-white text-slate-700 hover:border-slate-300",
  );
}

function ChipFilter({
  legend,
  options,
  selected,
  onToggle,
}: {
  legend: string;
  options: { value: string; label: string }[];
  selected: string[];
  onToggle: (value: string) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">{legend}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <button key={o.value} type="button" aria-pressed={selected.includes(o.value)} onClick={() => onToggle(o.value)} className={chip(selected.includes(o.value))}>
            {o.label.replace(/ \(.*\)$/, "")}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
