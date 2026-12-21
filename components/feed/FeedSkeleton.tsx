'use client';

export function FeedSkeleton() {
  return (
    <div className="space-y-5" aria-label="Loading posts" aria-busy="true">
      {[0, 1].map((item) => (
        <div
          key={item}
          className="pg-skeleton-card overflow-hidden rounded-2xl border border-neutral-200 bg-white animate-pulse"
        >
          <div className="flex items-center gap-3 px-4 py-3">
            <div className="size-9 rounded-full pg-skeleton-block" />
            <div className="space-y-1.5">
              <div className="h-3 w-28 rounded pg-skeleton-block" />
              <div className="h-2.5 w-20 rounded pg-skeleton-block" />
            </div>
          </div>
          <div className="aspect-square w-full pg-skeleton-block" />
          <div className="space-y-2 px-4 py-3">
            <div className="h-3 w-24 rounded pg-skeleton-block" />
            <div className="h-3 w-3/4 rounded pg-skeleton-block" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default FeedSkeleton;
