"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { orders } from "@/lib/db/schema";
import { getOrderAccess } from "@/lib/api/orders-access";
import { eq } from "drizzle-orm";
import { calculatePricing } from "@/lib/pricing";

export async function duplicateCampaignAction(orderId: string): Promise<
  { ok: true; id: string } | { ok: false; error: string }
> {
  const user = await requireUser();
  const access = await getOrderAccess(user, orderId);
  if (access.status !== "ok") {
    return { ok: false, error: "Order not found or not accessible." };
  }
  const source = access.order;
  if (source.adSpendCents < 5000) {
    return { ok: false, error: "Ad spend is below the $50.00 minimum." };
  }
  const pricing = calculatePricing(source.adSpendCents);
  const db = getDb();
  const [created] = await db
    .insert(orders)
    .values({
      userId: user.id,
      platformKey: source.platformKey,
      assignedStaffId: null,
      destinationUrl: source.destinationUrl,
      targetingJson: source.targetingJson,
      creativeUrl: source.creativeUrl,
      adSpendCents: source.adSpendCents,
      commissionCents: pricing.platformFeeCents,
      gatewayFeeCents: pricing.gatewayFeeCents,
      fxBufferCents: pricing.fxFeeCents,
      totalChargedCents: pricing.totalChargedCents,
      currency: source.currency,
      termsAcceptedAt: new Date(),
      status: "draft",
      finalSpentCents: null,
      refundedCents: 0,
    })
    .returning({ id: orders.id });
  if (!created) return { ok: false, error: "Duplication failed." };
  revalidatePath("/dashboard");
  revalidatePath("/orders");
  return { ok: true, id: created.id };
}

export async function requestCancellationAction(orderId: string): Promise<
  { ok: true } | { ok: false; error: string }
> {
  const user = await requireUser();
  const access = await getOrderAccess(user, orderId);
  if (access.status !== "ok") {
    return { ok: false, error: "Order not found or not accessible." };
  }
  const order = access.order;
  if (order.status !== "live") {
    return { ok: false, error: "Only live campaigns can be cancelled." };
  }
  const db = getDb();
  await db
    .update(orders)
    .set({ status: "paused_pending_settlement" })
    .where(eq(orders.id, orderId));
  revalidatePath(`/campaigns/${orderId}`);
  revalidatePath("/dashboard");
  return { ok: true };
}