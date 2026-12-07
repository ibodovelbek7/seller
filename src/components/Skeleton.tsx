import React from 'react';

interface SkeletonProps {
  className?: string;
}

export const Skeleton: React.FC<SkeletonProps> = ({ className = '' }) => (
  <div
    aria-hidden="true"
    className={`skeleton-shimmer rounded-xl ${className}`}
  />
);

export const KpiRowSkeleton: React.FC<{ count?: number }> = ({ count = 4 }) => (
  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/60 dark:border-slate-800 space-y-3"
      >
        <div className="flex items-center justify-between">
          <Skeleton className="w-8 h-8 rounded-lg" />
          <Skeleton className="w-14 h-5 rounded-full" />
        </div>
        <div className="space-y-1.5">
          <Skeleton className="h-3 w-20 rounded-md" />
          <Skeleton className="h-6 w-28 rounded-lg" />
        </div>
      </div>
    ))}
  </div>
);

export const ListRowSkeleton: React.FC<{ rows?: number }> = ({ rows = 4 }) => (
  <div className="space-y-3">
    {Array.from({ length: rows }).map((_, idx) => (
      <div
        key={idx}
        className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/60 dark:border-slate-800 flex items-center justify-between gap-3"
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <Skeleton className="w-11 h-11 rounded-full shrink-0" />
          <div className="space-y-2 flex-1 max-w-xs">
            <Skeleton className="h-4 w-3/4 rounded-md" />
            <Skeleton className="h-3 w-1/2 rounded-md" />
          </div>
        </div>
        <Skeleton className="w-20 h-7 rounded-full shrink-0" />
      </div>
    ))}
  </div>
);

export const CardGridSkeleton: React.FC<{ count?: number }> = ({ count = 4 }) => (
  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/60 dark:border-slate-800 space-y-3"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-1">
            <Skeleton className="w-11 h-11 rounded-full shrink-0" />
            <div className="space-y-1.5 flex-1">
              <Skeleton className="h-4 w-36 rounded-md" />
              <Skeleton className="h-3 w-24 rounded-md" />
            </div>
          </div>
          <Skeleton className="w-20 h-6 rounded-full" />
        </div>
        <Skeleton className="h-14 w-full rounded-xl" />
        <div className="flex items-center justify-between pt-1">
          <Skeleton className="h-3 w-28 rounded-md" />
          <Skeleton className="h-8 w-24 rounded-lg" />
        </div>
      </div>
    ))}
  </div>
);

export const ScreenSkeleton: React.FC<{ variant?: 'dashboard' | 'list' | 'form' }> = ({
  variant = 'list',
}) => {
  if (variant === 'dashboard') {
    return (
      <div className="space-y-5 animate-in fade-in duration-150">
        <Skeleton className="h-36 w-full rounded-2xl" />
        <KpiRowSkeleton count={4} />
        <ListRowSkeleton rows={3} />
      </div>
    );
  }

  if (variant === 'form') {
    return (
      <div className="space-y-4 max-w-3xl mx-auto animate-in fade-in duration-150">
        <Skeleton className="h-28 w-full rounded-2xl" />
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/60 dark:border-slate-800 space-y-4">
          <Skeleton className="h-5 w-40 rounded-md" />
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 animate-in fade-in duration-150">
      <div className="flex items-center gap-2 overflow-hidden">
        <Skeleton className="h-9 w-24 rounded-full shrink-0" />
        <Skeleton className="h-9 w-28 rounded-full shrink-0" />
        <Skeleton className="h-9 w-24 rounded-full shrink-0" />
      </div>
      <KpiRowSkeleton count={2} />
      <ListRowSkeleton rows={4} />
    </div>
  );
};
