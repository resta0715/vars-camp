import { Skeleton } from "@/components/ui/skeleton";

export default function ScheduleLoading() {
  return (
    <div className="flex flex-1 flex-col">
      <main className="flex-1 bg-gray-50 p-8">
        <div className="mx-auto max-w-7xl">
          <Skeleton className="mb-6 h-8 w-40" />
          <div className="flex gap-2 mb-6">
            {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-8 w-24 rounded-full" />)}
          </div>
          <Skeleton className="h-96 w-full rounded-xl" />
        </div>
      </main>
    </div>
  );
}
