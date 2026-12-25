'use client';

import { InstallApp } from '@/components/AppUpdates';
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Bookmark, ImageIcon, Camera, ChevronDown, TrendingUp, Swords, ArrowUpRight } from 'lucide-react';
import { popularPosts } from '@/lib/popularPosts';
import { friendBattlesEnabled } from '@/lib/friendBattles';
import { usePosts } from '@/context/PostsContext';
import { PostCard } from '@/components/feed/PostCard';
import { FeedSkeleton } from '@/components/feed/FeedSkeleton';
import LiveBattlesFeed from '@/components/feed/LiveBattlesFeed';
import { SuggestionsSidebar } from '@/components/feed/SuggestionsSidebar';
import { FeatureErrorBoundary } from '@/components/common/FeatureErrorBoundary';

export default function MemberHome() {
  const { posts, savedPosts, isLoadingPosts, hasMorePosts, loadMorePosts, isFollowing, postsError, refreshPosts } = usePosts();
  const [feed, setFeed] = useState<'latest' | 'following' | 'popular' | 'saved'>('latest');
  const popular = useMemo(() => popularPosts(posts), [posts]);
  const isSaved = feed === 'saved';
  const visiblePosts = isSaved ? savedPosts : feed === 'following' ? posts.filter((post) => isFollowing(post.user)) : feed === 'popular' ? popular : posts;

  const [sharedId, setSharedId] = useState('');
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
    <div className="pg-page-frame pg-with-rail pg-studio-feed pb-6 pt-3 md:py-8">
      <section className="w-full min-w-0" aria-label="Photo feed">
        <header className="pg-feed-heading flex items-center justify-between gap-3">
          <div><h1 className="text-[27px] font-bold tracking-tight text-neutral-900">Photo feed</h1><p className="text-xs text-neutral-500">Moments from your community</p></div>
          <button type="button" onClick={() => window.dispatchEvent(new CustomEvent('pg-create-photo'))} className="pg-primary-action"><Camera size={16} /> Post</button>
        </header>
        {friendBattlesEnabled && <Link href="/battle" className="pg-battle-shortcut"><span className="pg-battle-shortcut-icon"><Swords size={22} aria-hidden="true" /></span><span className="min-w-0 flex-1"><span className="block text-base font-bold">1v1 Friend Battles</span><span className="block text-xs leading-5 opacity-90">Challenge friends, vote and see winners</span></span><ArrowUpRight size={20} aria-hidden="true" /></Link>}
        <details className="pg-community-panel mt-2">
          <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 px-3 text-sm font-semibold"><span className="flex items-center gap-2"><Camera size={17} /> Community</span><ChevronDown size={17} /></summary>
          <nav aria-label="Community shortcuts" className="flex flex-wrap gap-2 p-3">
            <Link href="/world" className="pg-studio-shortcut">World Chat</Link>
            <Link href="/invite" className="pg-studio-shortcut">Invite friends</Link>
            <Link href="/kota-photo" className="pg-studio-shortcut">#KotaPhoto</Link>
            <Link href="/explore" className="pg-studio-shortcut">Find people</Link>
          </nav>
        </details>
        <div className="pg-feed-tabs pg-compact-tabs my-3 flex gap-1 overflow-x-auto" role="group" aria-label="Choose feed">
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
                className={`shrink-0 rounded-full px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-neutral-600 ${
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

        {feed === 'latest' && <FeatureErrorBoundary name="Live Battles"><LiveBattlesFeed /></FeatureErrorBoundary>}
        {feed === 'popular' && <p className="mb-3 flex items-center gap-2 px-3 text-xs text-neutral-600"><TrendingUp className="size-4 text-sky-700" /> Photos with real likes or comments, ranked among loaded posts by likes and recency, including older photos.</p>}
        {sharedId && !postsError && !isLoadingPosts && !hasMorePosts && !posts.some(post => post.id === sharedId) && (
          <p role="status" className="mb-4 text-neutral-400">This shared photo is unavailable.</p>
        )}
        {postsError && <div role="status" className="mx-3 mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-sm text-neutral-700">Could not refresh photos. <button type="button" className="pg-secondary-action" onClick={refreshPosts}>Retry</button></div>}
        <FeatureErrorBoundary name="Photo Feed">
          <div className="space-y-4 sm:space-y-5">
            {isLoadingPosts && posts.length === 0 ? (
              <FeedSkeleton />
            ) : visiblePosts.length > 0 ? (
              <>
                {visiblePosts.map((post, index) => (
                  <PostCard key={post.id} post={post} priority={index < 2} />
                ))}
              </>
            ) : postsError ? null : (
              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 px-5 py-10 text-center">
                <EmptyIcon className="mx-auto mb-4 size-7 text-neutral-700" aria-hidden="true" />
                <h2 className="font-medium text-neutral-900">
                  {isSaved ? 'No saved photos in these posts' : feed === 'following' ? 'No matching photos yet' : feed === 'popular' ? 'No popular photos in these posts yet' : 'No posts in your feed yet'}
                </h2>
                <p className="mx-auto mt-2 max-w-xs text-sm text-neutral-400">
                  {isSaved
                    ? 'Tap the bookmark on a post to find it here later.'
                    : feed === 'following'
                    ? 'Follow creators to see their posts here.'
                    : feed === 'popular' ? hasMorePosts ? 'Check older posts to find more photos with real activity.' : 'Photos with real likes or comments will appear here as the community grows.' : 'Share your first photo using the Post button.'}
                </p>
              </div>
            )}
                {hasMorePosts && !isLoadingPosts && !postsError && (
                  <div className="pt-2 text-center">
                    <button
                      type="button"
                      onClick={loadMorePosts}
                      className="pg-secondary-action px-6"
                    >
                      {feed === 'latest' ? 'Load more posts' : 'Check older posts'}
                    </button>
                  </div>
                )}
          </div>
        </FeatureErrorBoundary>
        <InstallApp />
      </section>

      <aside className="pg-feed-suggestions pg-side-rail space-y-3" aria-label="Suggestions">
        <FeatureErrorBoundary name="Suggestions">
          <SuggestionsSidebar />
        </FeatureErrorBoundary>
        <div>
          <p className="text-sm font-bold text-neutral-950">#KotaPhoto</p>
          <p className="mt-1 text-sm text-neutral-600">See photos of Kota and share your own.</p>
          <Link href="/kota-photo" className="pg-text-action">Explore #KotaPhoto <ArrowUpRight size={15} aria-hidden="true" /></Link>
        </div>
      </aside>
    </div>
  );
}
