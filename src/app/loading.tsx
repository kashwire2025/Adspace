export default function Loading() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-white px-4">
      <div className="w-full max-w-md space-y-3">
        <div className="h-10 w-32 animate-pulse rounded-lg bg-navy-100/80" />
        <div className="h-4 w-full animate-pulse rounded bg-navy-100/80" />
        <div className="h-4 w-5/6 animate-pulse rounded bg-navy-100/80" />
      </div>
    </div>
  );
}
