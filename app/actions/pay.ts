"use server";

import { isPayToken, type PaymentStart, type PaymentStep, startCardPayment, startMomoPayment, submitPaymentCode, checkPayment } from "@/lib/payments/paystack";
import { emailTripDetails } from "@/lib/transport/notify";

type Answer<T> = { ok: true; data: T } | { ok: false; error: string };
const gone = { ok: false as const, error: "This payment link is not valid. Please refresh the page." };
const isPayment = (payment: string) => /^TVPAY-[A-Z0-9-]{8,40}$/.test(payment);

/** Paying without leaving the page. The payment service checks the link and the amount again. */
export async function payByMomo(token: string, input: { phone: string; network: string; amount: number }): Promise<Answer<PaymentStep>> {
  if (!isPayToken(String(token))) return gone;
  return startMomoPayment(token, { phone: String(input.phone).slice(0, 30), network: String(input.network), amount: Number(input.amount) });
}

export async function sendPayCode(payment: string, code: string): Promise<Answer<PaymentStep>> {
  if (!isPayment(String(payment))) return gone;
  return submitPaymentCode(payment, String(code).slice(0, 12));
}

export async function payByCard(token: string): Promise<Answer<PaymentStart>> {
  if (!isPayToken(String(token))) return gone;
  return startCardPayment(token);
}

export async function checkMyPayment(payment: string): Promise<Answer<{ status: string; receipt: string | null }>> {
  if (!isPayment(String(payment))) return gone;
  const result = await checkPayment(payment);
  if (!result.ok) return result;
  // Partners may have filled everything in before the customer paid.
  if (result.data.status === "success") await emailTripDetails();
  return { ok: true, data: { status: result.data.status, receipt: result.data.receipt } };
}
