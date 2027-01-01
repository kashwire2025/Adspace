import type { OrderStatus } from "@/lib/db/schema";

export const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  draft: [],
  pending_payment: [],
  paid: ["in_review", "live", "rejected"],
  in_review: ["live", "rejected"],
  live: ["paused_pending_settlement"],
  rejected: [],
  paused_pending_settlement: ["partially_refunded", "refunded", "settled"],
  settled: [],
  refunded: [],
  partially_refunded: [],
};

export function allowedNextStatuses(status: OrderStatus): OrderStatus[] {
  return ALLOWED_TRANSITIONS[status] ?? [];
}

export function isAllowedTransition(from: OrderStatus, to: OrderStatus): boolean {
  return (ALLOWED_TRANSITIONS[from] ?? []).includes(to);
}

/** Every listed task is mandatory for staff; owners/admins bypass task checks. */
export function requiredTasksFor(from: OrderStatus, to: OrderStatus): string[] {
  if (from === "paused_pending_settlement") return ["settle_refunds"];
  if (to === "live") return ["review_orders", "launch_campaigns"];
  if (to === "rejected") return ["review_orders"];
  if (to === "in_review") return ["review_orders"];
  if (to === "paused_pending_settlement") return ["launch_campaigns", "review_orders"];
  return ["review_orders"];
}
