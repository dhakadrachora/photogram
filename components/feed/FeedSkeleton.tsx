'use client';

export function FeedSkeleton() {
  return (
    <div className="space-y-5" aria-label="Loading posts" aria-busy="true">
      {[0, 1].map((item) => (
        <div
          key={item}
          className="overflow-hidden rounded-2xl border border-white/10 bg-neutral-950 animate-pulse"
        >
          <div className="flex items-center gap-3 px-4 py-3">
            <div className="size-9 rounded-full bg-neutral-800" />
            <div className="space-y-1.5">
              <div className="h-3 w-28 rounded bg-neutral-800" />
              <div className="h-2.5 w-20 rounded bg-neutral-900" />
            </div>
          </div>
          <div className="aspect-square w-full bg-neutral-900" />
          <div className="space-y-2 px-4 py-3">
            <div className="h-3 w-24 rounded bg-neutral-800" />
            <div className="h-3 w-3/4 rounded bg-neutral-900" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default FeedSkeleton;
