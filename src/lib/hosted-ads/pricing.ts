export const HOSTED_AD_CATEGORY_LIMIT = 5 as const;

export const HOSTED_AD_DAILY_RATES_CENTS = { standard: 500, premium: 1_500 } as const;
export type HostedAdTier = keyof typeof HOSTED_AD_DAILY_RATES_CENTS;
export const HOSTED_AD_MIN_DURATION_DAYS = 1 as const;
export const HOSTED_AD_MAX_DURATION_DAYS = 365 as const;
export type HostedAdDurationDays = number;

export const HOSTED_AD_CATEGORIES = [
  { id: "technology", label: "Technology", color: "border-sky-200 bg-sky-50 text-sky-800" },
  { id: "fashion", label: "Fashion", color: "border-pink-200 bg-pink-50 text-pink-800" },
  { id: "education", label: "Education", color: "border-violet-200 bg-violet-50 text-violet-800" },
  { id: "business", label: "Business", color: "border-indigo-200 bg-indigo-50 text-indigo-800" },
  { id: "entertainment", label: "Entertainment", color: "border-fuchsia-200 bg-fuchsia-50 text-fuchsia-800" },
  { id: "travel", label: "Travel", color: "border-cyan-200 bg-cyan-50 text-cyan-800" },
  { id: "food", label: "Food", color: "border-orange-200 bg-orange-50 text-orange-800" },
  { id: "real-estate", label: "Real Estate", color: "border-teal-200 bg-teal-50 text-teal-800" },
  { id: "jobs", label: "Jobs", color: "border-emerald-200 bg-emerald-50 text-emerald-800" },
  { id: "finance", label: "Finance", color: "border-amber-200 bg-amber-50 text-amber-900" },
  { id: "insurance", label: "Insurance", color: "border-blue-200 bg-blue-50 text-blue-800" },
  { id: "professional-services", label: "Professional Services", color: "border-slate-200 bg-slate-50 text-slate-800" },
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
