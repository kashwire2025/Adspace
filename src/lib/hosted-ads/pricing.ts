export const HOSTED_AD_CATEGORY_LIMIT = 5 as const;

export const HOSTED_AD_DAILY_RATES_CENTS = { standard: 500, premium: 1_500 } as const;
export type HostedAdTier = keyof typeof HOSTED_AD_DAILY_RATES_CENTS;
export const HOSTED_AD_MIN_DURATION_DAYS = 1 as const;
export const HOSTED_AD_MAX_DURATION_DAYS = 365 as const;
export type HostedAdDurationDays = number;

export const HOSTED_AD_CATEGORIES = [
  { id: "technology", label: "Technology" }, { id: "fashion", label: "Fashion" },
  { id: "education", label: "Education" }, { id: "business", label: "Business" },
  { id: "entertainment", label: "Entertainment" }, { id: "travel", label: "Travel" },
  { id: "food", label: "Food" }, { id: "real-estate", label: "Real Estate" },
  { id: "jobs", label: "Jobs" }, { id: "finance", label: "Finance" },
  { id: "insurance", label: "Insurance" }, { id: "professional-services", label: "Professional Services" },
] as const;

export type HostedAdCategoryId = (typeof HOSTED_AD_CATEGORIES)[number]["id"];
export type HostedAdPriceQuote = {
  tier: HostedAdTier;
  durationDays: HostedAdDurationDays;
  categoryCount: number;
  dailyRateCents: number;
  basePriceCents: number;
  additionalCategoryFeeCents: number;
  totalPriceCents: number;
};

/** First category is charged at the full daily rate; each extra category at 50%. */
export function calculateHostedAdPrice(tier: HostedAdTier, durationDays: HostedAdDurationDays, categoryCount: number): HostedAdPriceQuote {
  if (!(tier in HOSTED_AD_DAILY_RATES_CENTS)) throw new RangeError("Select Standard or Premium.");
  if (!Number.isInteger(durationDays) || durationDays < 1 || durationDays > 365) throw new RangeError("Hosted ad duration must be a whole number from 1 to 365 days");
  if (!Number.isInteger(categoryCount) || categoryCount < 1 || categoryCount > HOSTED_AD_CATEGORY_LIMIT) throw new RangeError(`Select between 1 and ${HOSTED_AD_CATEGORY_LIMIT} categories`);
  const dailyRateCents = HOSTED_AD_DAILY_RATES_CENTS[tier];
  const basePriceCents = dailyRateCents * durationDays;
  const additionalCategoryFeeCents = Math.round(dailyRateCents * 0.5) * (categoryCount - 1) * durationDays;
  return { tier, durationDays, categoryCount, dailyRateCents, basePriceCents, additionalCategoryFeeCents, totalPriceCents: basePriceCents + additionalCategoryFeeCents };
}
