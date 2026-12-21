'use client';

import { InstallApp } from '@/components/AppUpdates';
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Bookmark, ImageIcon, Camera, ChevronDown, TrendingUp } from 'lucide-react';
import { recentPopularPosts } from '@/lib/popularPosts';
import { friendBattlesEnabled } from '@/lib/friendBattles';
import DailyPhotoChallenge from '@/components/feed/DailyPhotoChallenge';
import { usePosts } from '@/context/PostsContext';
import { PostCard } from '@/components/feed/PostCard';
import { FeedSkeleton } from '@/components/feed/FeedSkeleton';
import { SuggestionsSidebar } from '@/components/feed/SuggestionsSidebar';
import { FeatureErrorBoundary } from '@/components/common/FeatureErrorBoundary';

export default function HomePage() {
  const { posts, savedPosts, isLoadingPosts, hasMorePosts, loadMorePosts, isFollowing, postsError, refreshPosts } = usePosts();
  const [feed, setFeed] = useState<'latest' | 'following' | 'popular' | 'saved'>('latest');
  const popular = useMemo(() => recentPopularPosts(posts), [posts]);
  const isSaved = feed === 'saved';
  const visiblePosts = isSaved ? savedPosts : feed === 'following' ? posts.filter((post) => isFollowing(post.user)) : feed === 'popular' ? popular : posts;

  const [sharedId, setSharedId] = useState('');
  const [communityOpen, setCommunityOpen] = useState(false);
  const requestedLimit = useRef(-1);
  useEffect(() => {
    const openSharedPost = () => {
      const id = window.location.hash.slice(1);
      requestedLimit.current = -1;
      setSharedId(/^[a-f0-9-]{36}$/i.test(id) ? id : '');
      if (id) setFeed('latest');
    };
    openSharedPost();
    window.addEventListener('hashchange', openSharedPost);
    return () => window.removeEventListener('hashchange', openSharedPost);
  }, []);

  useEffect(() => {
    if (!sharedId || isLoadingPosts || postsError) return;
    const target = document.getElementById(sharedId);
    if (target) {
      target.scrollIntoView({ block: 'center' });
      setSharedId('');
    } else if (hasMorePosts && requestedLimit.current !== posts.length) {
      requestedLimit.current = posts.length;
      loadMorePosts();
    }
  }, [sharedId, posts, hasMorePosts, isLoadingPosts, loadMorePosts, postsError]);

  const EmptyIcon = isSaved ? Bookmark : ImageIcon;

  return (
    <div className="pg-studio-feed mx-auto grid w-full max-w-5xl justify-center gap-8 px-0 pb-6 pt-3 sm:px-5 md:py-8 grid-cols-[minmax(0,540px)] lg:grid-cols-[minmax(0,540px)_280px]">
      <section className="w-full min-w-0 max-w-[540px]" aria-label="Photo feed">
        <header className="pg-feed-heading flex items-center justify-between gap-3">
          <div><h1 className="text-[23px] font-bold tracking-tight text-neutral-900">Photo feed</h1><p className="text-xs text-neutral-500">Moments from your community</p></div>
          <button type="button" onClick={() => window.dispatchEvent(new CustomEvent('pg-create-photo'))} className="pg-primary-action"><Camera size={16} /> Post</button>
        </header>
        {friendBattlesEnabled && <Link href="/battle" className="mx-3 flex min-h-11 items-center justify-between rounded-xl border border-emerald-900/15 bg-emerald-50 px-3 text-sm font-semibold text-emerald-950 sm:mx-0">1v1 Friend Battles <span aria-hidden="true">→</span></Link>}
        <details className="pg-community-panel mx-3 sm:mx-0" onToggle={event=>setCommunityOpen(event.currentTarget.open)}>
          <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 px-3 text-sm font-semibold"><span className="flex items-center gap-2"><Camera size={17} /> Daily challenge &amp; community</span><ChevronDown size={17} /></summary>
          {communityOpen && <DailyPhotoChallenge />}
          <nav aria-label="Community shortcuts" className="flex flex-wrap gap-2 p-3">
            <Link href="/world" className="pg-studio-shortcut">World Chat</Link>
            <Link href="/invite" className="pg-studio-shortcut">Invite friends</Link>
            <Link href="/kota-photo" className="pg-studio-shortcut">#KotaPhoto</Link>
            <Link href="/explore" className="pg-studio-shortcut">Find people</Link>
          </nav>
        </details>
        <div className="pg-feed-tabs pg-compact-tabs my-3 flex gap-1 overflow-x-auto px-3 sm:px-0" role="group" aria-label="Choose feed">
          {(['latest', 'following', 'popular', 'saved'] as const).map((option) => {
            return (
              <button
                key={option}
                type="button"
                aria-pressed={feed === option}
                onClick={() => {
                  setSharedId('');
                  setFeed(option);
                }}
                className={`shrink-0 rounded-full px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-teal-300 ${
                  feed === option
                    ? 'pg-studio-tab-active'
                    : 'text-neutral-700 hover:bg-neutral-100'
                }`}
              >
                {option === 'latest' ? 'Latest' : option === 'following' ? 'Following' : option === 'popular' ? 'Popular' : 'Saved'} 
              </button>
            );
          })}
        </div>

        {feed === 'popular' && <p className="mb-3 flex items-center gap-2 px-3 text-xs text-neutral-600"><TrendingUp className="size-4 text-sky-700" /> Recent photos with likes or comments, ranked among loaded posts from the last 7 days.</p>}
        {sharedId && !postsError && !isLoadingPosts && !hasMorePosts && !posts.some(post => post.id === sharedId) && (
          <p role="status" className="mb-4 text-neutral-400">This shared photo is unavailable.</p>
        )}
        {postsError && <div role="status" className="mx-3 mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-sm text-neutral-700">Could not refresh photos. <button type="button" className="pg-secondary-action" onClick={refreshPosts}>Retry</button></div>}
        <FeatureErrorBoundary name="Photo Feed">
          <div className="space-y-4 px-3 sm:space-y-5 sm:px-0">
            {isLoadingPosts && posts.length === 0 ? (
              <FeedSkeleton />
            ) : visiblePosts.length > 0 ? (
              <>
                {visiblePosts.map((post, index) => (
                  <PostCard key={post.id} post={post} priority={index === 0} />
                ))}
              </>
            ) : postsError ? null : (
              <div className="rounded-2xl border border-white/10 bg-neutral-950 px-5 py-10 text-center">
                <EmptyIcon className="mx-auto mb-4 size-7 text-teal-300" aria-hidden="true" />
                <h2 className="font-medium text-white">
                  {isSaved ? 'No saved photos in these posts' : feed === 'following' ? 'No matching photos yet' : feed === 'popular' ? 'No popular photos yet' : 'No posts in your feed yet'}
                </h2>
                <p className="mx-auto mt-2 max-w-xs text-sm text-neutral-400">
                  {isSaved
                    ? 'Tap the bookmark on a post to find it here later.'
                    : feed === 'following'
                    ? 'Follow creators to see their posts here.'
                    : feed === 'popular' ? 'Photos with real activity will appear here as the community grows.' : 'Share your first photo using the Create button.'}
                </p>
              </div>
            )}
                {hasMorePosts && !isLoadingPosts && !postsError && (
                  <div className="pt-2 text-center">
                    <button
                      type="button"
                      onClick={loadMorePosts}
                      className="rounded-full border border-white/15 bg-white/5 px-6 py-2.5 text-sm font-medium text-white hover:bg-white/10 transition-colors"
                    >
                      {feed === 'latest' ? 'Load more posts' : 'Check older posts'}
                    </button>
                  </div>
                )}
          </div>
        </FeatureErrorBoundary>
        <InstallApp />
      </section>

      <aside className="pg-feed-suggestions hidden lg:block" aria-label="Suggestions">
        <FeatureErrorBoundary name="Suggestions">
          <SuggestionsSidebar />
        </FeatureErrorBoundary>
      </aside>
    </div>
  );
}
