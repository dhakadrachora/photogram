'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bookmark, Compass, ImageIcon } from 'lucide-react';
import { usePosts } from '@/context/PostsContext';
import { PostCard } from '@/components/feed/PostCard';
import { StoriesBar } from '@/components/feed/StoriesBar';
import { SuggestionsSidebar } from '@/components/feed/SuggestionsSidebar';

export default function HomePage() {
  const { posts, savedPosts, isFollowing } = usePosts();
  const [feed, setFeed] = useState<'latest' | 'following' | 'saved'>('latest');
  const isSaved = feed === 'saved';
  const visiblePosts = isSaved ? savedPosts : feed === 'following' ? posts.filter((post) => isFollowing(post.user)) : posts;
  useEffect(() => {
    const openSharedPost = () => {
      const id = window.location.hash.slice(1);
      if (!id) return;
      setFeed('latest');
      requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }));
    };
    openSharedPost();
    window.addEventListener('hashchange', openSharedPost);
    return () => window.removeEventListener('hashchange', openSharedPost);
  }, [posts]);

  const EmptyIcon = isSaved ? Bookmark : ImageIcon;

  return (
    <div className="mx-auto grid w-full max-w-5xl justify-center gap-8 px-3 pb-24 pt-5 sm:px-5 md:py-8 lg:grid-cols-[minmax(0,540px)_280px]">
      <section className="w-full min-w-0 max-w-[540px]" aria-label="Photo feed">
        <header className="mb-5 flex items-center justify-between gap-4">
          <h1 className="text-2xl font-semibold tracking-tight text-white">Your feed</h1>
          <Link
            href="/explore"
            className="inline-flex items-center gap-2 rounded-full border border-teal-400/25 bg-teal-400/10 px-3 py-2 text-sm font-medium text-teal-200 hover:bg-teal-400/20"
          >
            <Compass className="size-4" aria-hidden="true" />
            Explore
          </Link>
        </header>

        <StoriesBar />

        <div className="my-4 flex gap-2 border-b border-white/10 pb-3" role="group" aria-label="Choose feed">
          {(['latest', 'following', 'saved'] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={feed === option}
              onClick={() => setFeed(option)}
              className={`rounded-full px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-teal-300 ${
                feed === option
                  ? 'bg-teal-200 text-neutral-950'
                  : 'text-neutral-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              {option === 'latest' ? 'Latest' : option === 'following' ? 'Following' : 'Saved'}
            </button>
          ))}
        </div>

        <div className="space-y-5">
          {visiblePosts.length > 0 ? (
            visiblePosts.map((post, index) => (
              <PostCard key={post.id} post={post} priority={index < 2} />
            ))
          ) : (
            <div className="rounded-2xl border border-white/10 bg-neutral-950 px-5 py-10 text-center">
              <EmptyIcon className="mx-auto mb-4 size-7 text-teal-300" aria-hidden="true" />
              <h2 className="font-medium text-white">
                {isSaved ? 'No saved posts yet' : 'No posts in your feed yet'}
              </h2>
              <p className="mx-auto mt-2 max-w-xs text-sm text-neutral-400">
                {isSaved
                  ? 'Tap the bookmark on a post to find it here later.'
                  : feed === 'following' ? 'Follow creators to see their posts here.' : 'Share your first photo using the Create button.'}
              </p>
            </div>
          )}
        </div>
      </section>

      <aside className="hidden min-w-0 lg:block" aria-label="Suggested accounts">
        <SuggestionsSidebar />
      </aside>
    </div>
  );
}
