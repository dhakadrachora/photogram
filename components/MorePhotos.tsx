'use client';

import { usePosts } from '@/context/PostsContext';

export function MorePhotos() {
  const { isLoadingPosts, hasMorePosts, loadMorePosts } = usePosts();
  if (!hasMorePosts && !isLoadingPosts) return null;
  return (
    <div className="py-6 text-center">
      <button type="button" disabled={isLoadingPosts} onClick={loadMorePosts}
        className="rounded-full border border-neutral-600 px-5 py-2 text-sm font-semibold text-teal-300 disabled:opacity-70">
        {isLoadingPosts ? 'Loading photos…' : 'Load older photos'}
      </button>
    </div>
  );
}
