import "server-only";

import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

export type PaystackMethod = "card" | "bank_transfer" | "ussd";
export type PaystackCurrency = "USD" | "NGN";

export type PaystackTransferInstructions = { accountName: string; accountNumber: string; bankName: string; expiresAt: string };

export function getPaystackSecret(): string {
  const secret = process.env.PAYSTACK_SECRET_KEY?.trim();
  if (!secret) throw new Error("Paystack is not configured: PAYSTACK_SECRET_KEY is missing.");
  return secret;
}

function positiveIntegerEnv(name: string, required = false): number {
  const raw = process.env[name]?.trim();
  if (!raw) {
    if (required) throw new Error(`Missing required payment fee configuration: ${name}`);
    return 0;
  }
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < 0) throw new Error(`Invalid payment fee configuration: ${name}`);
  return value;
}

export function calculatePaystackCustomerFee(baseMinor: number, method: PaystackMethod, currency: PaystackCurrency): number {
  if (!Number.isSafeInteger(baseMinor) || baseMinor <= 0) throw new RangeError("Payment amount must be a positive integer.");
  const prefix = `PAYSTACK_FEE_${method.toUpperCase()}_${currency}`;
  const bps = positiveIntegerEnv(`${prefix}_BPS`, true);
  const fixed = positiveIntegerEnv(`${prefix}_FIXED_MINOR`);
  const cap = positiveIntegerEnv(`${prefix}_CAP_MINOR`);
  if (bps > 5_000) throw new Error("Configured Paystack fee percentage is outside the supported range.");
  const grossedPercentage = bps === 0 ? 0 : Math.floor(((baseMinor + fixed) * bps + (10_000 - bps) - 1) / (10_000 - bps));
  const fee = grossedPercentage + fixed;
  return cap > 0 ? Math.min(fee, cap) : fee;
}

export async function getUsdToNgnRate(): Promise<{ rate: number; quotedAt: Date; source: string }> {
  const response = await fetch("https://open.er-api.com/v6/latest/USD", {
    method: "GET",
    headers: { accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) throw new Error("The FX rate service is unavailable.");
  const data = await response.json() as {
    result?: string;
    time_last_update_unix?: number;
    rates?: { NGN?: number };
  };
  const rate = data.rates?.NGN;
  const timestamp = data.time_last_update_unix;
  if (data.result !== "success" || !rate || !Number.isFinite(rate) || rate <= 0 || !timestamp) {
    throw new Error("The FX rate service returned an invalid USD/NGN quote.");
  }
  const quotedAt = new Date(timestamp * 1000);
  if (Date.now() - quotedAt.getTime() > 24 * 60 * 60 * 1000 || quotedAt.getTime() > Date.now() + 5 * 60 * 1000) {
    throw new Error("The available USD/NGN quote is stale.");
  }
  return { rate, quotedAt, source: "open.er-api.com" };
}

export function makePaystackReference(): string {
  return `adspace-${randomUUID()}`;
}

export async function initializePaystackTransaction(input: {
  email: string;
  amountMinor: number;
  currency: PaystackCurrency;
  reference: string;
  callbackUrl: string;
  method: PaystackMethod;
  orderId: string;
  attemptId: string;
}): Promise<{ authorizationUrl: string; reference: string }> {
  const secret = getPaystackSecret();
  const response = await fetch("https://api.paystack.co/transaction/initialize", {
    method: "POST",
    headers: {
      authorization: `Bearer ${secret}`,
      "content-type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify({
      email: input.email,
      amount: String(input.amountMinor),
      currency: input.currency,
      reference: input.reference,
      callback_url: input.callbackUrl,
      channels: [input.method],
      metadata: { order_id: input.orderId, payment_attempt_id: input.attemptId, method: input.method },
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(12_000),
  });
  const payload = await response.json().catch(() => null) as {
    status?: boolean;
    message?: string;
    data?: { authorization_url?: string; reference?: string };
  } | null;
  if (!response.ok || payload?.status !== true || !payload.data?.authorization_url || payload.data.reference !== input.reference) {
    throw new Error(payload?.message || "Paystack could not initialize this payment.");
  }
  return { authorizationUrl: payload.data.authorization_url, reference: payload.data.reference };
}

export async function createPaystackTransferCharge(input: { email: string; amountMinor: number; reference: string; orderId: string; attemptId: string }): Promise<{ reference: string; status: string; transfer: PaystackTransferInstructions }> {
  const secret = getPaystackSecret();
  const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
  const response = await fetch("https://api.paystack.co/charge", {
    method: "POST",
    headers: { authorization: `Bearer ${secret}`, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ email: input.email, amount: String(input.amountMinor), reference: input.reference, bank_transfer: { account_expires_at: expiresAt }, metadata: { order_id: input.orderId, payment_attempt_id: input.attemptId, method: "bank_transfer" } }),
    cache: "no-store", signal: AbortSignal.timeout(12_000),
  });
  const payload = await response.json().catch(() => null) as { status?: boolean; message?: string; data?: { reference?: string; status?: string; account_name?: string; account_number?: string; bank?: { name?: string }; account_expires_at?: string } } | null;
  const data = payload?.data;
  if (!response.ok || payload?.status !== true || data?.reference !== input.reference || data.status !== "pending_bank_transfer" || !data.account_name || !data.account_number || !data.bank?.name || !data.account_expires_at) throw new Error(payload?.message || "Paystack could not create a temporary transfer account.");
  return { reference: data.reference, status: data.status, transfer: { accountName: data.account_name, accountNumber: data.account_number, bankName: data.bank.name, expiresAt: data.account_expires_at } };
}
export async function verifyPaystackTransaction(reference: string): Promise<{
  status: string;
  reference: string;
  amount: number;
  currency: string;
}> {
  const secret = getPaystackSecret();
  const response = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
    method: "GET",
    headers: { authorization: `Bearer ${secret}`, accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(12_000),
  });
  const payload = await response.json().catch(() => null) as {
    status?: boolean;
    message?: string;
    data?: { status?: string; reference?: string; amount?: number; currency?: string };
  } | null;
  if (!response.ok || payload?.status !== true || !payload.data?.reference || typeof payload.data.amount !== "number" || !payload.data.currency || !payload.data.status) {
    throw new Error(payload?.message || "Paystack transaction verification failed.");
  }
  return {
    status: payload.data.status,
    reference: payload.data.reference,
    amount: payload.data.amount,
    currency: payload.data.currency,
  };
}

export function verifyPaystackWebhookSignature(rawBody: string, signatureHeader: string, secret: string): boolean {
  const candidate = signatureHeader.trim().replace(/^(sha512|v1)=/i, "");
  if (!/^[0-9a-f]{128}$/i.test(candidate)) return false;
  const expected = createHmac("sha512", secret).update(rawBody).digest();
  const provided = Buffer.from(candidate, "hex");
  return provided.length === expected.length && timingSafeEqual(expected, provided);
}
