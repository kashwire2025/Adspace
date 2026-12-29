"use client";

import { useRef, useState } from "react";

type PaymentQuote = {
  authorization_url?: string;
  transfer?: { accountName: string; accountNumber: string; bankName: string; expiresAt: string };
  reference: string;
  amount: number;
  currency: "USD" | "NGN";
  method: string;
  gateway_fee: number;
  service_fee: number;
  platform_fee: number;
  fx_fee: number;
  fx_rate?: number;
  fx_rate_source?: string;
  fx_quoted_at?: string | null;
};

function money(minor: number, currency: string): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(minor / 100);
}

export function PaymentCheckout({ orderId, adSpendCents }: { orderId: string; adSpendCents: number }) {
  const [method, setMethod] = useState<"card" | "bank_transfer" | "ussd">("card");
  const [currency, setCurrency] = useState<"USD" | "NGN">("USD");
  const [quote, setQuote] = useState<PaymentQuote | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const idempotencyKey = useRef<string | null>(null);

  async function preparePayment() {
    if (busy) return;
    setBusy(true);
    setError(null);
    idempotencyKey.current ??= window.crypto.randomUUID();
    try {
      const response = await fetch(`/api/orders/${orderId}/pay`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          method,
          currency,
          idempotency_key: idempotencyKey.current,
        }),
      });
      const payload = await response.json().catch(() => ({})) as Partial<PaymentQuote> & { error?: string };
      const paymentDetailsPresent = payload.method === "bank_transfer" ? Boolean(payload.transfer?.accountNumber) : Boolean(payload.authorization_url);
      if (!response.ok || !paymentDetailsPresent || !payload.reference) {
        idempotencyKey.current = null;
        throw new Error(payload.error || "Unable to prepare this payment.");
      }
      setQuote(payload as PaymentQuote);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to prepare this payment.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-navy-100 bg-white p-5 space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-navy-950">Pay Adspace fees</h2>
        <p className="mt-1 text-sm text-navy-700/70">
          Your advertising budget is paid separately to the advertising platform. This checkout collects Adspace fees and the applicable Paystack charge.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block space-y-1.5">
          <span className="text-sm font-medium text-navy-950">Payment method</span>
          <select value={method} onChange={(event) => {
            const next = event.target.value as typeof method;
            setMethod(next);
            if (next !== "card") setCurrency("NGN");
            setQuote(null);
            idempotencyKey.current = null;
          }} className="w-full rounded-xl border border-navy-200 bg-white px-3 py-2.5 text-sm">
            <option value="card">Card / Google Pay</option>
            <option value="bank_transfer">Bank transfer (virtual account, NGN)</option>
            <option value="ussd">USSD (NGN)</option>
          </select>
        </label>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium text-navy-950">Checkout currency</span>
          <select value={currency} disabled={method !== "card"} onChange={(event) => {
            setCurrency(event.target.value as typeof currency);
            setQuote(null);
            idempotencyKey.current = null;
          }} className="w-full rounded-xl border border-navy-200 bg-white px-3 py-2.5 text-sm disabled:bg-mist-50">
            <option value="USD">USD</option>
            <option value="NGN">NGN</option>
          </select>
        </label>
      </div>
      <p className="text-xs text-navy-700/60">
        Google Pay appears within Paystack Checkout when enabled for the merchant and supported by the customer’s device and card. Bank transfer uses a temporary Paystack transfer account. Bank transfer and USSD depend on merchant eligibility.
      </p>
      {error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
      {quote ? (
        <div className="rounded-xl bg-mist-50 p-4 space-y-2 text-sm">
          <div className="flex justify-between gap-3"><span>Payment method</span><span>{quote.method.replace("_", " ")}</span></div>
          {quote.currency === "NGN" && quote.fx_rate ? (
            <div className="rounded-lg border border-navy-100 bg-white px-3 py-2 text-xs text-navy-700/70">
              Exchange rate: 1 USD = {new Intl.NumberFormat("en-US", { maximumFractionDigits: 4 }).format(quote.fx_rate)} NGN
              {quote.fx_rate_source ? <span className="block">Source: {quote.fx_rate_source}{quote.fx_quoted_at ? " · " + new Date(quote.fx_quoted_at).toLocaleString() : ""}</span> : null}
            </div>
          ) : null}
          <div className="flex justify-between gap-3"><span>Advertising budget (paid separately)</span><span>{money(adSpendCents, "USD")}</span></div>
          <div className="flex justify-between gap-3"><span>Adspace service fee</span><span>{money(quote.platform_fee, quote.currency)}</span></div>
          <div className="flex justify-between gap-3"><span>Adspace FX fee</span><span>{money(quote.fx_fee, quote.currency)}</span></div>
          <div className="flex justify-between gap-3"><span>Paystack transaction fee</span><span>{money(quote.gateway_fee, quote.currency)}</span></div>
          <div className="flex justify-between gap-3 border-t border-navy-200 pt-2 font-semibold text-navy-950"><span>Total payable to Adspace</span><span>{money(quote.amount, quote.currency)}</span></div>
          {quote.transfer ? (
            <div className="mt-3 rounded-xl border border-navy-200 bg-white p-4 space-y-3">
              <p className="font-semibold text-navy-950">Transfer to this temporary account</p>
              <p className="text-xs text-navy-700/70">This account is reserved for this campaign order only. Transfer the exact amount shown above before the account expires.</p>
              <div className="flex justify-between gap-3 text-sm"><span>Bank</span><strong>{quote.transfer.bankName}</strong></div>
              <div className="flex justify-between gap-3 text-sm"><span>Account name</span><strong className="text-right">{quote.transfer.accountName}</strong></div>
              <div className="flex items-center justify-between gap-3 text-sm"><span>Account number</span><strong className="font-mono text-base">{quote.transfer.accountNumber}</strong></div>
              <button type="button" onClick={() => navigator.clipboard.writeText(quote.transfer!.accountNumber)} className="w-full rounded-lg border border-navy-200 px-3 py-2 text-sm font-medium text-navy-950">Copy account number</button>
              <p className="text-xs text-navy-700/70">Expires: {new Date(quote.transfer.expiresAt).toLocaleString()}</p>
              <p className="text-xs text-navy-700/70">Your order will be marked paid only after Paystack confirms this transfer. Do not reuse this account for another order.</p>
            </div>
          ) : (
            <button type="button" onClick={() => window.location.assign(quote.authorization_url!)} className="mt-2 w-full rounded-xl bg-navy-950 px-4 py-3 text-sm font-semibold text-white hover:bg-navy-900">
              Continue to secure Paystack checkout
            </button>
          )}
          <p className="text-xs text-navy-700/60">Payment reference: {quote.reference}</p>
        </div>
      ) : (
        <button type="button" onClick={preparePayment} disabled={busy} className="rounded-xl bg-navy-950 px-4 py-3 text-sm font-semibold text-white hover:bg-navy-900 disabled:opacity-60">
          {busy ? "Calculating fees…" : "Calculate payment"}
        </button>
      )}
    </section>
  );
}
