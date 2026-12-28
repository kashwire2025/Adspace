export const PRICING_RATES = {
  commissionBps: 1_000,
  gatewayFeeBps: 250,
  gatewayFixedFeeCents: 100,
  fxBufferBps: 100,
} as const;

export const MAX_AD_SPEND_CENTS = 1_000_000_000;

export type PricingBreakdown = {
  commissionCents: number;
  gatewayFeeCents: number;
  fxBufferCents: number;
  totalChargedCents: number;
};

/** Rounds basis points to the nearest cent using integer math (half up). */
export function roundBasisPoints(amountCents: number, basisPoints: number): number {
  if (!Number.isSafeInteger(amountCents) || amountCents < 0) {
    throw new RangeError("amountCents must be a non-negative safe integer");
  }
  if (!Number.isSafeInteger(basisPoints) || basisPoints < 0) {
    throw new RangeError("basisPoints must be a non-negative safe integer");
  }

  return Math.floor((amountCents * basisPoints + 5_000) / 10_000);
}

/**
 * Computes all payable amounts server-side in integer minor units. The caller
 * must never pass client-supplied commission/fee/total values.
 */
export function calculatePricing(adSpendCents: number): PricingBreakdown {
  if (!Number.isSafeInteger(adSpendCents) || adSpendCents <= 0) {
    throw new RangeError("adSpendCents must be a positive safe integer");
  }

  if (adSpendCents > MAX_AD_SPEND_CENTS) {
    throw new RangeError("adSpendCents exceeds the maximum allowed value");
  }

  const commissionCents = roundBasisPoints(adSpendCents, PRICING_RATES.commissionBps);
  const gatewayFeeCents =
    roundBasisPoints(adSpendCents, PRICING_RATES.gatewayFeeBps) +
    PRICING_RATES.gatewayFixedFeeCents;
  const fxBufferCents = roundBasisPoints(adSpendCents, PRICING_RATES.fxBufferBps);
  const totalChargedCents =
    adSpendCents + commissionCents + gatewayFeeCents + fxBufferCents;

  if (!Number.isSafeInteger(totalChargedCents)) {
    throw new RangeError("Computed order total is not a safe integer");
  }

  return {
    commissionCents,
    gatewayFeeCents,
    fxBufferCents,
    totalChargedCents,
  };
}
