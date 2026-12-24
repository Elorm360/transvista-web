/**
 * Calls the `paystack` Supabase Edge Function (in the transvista-mobile
 * repo). The function holds the Paystack secret key and always works out the
 * amount from the database; this website only passes the pay link token or
 * the payment reference.
 */
export type PaymentQuote = {
  kind: "package" | "custom" | "plan";
  reference: string;
  title: string;
  name: string;
  currency: string;
  total: number | null;
  amountPaid: number;
  amountDue: number;
  payable: boolean;
  reason: string | null;
  /** A made-up trip from the team test: no real money is taken. */
  test?: boolean;
};

export type PaymentCheck = {
  status: "success" | "pending" | "failed" | "abandoned";
  receipt: string | null;
  amount: number;
  currency: string;
  reference: string;
};

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

async function callPaystack<T>(body: Record<string, unknown>): Promise<Result<T>> {
  const url = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/paystack`;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: key, Authorization: `Bearer ${key}` },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    const data = (await response.json().catch(() => ({}))) as T & { error?: string };
    if (!response.ok) return { ok: false, error: data.error ?? "The payment service is not available right now." };
    return { ok: true, data };
  } catch (error) {
    console.error("[paystack] request failed:", error);
    return { ok: false, error: "We could not reach the payment service. Please try again in a moment." };
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isPayToken = (token: string) => UUID.test(token);

export const quotePayment = (token: string) => callPaystack<PaymentQuote>({ action: "quote", token });

export const startPayment = (token: string) =>
  callPaystack<{ payment: string; url: string }>({ action: "start", token });

export const checkPayment = (payment: string) => callPaystack<PaymentCheck>({ action: "check", payment });

export const formatAmount = (currency: string, amount: number) =>
  `${currency} ${amount.toLocaleString("en-GH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
