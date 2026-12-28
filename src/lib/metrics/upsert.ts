import { eq, sql } from "drizzle-orm";

import { getDb } from "@/lib/db/client";
import { campaignMetricsDaily } from "@/lib/db/schema";

export type DailyMetricInput = {
  orderId: string;
  metricDate: string; // YYYY-MM-DD
  reach?: number;
  impressions?: number;
  clicksVisitors?: number;
  countryBreakdown?: Record<string, number>;
  regionBreakdown?: Record<string, number>;
};

export async function upsertDailyMetric(input: DailyMetricInput): Promise<void> {
  const db = getDb();
  await db
    .insert(campaignMetricsDaily)
    .values({
      orderId: input.orderId,
      metricDate: input.metricDate,
      reach: input.reach ?? 0,
      impressions: input.impressions ?? 0,
      clicksVisitors: input.clicksVisitors ?? 0,
      countryBreakdown: input.countryBreakdown ?? {},
      regionBreakdown: input.regionBreakdown ?? {},
      syncedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [campaignMetricsDaily.orderId, campaignMetricsDaily.metricDate],
      set: {
        reach: input.reach ?? 0,
        impressions: input.impressions ?? 0,
        clicksVisitors: input.clicksVisitors ?? 0,
        countryBreakdown: input.countryBreakdown ?? {},
        regionBreakdown: input.regionBreakdown ?? {},
        syncedAt: new Date(),
      },
    });
}
