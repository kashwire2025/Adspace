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
  /** Flat Adspace FX fee: US$1.00. Gateway fees are determined at checkout. */
  fxFeeCents: 100,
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
 * Computes Adspace fees only. Advertising spend is paid separately to the
 * external advertising platform and is never included in the Adspace checkout.
 * Paystack fees depend on the selected payment channel and are calculated
 * during payment initialization, not guessed at campaign creation.
 */
export function calculatePricing(adSpendCents: number): PricingBreakdown {
  if (!Number.isSafeInteger(adSpendCents)) throw new RangeError("adSpendCents must be a safe integer");
  if (adSpendCents < MIN_AD_SPEND_CENTS) throw new RangeError("Ad spend must be at least $50.00");
  if (adSpendCents > MAX_AD_SPEND_CENTS) throw new RangeError("adSpendCents exceeds the maximum allowed value");
  const tier = getPlatformFeeTier(adSpendCents);
  const platformFeeCents = ceilBasisPoints(adSpendCents, tier.basisPoints);
  // FX is charged only when the customer chooses a non-USD checkout currency.
  // The currency is selected later, so the USD campaign quote has no FX fee.
  const fxFeeCents = 0;
  const gatewayFeeCents = 0;
  const totalChargedCents = platformFeeCents + fxFeeCents;
  if (!Number.isSafeInteger(totalChargedCents) || totalChargedCents <= 0) throw new RangeError("Computed Adspace fee total is not a safe integer");
  return {
    commissionCents: platformFeeCents, platformFeeCents, feeCents: platformFeeCents,
    processingFeeCents: tier.feeType === "processing_fee" ? platformFeeCents : 0,
    professionalFeeCents: tier.feeType === "professional_fee" ? platformFeeCents : 0,
    feeType: tier.feeType, gatewayFeeCents, fxFeeCents, fxBufferCents: fxFeeCents, totalChargedCents,
  };
}
