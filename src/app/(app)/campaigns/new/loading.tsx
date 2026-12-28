export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-3xl space-y-4">
      <div className="h-8 w-48 animate-pulse rounded-md bg-navy-100/80" />
      <div className="h-4 w-72 animate-pulse rounded-md bg-navy-100/80" />
      <div className="space-y-3 rounded-2xl border border-navy-100 bg-white p-5">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-10 animate-pulse rounded-md bg-navy-100/80" />
        ))}
      </div>
    </div>
  );
}