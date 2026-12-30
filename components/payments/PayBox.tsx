"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, CreditCard, Loader2, Lock, Smartphone } from "lucide-react";
import { checkMyPayment, payByCard, payByMomo, sendPayCode } from "@/app/actions/pay";
import { errorClass, fieldClass, labelClass } from "@/components/transport/fields";
import { Button } from "@/components/ui/button";
import { guessNetwork, isMomoPhone, localPhone, momoNetworks } from "@/content/momo";

type Popup = { resumeTransaction: (accessCode: string, on: { onSuccess: () => void; onCancel: () => void; onError: () => void }) => void };
declare global { interface Window { PaystackPop?: new () => Popup } }

const POPUP = "https://js.paystack.co/v2/inline.js";
/** How long to wait for someone to approve on their phone before offering another try. */
const PATIENCE = 3 * 60_000;

function loadPopup() {
  return new Promise<void>((resolve, reject) => {
    if (window.PaystackPop) return resolve();
    const script = document.createElement("script");
    script.src = POPUP;
    script.onload = () => resolve();
    script.onerror = () => { script.remove(); reject(new Error("blocked")); };
    document.head.appendChild(script);
  });
}

type Step = "closed" | "form" | "code" | "approve" | "slow" | "paid";

/**
 * Pays on the page the customer is already on. Mobile Money needs only a
 * number; cards open in Paystack's window on top, so we never see a card.
 */
export function PayBox({ token, amount, label, test = false, startOpen = false }: { token: string; amount: number; label: string; test?: boolean; startOpen?: boolean }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>(startOpen ? "form" : "closed");
  const [method, setMethod] = useState<"momo" | "card">("momo");
  const [phone, setPhone] = useState("");
  const [picked, setPicked] = useState("");
  const [payment, setPayment] = useState("");
  const [hint, setHint] = useState("");
  const [paidLabel, setPaidLabel] = useState(label);
  const [receipt, setReceipt] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const network = picked || guessNetwork(phone);

  // Move to each new step, so it is read out and never missed below the fold.
  useEffect(() => { if (step !== "closed" && step !== "form") heading.current?.focus(); }, [step]);

  // While someone approves on their phone, look every few seconds.
  useEffect(() => {
    if (step !== "approve" || !payment) return;
    const started = Date.now();
    let live = true;
    let timer = 0;
    async function look() {
      const result = await checkMyPayment(payment).catch(() => null);
      if (!live) return;
      if (result?.ok && result.data.status === "success") return done(result.data.receipt);
      if (result?.ok && result.data.status === "failed") return failed();
      if (Date.now() - started > PATIENCE) return setStep("slow");
      timer = window.setTimeout(look, 4000);
    }
    timer = window.setTimeout(look, 3000);
    return () => { live = false; window.clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new step or payment restarts it
  }, [step, payment]);

  function done(number: string | null) {
    setReceipt(number);
    setStep("paid");
    router.refresh();
  }
  function failed() {
    setError("The payment didn’t go through, and you haven’t been charged. Check your balance and number, then try again.");
    setStep("form");
  }
  async function attempt(work: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await work();
    } catch {
      setError("We couldn’t connect. Check your internet and try again.");
    } finally {
      setBusy(false);
    }
  }
  function follow(result: Awaited<ReturnType<typeof payByMomo>>) {
    if (!result.ok) return setError(result.error);
    setPayment(result.data.payment);
    setHint(result.data.message ?? "");
    if (result.data.step === "paid") done(result.data.receipt ?? null);
    else if (result.data.step === "failed") failed();
    else setStep(result.data.step);
  }

  function pay(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPaidLabel(label);
    if (method === "card") return void attempt(openCard);
    if (!isMomoPhone(phone)) return setError("Enter a Ghana Mobile Money number, like 024 123 4567.");
    if (!network) return setError("Choose your network.");
    void attempt(async () => follow(await payByMomo(token, { phone: localPhone(phone), network, amount })));
  }
  async function openCard() {
    const started = await payByCard(token);
    if (!started.ok) return setError(started.error);
    const { payment: reference, url, accessCode } = started.data;
    const leave = () => window.location.assign(url);
    // An old payment service, or a blocked window: use Paystack's own page.
    if (!accessCode) return leave();
    try {
      await loadPopup();
      new window.PaystackPop!().resumeTransaction(accessCode, {
        onSuccess: () => { setPayment(reference); setHint(""); setStep("approve"); },
        onCancel: () => setError("You closed the card window. You haven’t been charged."),
        onError: leave,
      });
    } catch {
      leave();
    }
  }
  function sendCode(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get("code") ?? "").trim();
    void attempt(async () => follow(await sendPayCode(payment, code)));
  }
  function checkAgain() {
    void attempt(async () => {
      const result = await checkMyPayment(payment);
      if (!result.ok) return setError(result.error);
      if (result.data.status === "success") done(result.data.receipt);
      else if (result.data.status === "failed") failed();
      else setError("We still haven’t received it.");
    });
  }

  if (step === "closed") return <Button size="lg" className="mt-4 w-full sm:w-auto" onClick={() => setStep("form")}>Pay {label}</Button>;

  const title = "font-display text-xl font-semibold text-ink outline-none";
  const problem = error && <p role="alert" className={`mt-4 ${errorClass}`}>{error}</p>;
  const choice = "flex min-h-[52px] cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-border bg-white px-3 text-base font-semibold text-ink has-[:checked]:border-indigo has-[:checked]:bg-indigo has-[:checked]:text-ivory has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-sunrise/60";

  return (
    <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-5 text-left">
      {step === "form" && (
        <form onSubmit={pay} noValidate>
          <fieldset>
            <legend className={labelClass}>How would you like to pay?</legend>
            <div className="mt-2 grid grid-cols-2 gap-3">
              <label className={choice}><input type="radio" name="method" className="sr-only" checked={method === "momo"} onChange={() => { setMethod("momo"); setError(""); }} /><Smartphone className="h-5 w-5" aria-hidden />MoMo</label>
              <label className={choice}><input type="radio" name="method" className="sr-only" checked={method === "card"} onChange={() => { setMethod("card"); setError(""); }} /><CreditCard className="h-5 w-5" aria-hidden />Card</label>
            </div>
          </fieldset>
          {method === "momo" ? (
            <>
              <label className={`mt-5 ${labelClass}`}>Mobile Money number
                <input type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => { setPhone(e.target.value); setError(""); }} placeholder="024 123 4567" className={fieldClass} />
              </label>
              <label className={`mt-4 ${labelClass}`}>Network
                <select value={network} onChange={(e) => { setPicked(e.target.value); setError(""); }} className={fieldClass}>
                  <option value="">Choose your network</option>
                  {momoNetworks.map((n) => <option key={n.value} value={n.value}>{n.label}</option>)}
                </select>
              </label>
              {test && <p className="mt-3 text-sm leading-6 text-slate-700"><strong>Team test:</strong> use 055 123 4987 with MTN MoMo. Real numbers don’t work in a test.</p>}
            </>
          ) : <p className="mt-5 text-base leading-7 text-body">Your card details go into a secure Paystack window on this page. TransVista never sees them.</p>}
          {problem}
          <Button type="submit" size="lg" disabled={busy} className="mt-5 w-full">{busy ? "One moment…" : `Pay ${label}`}</Button>
        </form>
      )}

      {step === "code" && (
        <form onSubmit={sendCode}>
          <h2 ref={heading} tabIndex={-1} className={title}>Enter your code</h2>
          <p className="mt-1 text-base leading-7 text-body">{hint || "Your network has sent a code to your phone."}</p>
          <label className={`mt-4 ${labelClass}`}>Code<input name="code" required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{4,8}" maxLength={8} className={fieldClass} /></label>
          {problem}
          <Button type="submit" size="lg" disabled={busy} className="mt-5 w-full">{busy ? "Checking…" : "Continue"}</Button>
          <Button type="button" variant="ghost" className="mt-2 w-full" disabled={busy} onClick={() => { setError(""); setStep("form"); }}>Start again</Button>
        </form>
      )}

      {step === "approve" && (
        <div role="status">
          <Loader2 className="h-9 w-9 animate-spin text-indigo motion-reduce:animate-none" aria-hidden />
          <h2 ref={heading} tabIndex={-1} className={`mt-3 ${title}`}>{method === "card" ? "Checking your payment" : "Approve it on your phone"}</h2>
          <p className="mt-1 text-base leading-7 text-body">{method === "card" ? "This takes a few seconds." : `Enter your PIN on the ${momoNetworks.find((n) => n.value === network)?.label ?? "Mobile Money"} message to pay ${paidLabel}. This page updates by itself.`}</p>
          {method === "momo" && <p className="mt-3 text-sm leading-6 text-slate-600">{network === "mtn" ? "No message? Dial *170#, choose My Wallet, then My Approvals." : "No message? Wait a few seconds and check your phone is on."}</p>}
        </div>
      )}

      {step === "slow" && (
        <div>
          <h2 ref={heading} tabIndex={-1} className={title}>We haven’t received it yet</h2>
          <p className="mt-1 text-base leading-7 text-body">If you’ve already approved it, check again. If not, you can start again. Please approve only one request.</p>
          {problem}
          <Button size="lg" disabled={busy} className="mt-5 w-full" onClick={checkAgain}>{busy ? "Checking…" : "I’ve approved it, check again"}</Button>
          <Button variant="ghost" disabled={busy} className="mt-2 w-full" onClick={() => { setError(""); setStep("form"); }}>Start again</Button>
        </div>
      )}

      {step === "paid" && (
        <div role="status">
          <CheckCircle2 className="h-10 w-10 text-success" aria-hidden />
          <h2 ref={heading} tabIndex={-1} className={`mt-3 ${title}`}>Payment received. Thank you!</h2>
          <p className="mt-1 text-base leading-7 text-body">{paidLabel} has been added to your trip.{receipt && ` Receipt ${receipt}.`}</p>
        </div>
      )}

      {step !== "paid" && <p className="mt-4 flex items-center gap-2 text-sm text-slate-600"><Lock className="h-4 w-4 shrink-0" aria-hidden />Secured by Paystack. We never see your card or PIN.</p>}
    </div>
  );
}
