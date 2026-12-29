"use client";

import { useMemo, useState } from "react";

import {
  calculatePricing,
  MAX_AD_SPEND_CENTS,
  MIN_AD_SPEND_CENTS,
  PLATFORM_FEE_TIERS,
} from "@/lib/pricing";

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

function dollars(cents: number): string {
  return money.format(cents / 100);
}

export function PricingCalculator() {
  const [amount, setAmount] = useState("500");
  const cents = Math.round(Number(amount) * 100);
  const valid =
    Number.isFinite(cents) &&
    Number.isSafeInteger(cents) &&
    cents >= MIN_AD_SPEND_CENTS &&
    cents <= MAX_AD_SPEND_CENTS;

  const quote = useMemo(
    () => (valid ? calculatePricing(cents) : null),
    [valid, cents],
  );

  return (
    <div className="rounded-2xl border border-navy-100 bg-white p-6 shadow-sm sm:p-8">
      <div className="max-w-xl">
        <label htmlFor="ad-spend" className="block text-sm font-semibold text-navy-950">
          Estimate Adspace fees
        </label>
        <p className="mt-1 text-sm text-navy-700/70">
          Enter your advertising budget in USD. The advertising budget is paid separately to the selected ad platform.
        </p>
        <div className="mt-4 flex max-w-sm items-center rounded-lg border border-navy-100 focus-within:border-navy-700 focus-within:ring-2 focus-within:ring-navy-700/20">
          <span className="pl-3 text-sm text-navy-700/60">$</span>
          <input
            id="ad-spend"
            type="number"
            min="50"
            max="10000000"
            step="0.01"
            inputMode="decimal"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            className="w-full rounded-lg bg-transparent px-2 py-3 text-sm text-navy-950 outline-none"
            aria-describedby="ad-spend-help"
          />
        </div>
        <p id="ad-spend-help" className="mt-2 text-xs text-navy-700/60">
          Minimum $50.00 · Maximum $10,000,000.00
        </p>
      </div>

      {quote ? (
        <div className="mt-7 border-t border-navy-100 pt-6">
          <div className="space-y-3 text-sm">
            <div className="flex justify-between gap-4 text-navy-700">
              <span>Advertising budget</span><span>{dollars(cents)}</span>
            </div>
            <div className="flex justify-between gap-4 text-navy-700">
              <span>{quote.feeType === "processing_fee" ? "Processing fee" : "Professional fee"}</span>
              <span>{dollars(quote.platformFeeCents)}</span>
            </div>
            <div className="flex justify-between gap-4 text-navy-700">
              <span>Adspace FX fee</span><span>US$1 only for NGN checkout</span>
            </div>
            <div className="flex justify-between gap-4 text-navy-700">
              <span>Paystack fee</span><span>Calculated at checkout</span>
            </div>
          </div>
          <div className="mt-5 space-y-3 border-t border-navy-100 pt-5">
            <div className="flex items-center justify-between gap-4">
              <span className="font-semibold text-navy-950">Total payable to Adspace</span>
              <span className="text-2xl font-semibold tracking-tight text-navy-950">{dollars(quote.totalChargedCents)}</span>
            </div>
            <p className="text-xs text-navy-700/70">
              Before any applicable US$1 FX fee and Paystack payment fee, which are confirmed at checkout.
            </p>
            <div className="rounded-xl bg-mist-50 p-4">
              <div className="flex items-center justify-between gap-4">
                <span className="font-semibold text-navy-950">Total campaign cost</span>
                <span className="text-xl font-semibold tracking-tight text-navy-950">{dollars(cents + quote.totalChargedCents)}</span>
              </div>
              <p className="mt-2 text-xs text-navy-700/70">
                Advertising budget plus Adspace fees. The advertising budget is paid separately to the selected advertising platform and is not collected by Adspace.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <p className="mt-5 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800" role="status">
          Enter an amount between $50.00 and $10,000,000.00.
        </p>
      )}
    </div>
  );
}

export function PricingTiers() {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {PLATFORM_FEE_TIERS.map((tier, index) => {
        const upper = tier.maxCentsInclusive === MAX_AD_SPEND_CENTS
          ? "$10,000,000.00"
          : dollars(tier.maxCentsInclusive);
        return (
          <div key={tier.minCents} className="rounded-2xl border border-navy-100 bg-mist-50/70 p-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-navy-700/60">Tier {index + 1}</p>
            <p className="mt-3 text-2xl font-semibold text-navy-950">{tier.basisPoints / 100}%</p>
            <p className="mt-1 text-sm font-medium text-navy-950">
              {tier.feeType === "processing_fee" ? "Processing fee" : "Professional fee"}
            </p>
            <p className="mt-3 text-sm text-navy-700/70">
              {dollars(tier.minCents)} – {upper} ad spend
            </p>
          </div>
        );
      })}
    </div>
  );
}
