import type React from 'react';
import { cn } from '../../lib/utils.ts';

function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'animate-pulse rounded-xl bg-gradient-to-r from-[#ECE6D8] via-[#F5F1E8] to-[#ECE6D8]',
        className
      )}
      {...props}
    />
  );
}

function ScholarshipCardSkeleton() {
  return (
    <div className="rounded-2xl border border-[#E3DCCD] bg-white p-6 space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-2 flex-1">
          <Skeleton className="h-3.5 w-48" />
          <Skeleton className="h-6 w-3/4" />
          <Skeleton className="h-3.5 w-1/2" />
        </div>
        <Skeleton className="h-5 w-24 shrink-0" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 py-4 border-y border-[#ECE6D8]">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-4 w-28" />
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Skeleton className="h-8.5 w-24" />
        <Skeleton className="h-8.5 w-24" />
        <Skeleton className="h-8.5 w-20" />
        <Skeleton className="h-8.5 w-28 sm:ml-auto" />
      </div>
    </div>
  );
}

export { Skeleton, ScholarshipCardSkeleton };
