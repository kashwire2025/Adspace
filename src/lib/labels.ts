import type { OrderStatus } from "./db/schema";

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  draft: "Draft",
  pending_payment: "Pending payment",
  paid: "Paid",
  in_review: "In review",
  live: "Live",
  rejected: "Rejected",
  paused_pending_settlement: "Paused / settlement pending",
  refunded: "Refunded",
  partially_refunded: "Partially refunded",
  settled: "Settled",
};

export function orderStatusLabel(status: OrderStatus): string {
  return ORDER_STATUS_LABELS[status];
}
