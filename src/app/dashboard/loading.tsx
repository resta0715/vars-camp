import { Skeleton } from "@/components/ui/skeleton";

export default function DashboardLoading() {
  return (
    <div className="flex flex-1 flex-col">
      <main className="flex-1 bg-gray-50">
        <div className="gradient-brand px-4 py-8">
          <div className="mx-auto max-w-7xl">
            <Skeleton className="mb-2 h-8 w-48 bg-white/20" />
            <Skeleton className="h-5 w-72 bg-white/20" />
          </div>
        </div>
        <div className="mx-auto max-w-7xl px-4 py-8">
          <div className="grid gap-4 sm:grid-cols-3 mb-8">
            {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
          </div>
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2 space-y-4">
              {[...Array(2)].map((_, i) => <Skeleton key={i} className="h-32 rounded-xl" />)}
            </div>
            <div className="space-y-4">
              <Skeleton className="h-40 rounded-xl" />
              <Skeleton className="h-32 rounded-xl" />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
