'use client';

import { DEMO_ENABLED } from '@/lib/demo-mode';
import { InstallApp } from '@/components/AppUpdates';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Bookmark, Compass, ImageIcon } from 'lucide-react';
import { usePosts } from '@/context/PostsContext';
import { PostCard } from '@/components/feed/PostCard';
import { FeedSkeleton } from '@/components/feed/FeedSkeleton';
import { SuggestionsSidebar } from '@/components/feed/SuggestionsSidebar';
import { FeatureErrorBoundary } from '@/components/common/FeatureErrorBoundary';

export default function HomePage() {
  const { posts, savedPosts, isLoadingPosts, hasMorePosts, loadMorePosts, isFollowing } = usePosts();
  const [feed, setFeed] = useState<'latest' | 'following' | 'saved'>('latest');
  const isSaved = feed === 'saved';
  const visiblePosts = isSaved ? savedPosts : feed === 'following' ? posts.filter((post) => isFollowing(post.user)) : posts;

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
    if (!sharedId || isLoadingPosts) return;
    const target = document.getElementById(sharedId);
    if (target) {
      target.scrollIntoView({ block: 'center' });
      setSharedId('');
    } else if (hasMorePosts && requestedLimit.current !== posts.length) {
      requestedLimit.current = posts.length;
      loadMorePosts();
    }
  }, [sharedId, posts, hasMorePosts, isLoadingPosts, loadMorePosts]);

  const EmptyIcon = isSaved ? Bookmark : ImageIcon;

  return (
    <div className="mx-auto grid w-full max-w-5xl justify-center gap-8 px-0 pb-6 pt-3 sm:px-5 md:py-8 grid-cols-[minmax(0,540px)] lg:grid-cols-[minmax(0,540px)_280px]">
      <section className="w-full min-w-0 max-w-[540px]" aria-label="Photo feed">
        <header className="mb-4 flex items-center justify-between gap-2 px-3 sm:px-0">
          <div className="flex items-baseline gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-white">Your feed</h1>
            <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-medium text-neutral-300">
              {visiblePosts.length} {visiblePosts.length === 1 ? 'post' : 'posts'}
            </span>
          </div>
          <Link
            href="/explore"
            className="inline-flex items-center gap-2 rounded-full border border-teal-400/25 bg-teal-400/10 px-3 py-2 text-sm font-medium text-teal-200 hover:bg-teal-400/20"
          >
            <Compass className="size-4" aria-hidden="true" />
            Explore
          </Link>
        </header>
        <Link href="/world" className="flex items-center justify-between rounded-2xl border border-teal-400/20 bg-teal-400/5 px-4 py-3 text-teal-200"><strong>World Chat</strong><span className="text-xs">Join the conversation →</span></Link>
        <Link href="/invite" className="mx-3 mt-3 flex items-center justify-between gap-3 rounded-xl border border-sky-200 bg-sky-50 p-3 text-sm text-sky-900 sm:mx-0"><span><strong>Bring your friends to Photogram</strong><span className="block text-xs text-sky-800">Share an invitation and build your own photo community.</span></span><span className="shrink-0 font-semibold">Invite →</span></Link>
        <InstallApp />
        {DEMO_ENABLED && <Link href="/demo" className="mx-3 mb-3 flex items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50 p-3 text-sm text-indigo-900 sm:mx-0"><span><strong>Demo Gallery</strong><span className="block text-xs">100 fictional profiles · 200 sample posts</span></span><span className="shrink-0 font-semibold">Open →</span></Link>}
        <FeatureErrorBoundary name="People"><SuggestionsSidebar placement="mobile" /></FeatureErrorBoundary>

        <div className="pg-feed-tabs my-4 flex gap-2 border-b border-neutral-200 px-3 pb-3 sm:px-0" role="group" aria-label="Choose feed">
          {(['latest', 'following', 'saved'] as const).map((option) => {
            const count =
              option === 'latest'
                ? posts.length
                : option === 'saved'
                ? savedPosts.length
                : posts.filter((post) => isFollowing(post.user)).length;
            return (
              <button
                key={option}
                type="button"
                aria-pressed={feed === option}
                onClick={() => {
                  setSharedId('');
                  setFeed(option);
                }}
                className={`rounded-full px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-teal-300 ${
                  feed === option
                    ? 'bg-neutral-900 text-neutral-900 ring-1 ring-neutral-300'
                    : 'text-neutral-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                {option === 'latest' ? 'Latest' : option === 'following' ? 'Following' : 'Saved'} ({count})
              </button>
            );
          })}
        </div>

        {sharedId && !isLoadingPosts && !hasMorePosts && !posts.some(post => post.id === sharedId) && (
          <p role="status" className="mb-4 text-neutral-400">This shared photo is unavailable.</p>
        )}
        <FeatureErrorBoundary name="Photo Feed">
          <div className="space-y-3 sm:space-y-5">
            {isLoadingPosts && posts.length === 0 ? (
              <FeedSkeleton />
            ) : visiblePosts.length > 0 ? (
              <>
                {visiblePosts.map((post, index) => (
                  <PostCard key={post.id} post={post} priority={index < 2} />
                ))}
              </>
            ) : (
              <div className="rounded-2xl border border-white/10 bg-neutral-950 px-5 py-10 text-center">
                <EmptyIcon className="mx-auto mb-4 size-7 text-teal-300" aria-hidden="true" />
                <h2 className="font-medium text-white">
                  {isSaved ? 'No saved photos in these posts' : feed === 'following' ? 'No matching photos yet' : 'No posts in your feed yet'}
                </h2>
                <p className="mx-auto mt-2 max-w-xs text-sm text-neutral-400">
                  {isSaved
                    ? 'Tap the bookmark on a post to find it here later.'
                    : feed === 'following'
                    ? 'Follow creators to see their posts here.'
                    : 'Share your first photo using the Create button.'}
                </p>
              </div>
            )}
                {hasMorePosts && !isLoadingPosts && (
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
      </section>

      <aside className="hidden lg:block" aria-label="Suggestions">
        <FeatureErrorBoundary name="Suggestions">
          <SuggestionsSidebar />
        </FeatureErrorBoundary>
      </aside>
    </div>
  );
}
