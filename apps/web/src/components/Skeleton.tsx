export function Skeleton({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-[4px] bg-white/[0.06] ${className}`}
    />
  );
}

export function LobbyRecentSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading recent drafts"
      className="divide-y divide-white/[0.06]"
    >
      {[0, 1, 2].map((row) => (
        <div
          key={row}
          className="flex flex-col gap-3 px-5 py-3.5 md:flex-row md:items-center md:justify-between"
        >
          <div className="flex items-center gap-3">
            <Skeleton className="h-5 w-16" />
            <Skeleton className="h-5 w-44" />
            <Skeleton className="h-4 w-12" />
          </div>
          <div className="flex items-center gap-2">
            <div className="flex gap-1">
              {[0, 1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-7 w-7 rounded-[2px]" />
              ))}
            </div>
            <Skeleton className="h-4 w-3" />
            <div className="flex gap-1">
              {[0, 1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-7 w-7 rounded-[2px]" />
              ))}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function RoomArenaSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading Draft Arena"
      className="space-y-4"
    >
      <div className="broadcast-panel overflow-hidden rounded-[6px]">
        <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-2.5">
          <div className="flex gap-2">
            <Skeleton className="h-5 w-20" />
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-5 w-20" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-7 w-9" />
            <Skeleton className="h-7 w-14" />
            <Skeleton className="h-7 w-28" />
          </div>
        </div>
        <div className="grid grid-cols-1 items-center gap-4 px-4 py-4 lg:grid-cols-12">
          <div className="flex gap-1.5 lg:col-span-4">
            {[0, 1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-11 w-11" />
            ))}
          </div>
          <div className="flex flex-col items-center gap-2 lg:col-span-4">
            <Skeleton className="h-9 w-40" />
            <Skeleton className="h-4 w-32" />
          </div>
          <div className="flex justify-end gap-1.5 lg:col-span-4">
            {[0, 1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-11 w-11" />
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="broadcast-panel space-y-2 rounded-[6px] p-4 xl:col-span-3">
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
        <div className="broadcast-panel space-y-3 rounded-[6px] p-4 xl:col-span-6">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-10 w-full" />
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
            {Array.from({ length: 12 }).map((_, i) => (
              <Skeleton key={i} className="h-20 w-full" />
            ))}
          </div>
        </div>
        <div className="broadcast-panel space-y-2 rounded-[6px] p-4 xl:col-span-3">
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading Captain Dashboard"
      className="space-y-5"
    >
      <div className="broadcast-panel overflow-hidden rounded-[6px] divide-y divide-white/[0.08]">
        <div className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <Skeleton className="h-12 w-12" />
            <div className="space-y-2">
              <Skeleton className="h-7 w-48" />
              <Skeleton className="h-4 w-36" />
            </div>
          </div>
          <Skeleton className="h-10 w-40" />
        </div>
        <div className="grid grid-cols-2 gap-4 p-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="space-y-2">
              <Skeleton className="h-3.5 w-20" />
              <Skeleton className="h-8 w-16" />
            </div>
          ))}
        </div>
      </div>
      <div className="broadcast-panel grid grid-cols-1 gap-4 rounded-[6px] p-5 md:grid-cols-2">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
      <div className="broadcast-panel space-y-3 rounded-[6px] p-5">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
      </div>
    </div>
  );
}

export function DraftSummarySkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading Draft Summary"
      className="space-y-5"
    >
      <div className="flex flex-col justify-between gap-4 border-b border-white/[0.08] pb-4 sm:flex-row sm:items-center">
        <Skeleton className="h-9 w-72" />
        <div className="flex gap-2">
          <Skeleton className="h-9 w-36" />
          <Skeleton className="h-9 w-36" />
          <Skeleton className="h-9 w-28" />
        </div>
      </div>
      <div className="broadcast-panel grid grid-cols-1 gap-4 rounded-[6px] p-5 md:grid-cols-2">
        <div className="space-y-2.5">
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
        <div className="space-y-2.5">
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      </div>
      <Skeleton className="h-64 w-full" />
    </div>
  );
}
