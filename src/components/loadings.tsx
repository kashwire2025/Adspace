import { Skeleton } from "./skeleton";

export function AppLoading() {
  return (
    <div className="min-h-dvh bg-mist-50">
      <div className="lg:grid lg:min-h-dvh lg:grid-cols-[17rem_1fr]">
        <aside className="hidden bg-navy-950 p-5 lg:block">
          <Skeleton className="h-9 w-32 bg-white/20" />
          <div className="mt-8 space-y-2">
            <Skeleton className="h-9 w-full bg-white/10" />
            <Skeleton className="h-9 w-full bg-white/10" />
          </div>
        </aside>
        <main className="px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
          <Skeleton className="h-9 w-56" />
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
          </div>
          <Skeleton className="mt-6 h-64 w-full" />
        </main>
      </div>
    </div>
  );
}
