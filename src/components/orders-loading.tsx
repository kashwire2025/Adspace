import { Skeleton } from "./skeleton";

export function OrdersLoading() {
  return (
    <div className="mx-auto w-full max-w-6xl">
      <Skeleton className="h-9 w-64" />
      <Skeleton className="mt-2 h-4 w-80" />
      <div className="mt-8 overflow-hidden rounded-2xl border border-navy-100 bg-white">
        <div className="grid gap-3 border-b border-navy-100 px-4 py-3 sm:grid-cols-4">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-3 w-24" />
        </div>
        {[0, 1, 2, 3].map((row) => (
          <div
            key={row}
            className="grid gap-3 border-b border-navy-100/70 px-4 py-4 last:border-0 sm:grid-cols-4"
          >
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-24" />
          </div>
        ))}
      </div>
    </div>
  );
}
