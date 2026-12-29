import type { OrderStatus } from "@/lib/db/schema";
import { ORDER_STATUS_LABELS } from "@/lib/labels";

const styles: Record<OrderStatus, string> = {
  draft: "bg-slate-50 text-slate-700 ring-slate-200",
  pending_payment: "bg-amber-50 text-amber-800 ring-amber-200",
  paid: "bg-sky-50 text-sky-800 ring-sky-200",
  in_review: "bg-violet-50 text-violet-800 ring-violet-200",
  live: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  rejected: "bg-red-50 text-red-700 ring-red-200",
  paused_pending_settlement: "bg-amber-50 text-amber-800 ring-amber-200",
  refunded: "bg-navy-50 text-navy-700 ring-navy-200",
  partially_refunded: "bg-indigo-50 text-indigo-800 ring-indigo-200",
  settled: "bg-slate-50 text-slate-700 ring-slate-200",
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span
      className={`inline-flex w-fit items-center rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${styles[status]}`}
    >
      {ORDER_STATUS_LABELS[status]}
    </span>
  );
}
