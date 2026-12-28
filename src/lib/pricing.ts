export const MIN_AD_SPEND_CENTS = 5_000; // $50.00
export const MAX_AD_SPEND_CENTS = 1_000_000_000;

export type PlatformFeeType = "processing_fee" | "professional_fee";

export const PLATFORM_FEE_TIERS = [
  {
    minCents: MIN_AD_SPEND_CENTS,
    maxCentsInclusive: 299_999,
    basisPoints: 2_000,
    feeType: "processing_fee",
  },
  {
    minCents: 300_000,
    maxCentsInclusive: 999_999,
    basisPoints: 1_500,
    feeType: "professional_fee",
  },
  {
    minCents: 1_000_000,
    maxCentsInclusive: MAX_AD_SPEND_CENTS,
    basisPoints: 1_000,
    feeType: "processing_fee",
  },
] as const;

export const PRICING_RATES = {
  gatewayFeeBps: 250,
  gatewayFixedFeeCents: 100,
  fxFeeBps: 100,
} as const;

export type PricingBreakdown = {
  /** Kept for API/DB compatibility: the tiered platform fee. */
  commissionCents: number;
  platformFeeCents: number;
  feeCents: number;
  processingFeeCents: number;
  professionalFeeCents: number;
  feeType: PlatformFeeType;
  gatewayFeeCents: number;
  fxFeeCents: number;
  /** Kept for API/DB compatibility with the historical FX buffer column. */
  fxBufferCents: number;
  totalChargedCents: number;
};

type PlatformFeeTier = (typeof PLATFORM_FEE_TIERS)[number];

function assertSafeCents(value: number, label: string): asserts value is number {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${label} must be a non-negative safe integer`);
  }
}

function ceilDiv(numerator: number, denominator: number): number {
  if (!Number.isSafeInteger(denominator) || denominator <= 0) {
    throw new RangeError("denominator must be a positive safe integer");
  }
  if (!Number.isSafeInteger(numerator) || numerator < 0) {
    throw new RangeError("numerator must be a non-negative safe integer");
  }

  return Math.floor((numerator + denominator - 1) / denominator);
}

/** Rounds basis points up to the next cent using integer math. */
export function ceilBasisPoints(amountCents: number, basisPoints: number): number {
  assertSafeCents(amountCents, "amountCents");
  if (!Number.isSafeInteger(basisPoints) || basisPoints < 0 || basisPoints > 10_000) {
    throw new RangeError("basisPoints must be a safe integer between 0 and 10,000");
  }

  return Math.floor((amountCents * basisPoints + 9_999) / 10_000);
}

export function getPlatformFeeTier(adSpendCents: number): PlatformFeeTier {
  if (!Number.isSafeInteger(adSpendCents)) {
    throw new RangeError("adSpendCents must be a safe integer");
  }

  const tier = PLATFORM_FEE_TIERS.find(
    (candidate) =>
      adSpendCents >= candidate.minCents &&
      adSpendCents <= candidate.maxCentsInclusive,
  );

  if (!tier) {
    throw new RangeError("adSpendCents is outside the supported pricing tiers");
  }

  return tier;
}

/**
 * Computes all payable amounts server-side in integer minor units. The caller
 * must never pass client-supplied fee/total values.
 *
 * The platform fee is tiered and ceiling-rounded, the FX fee is mandatory and
 * ceiling-rounded, and the gateway fee is grossed up on the final total (which
 * includes the platform and FX fees) so the gateway's percentage is fully
 * covered. The total is always the sum of its components.
 */
export function calculatePricing(adSpendCents: number): PricingBreakdown {
  if (!Number.isSafeInteger(adSpendCents)) {
    throw new RangeError("adSpendCents must be a safe integer");
  }

  if (adSpendCents < MIN_AD_SPEND_CENTS) {
    throw new RangeError(
      `adSpendCents must be at least ${MIN_AD_SPEND_CENTS} cents ($50.00)`,
    );
  }

  if (adSpendCents > MAX_AD_SPEND_CENTS) {
    throw new RangeError("adSpendCents exceeds the maximum allowed value");
  }

  const tier = getPlatformFeeTier(adSpendCents);
  const platformFeeCents = ceilBasisPoints(adSpendCents, tier.basisPoints);
  const fxFeeCents = ceilBasisPoints(adSpendCents, PRICING_RATES.fxFeeBps);
  const gatewayBaseCents = adSpendCents + platformFeeCents + fxFeeCents;

  // Solve gatewayFee = ceil(total * bps / 10000) + fixed, where
  // total = gatewayBase + gatewayFee. With fixed = f and bps = b, the
  // percentage component is ceil((base + f) * b / (10000 - b)).
  const grossUpBaseCents =
    gatewayBaseCents + PRICING_RATES.gatewayFixedFeeCents;
  const gatewayBps: number = PRICING_RATES.gatewayFeeBps;
  const gatewayPercentageCents =
    gatewayBps === 0
      ? 0
      : ceilDiv(
          grossUpBaseCents * gatewayBps,
          10_000 - gatewayBps,
        );
  const gatewayFeeCents =
    gatewayPercentageCents + PRICING_RATES.gatewayFixedFeeCents;
  const totalChargedCents = gatewayBaseCents + gatewayFeeCents;

  if (
    !Number.isSafeInteger(totalChargedCents) ||
    totalChargedCents !==
      adSpendCents + platformFeeCents + fxFeeCents + gatewayFeeCents
  ) {
    throw new RangeError("Computed order total is not a safe integer");
  }

  return {
    commissionCents: platformFeeCents,
    platformFeeCents,
    feeCents: platformFeeCents,
    processingFeeCents:
      tier.feeType === "processing_fee" ? platformFeeCents : 0,
    professionalFeeCents:
      tier.feeType === "professional_fee" ? platformFeeCents : 0,
    feeType: tier.feeType,
    gatewayFeeCents,
    fxFeeCents,
    fxBufferCents: fxFeeCents,
    totalChargedCents,
  };
}
