export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-4">
      <div className="h-8 w-48 animate-pulse rounded-md bg-navy-100/80" />
      <div className="h-4 w-72 animate-pulse rounded-md bg-navy-100/80" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-16 animate-pulse rounded-2xl bg-navy-100/80" />
        ))}
      </div>
    </div>
  );
}