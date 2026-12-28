import { Skeleton } from "@/components/ui/skeleton";

export default function SeminarsLoading() {
  return (
    <div className="flex flex-1 flex-col">
      <main className="flex-1 p-8">
        <div className="mx-auto max-w-7xl">
          <Skeleton className="mb-6 h-8 w-32" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="rounded-xl border bg-white p-4">
                <Skeleton className="mb-3 h-4 w-16 rounded-full" />
                <Skeleton className="mb-2 h-5 w-3/4" />
                <Skeleton className="mb-4 h-4 w-1/2" />
                <Skeleton className="h-8 w-full rounded-md" />
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
