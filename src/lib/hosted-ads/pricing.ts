export const HOSTED_AD_CATEGORY_LIMIT = 5 as const;

export const HOSTED_AD_PACKAGES = {
  14: { durationDays: 14, basePriceCents: 5_000 },
  30: { durationDays: 30, basePriceCents: 10_000 },
} as const;

export const HOSTED_AD_CATEGORIES = [
  { id: "technology", label: "Technology" },
  { id: "fashion", label: "Fashion" },
  { id: "education", label: "Education" },
  { id: "business", label: "Business" },
  { id: "entertainment", label: "Entertainment" },
  { id: "travel", label: "Travel" },
  { id: "food", label: "Food" },
  { id: "real-estate", label: "Real Estate" },
  { id: "jobs", label: "Jobs" },
  { id: "finance", label: "Finance" },
  { id: "insurance", label: "Insurance" },
  { id: "professional-services", label: "Professional Services" },
] as const;

export type HostedAdCategoryId = (typeof HOSTED_AD_CATEGORIES)[number]["id"];
export type HostedAdDurationDays = keyof typeof HOSTED_AD_PACKAGES;

export type HostedAdPriceQuote = {
  durationDays: HostedAdDurationDays;
  categoryCount: number;
  basePriceCents: number;
  additionalCategoryFeeCents: number;
  totalPriceCents: number;
};

/**
 * The first category is included in the base package. Every additional
 * category adds 30% of the original package price (not a compounded 30%).
 * Prices are integer USD cents; gateway fees are calculated separately.
 */
export function calculateHostedAdPrice(
  durationDays: HostedAdDurationDays,
  categoryCount: number,
): HostedAdPriceQuote {
  if (durationDays !== 14 && durationDays !== 30) {
    throw new RangeError("Hosted ad duration must be 14 or 30 days");
  }
  if (!Number.isInteger(categoryCount) || categoryCount < 1 || categoryCount > HOSTED_AD_CATEGORY_LIMIT) {
    throw new RangeError(`Select between 1 and ${HOSTED_AD_CATEGORY_LIMIT} categories`);
  }

  const basePriceCents = HOSTED_AD_PACKAGES[durationDays].basePriceCents;
  const additionalCategoryFeeCents = Math.round(
    (basePriceCents * 3 * (categoryCount - 1)) / 10,
  );
  const totalPriceCents = basePriceCents + additionalCategoryFeeCents;

  return {
    durationDays,
    categoryCount,
    basePriceCents,
    additionalCategoryFeeCents,
    totalPriceCents,
  };
}
