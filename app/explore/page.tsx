'use client';
import { VerifiedBadge } from '@/components/common/VerifiedBadge';
import { SuggestionsSidebar } from '@/components/feed/SuggestionsSidebar';
import { usePeopleSearch } from '@/hooks/usePeopleSearch';

import React, { useState, useEffect, useMemo, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { discoverHashtags, discoverCreators, captionHasTag } from '@/lib/communityDiscovery';
import { MorePhotos } from '@/components/MorePhotos';
import { weeklyCreators } from '@/lib/weeklyActivity';
import { useAuth } from '@/context/AuthContext';
import { usePosts } from '@/context/PostsContext';
import { popularPosts } from '@/lib/popularPosts';
import { Search, Heart, MessageCircle, Copy, X, ChevronDown } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { ProfilePostDialog } from '@/components/profile/ProfilePostDialog';


const EXPLORE_TAGS = [
  'For you',
  'Popular',
  'KotaPhoto',
  'Architecture',
  'Travel',
  'Design',
  'Art',
  'Portraits',
  'Nature',
  'Street',
  'Technology',
];

export default function ExplorePage() {
  return <Suspense fallback={<p role="status" className="p-5 text-sm text-neutral-600">Loading Explore…</p>}><ExploreContent /></Suspense>;
}

function ExploreContent() {
  const { user } = useAuth();
  const { isLoadingPosts, hasMorePosts, posts, postsError } = usePosts();
  const params = useSearchParams();
  const urlQuery = params.get('q') || '';
  const [searchQuery, setSearchQuery] = useState(urlQuery);
  const [exactTag, setExactTag] = useState(urlQuery.startsWith('#'));
  const [activeTag, setActiveTag] = useState('For you');
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const [discoveryOpen, setDiscoveryOpen] = useState(false);
  const selectedPost = posts.find(post => post.id === selectedPostId);

  const {people:matchedCreators,pending,failed}=usePeopleSearch(searchQuery);

  useEffect(() => {
    setSearchQuery(urlQuery);
    setExactTag(urlQuery.startsWith('#'));
    setActiveTag('For you');
  }, [urlQuery]);
  const hashtags = useMemo(() => discoverHashtags(posts), [posts]);
  const weekly = useMemo(()=>weeklyCreators(posts),[posts]);
  const creators = useMemo(() => discoverCreators(posts), [posts]);

  // 100% Real Community Posts - Zero Mock Photos
  const combinedPhotos = useMemo(() => (activeTag === 'Popular' ? popularPosts(posts) : posts).flatMap((p) =>
    p.media.map((m, idx) => ({
      id: `${p.id}_${idx}`,
      postId: p.id,
      mediaCount: p.media.length,
      url: m.media_url,
      likes: p.likes_count,
      comments: p.comments_count,
      author: p.user?.username || 'user',
      caption: p.caption || '',
    }))
  ), [posts, activeTag]);

  const filteredPhotos = combinedPhotos.filter((item) => {
    // If tag is not 'For you', match against caption
    if (activeTag !== 'For you' && activeTag !== 'Popular') {
      const tagMatch = item.caption.toLowerCase().includes(activeTag.toLowerCase());
      if (!tagMatch && !searchQuery.trim()) return false;
    }

    if (!searchQuery.trim()) return true;
    if (exactTag || searchQuery.trim().startsWith('#')) return captionHasTag(item.caption, searchQuery.trim());
    const q = searchQuery.trim().toLowerCase().replace(/^@/, '');
    return (
      item.author.toLowerCase().includes(q) ||
      item.caption.toLowerCase().includes(q)
    );
  });

  return (
    <div className="pg-explore pg-page-frame py-5 md:py-8 select-none">
      <header className="pg-page-heading"><h1>Explore</h1><p>Find photos, people and hashtags.</p></header>
      {/* Search Bar */}
      <div className="relative mb-4">
        <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
        <input
          type="search"
          aria-label="Search Photogram by name, username or hashtag"
          placeholder="Search people or hashtags"
          value={searchQuery}
          onChange={(e) => { setSearchQuery(e.target.value); setExactTag(e.target.value.startsWith('#')); setActiveTag('For you'); }}
          className="w-full bg-neutral-900 border border-neutral-800 text-white text-xs min-h-12 pl-10 pr-12 py-2.5 rounded-xl [&::-webkit-search-cancel-button]:hidden outline-none focus:border-neutral-600 transition-colors"
        />
        {searchQuery && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => { setSearchQuery(''); setExactTag(false); setActiveTag('For you'); }}
            className="absolute right-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-xl text-neutral-400 hover:text-white"
          >
            <X aria-hidden="true" className="w-4 h-4" />
          </button>
        )}
      </div>

      {!searchQuery.trim() && <details className="pg-community-panel mb-3" onToggle={event=>setDiscoveryOpen(event.currentTarget.open)}><summary className="flex min-h-11 items-center justify-between gap-2 px-3 text-sm font-semibold">Discover people &amp; hashtags <ChevronDown size={16}/></summary>{discoveryOpen && <div className="space-y-3 p-3"><SuggestionsSidebar placement="explore" /><section className="space-y-3 rounded-lg bg-white p-3 text-neutral-900">
        <div><h2 className="font-semibold">Community discovery</h2><p className="text-xs text-neutral-600">From loaded photos published in the last 7 days, not site-wide rankings.</p></div>
        <div><h3 className="text-sm font-semibold">Active hashtags</h3>{hashtags.length ? <div className="mt-2 flex flex-wrap gap-2">{hashtags.map(tag => <button key={tag.tag} type="button" onClick={() => {setActiveTag('For you');setExactTag(true);setSearchQuery('#' + tag.tag);}} className="rounded-full bg-sky-50 px-3 py-2 text-xs text-sky-800">#{tag.tag} · {tag.posts} {tag.posts === 1 ? 'post' : 'posts'}</button>)}</div> : <p className="text-xs text-neutral-600">No recent hashtags in the loaded photos yet.</p>}</div>
        {creators.length > 0 && <div><h3 className="text-sm font-semibold">Recently active creators</h3><div className="mt-2 flex flex-wrap gap-2">{creators.map(creator => <Link key={creator.id} href={'/profile/' + encodeURIComponent(creator.username)} className="rounded-lg border border-neutral-200 px-3 py-2 text-xs text-sky-800">@{creator.username} · {creator.posts} {creator.posts === 1 ? 'photo post' : 'photo posts'}</Link>)}</div></div>}
        {user && <div><h3 className="text-sm font-semibold">Weekly top creators</h3><p className="text-xs text-neutral-600">Total likes on photos posted in the last 7 days, from loaded photos only. Not site-wide standings or likes received this week.</p>{weekly.length?<ol className="mt-2 space-y-1">{weekly.map(c=><li key={c.id}><Link href={'/profile/'+encodeURIComponent(c.username)} className="block rounded-lg border border-neutral-200 p-2 text-xs text-sky-800">@{c.username} · {c.likes} {c.likes===1?'like':'likes'}</Link></li>)}</ol>:<p className="text-xs text-neutral-600">No liked recent photos in the loaded feed.</p>}</div>}
      </section></div>}</details>}
      {searchQuery.trim() && !exactTag && <p role="status" className="text-xs text-neutral-400 mb-2">{pending?'Searching people…':failed?'Search unavailable. Try again.':!matchedCreators.length?'No matching people.':''}</p>}
      {/* Filter Chips Horizontal Bar */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-3 mb-4">
        {EXPLORE_TAGS.map((tag) => (
          <button
            key={tag}
            aria-pressed={activeTag === tag}
            onClick={() => {
              setActiveTag(tag);
              setExactTag(tag === 'KotaPhoto');
              if (tag !== 'For you' && tag !== 'Popular') {
                setSearchQuery(tag);
              } else {
                setSearchQuery('');
              }
            }}
            className={`pg-filter-chip min-h-11 px-4 rounded-xl whitespace-nowrap text-sm font-medium transition-colors ${
              activeTag === tag
                ? 'pg-filter-selected'
                : 'pg-filter-idle'
            }`}
          >
            {tag}
          </button>
        ))}
      </div>

      {activeTag === 'Popular' && <p className="mb-3 text-xs text-neutral-600">Photos with likes or comments, ranked by likes and recency within loaded posts, including older photos.</p>}
      {/* Real-time Matching Creators (Direct from Supabase Profiles) */}
      {searchQuery.trim() && !exactTag && matchedCreators.length > 0 && (
        <div className="mb-6 bg-neutral-900/60 border border-neutral-800 rounded-2xl p-4">
          <span className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider block mb-3 px-1">
            Matching Creators ({matchedCreators.length})
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
            {matchedCreators.map((creator) => (
              <Link
                key={creator.username}
                href={`/profile/${creator.username}`}
                className="flex items-center gap-3 p-2.5 rounded-xl bg-neutral-950/80 border border-neutral-800 hover:border-neutral-700 transition-colors group cursor-pointer"
              >
                <div className="relative w-10 h-10 rounded-full overflow-hidden bg-neutral-800 shrink-0">
                  {creator.avatar_url ? (
                    <Image src={creator.avatar_url} alt={creator.username} fill className="object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-neutral-800 text-white font-semibold text-xs">
                      {creator.username[0]?.toUpperCase()}
                    </div>
                  )}
                </div>
                <div className="text-xs truncate">
                  <div className="font-semibold text-white flex items-center gap-1 group-hover:underline">
                    <span>{creator.username}</span>
                    {creator.is_verified && <VerifiedBadge small />}
                  </div>
                  <p className="text-[11px] text-neutral-400 truncate">{creator.full_name || 'Photogram Creator'}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* 3-Column Explore Grid */}
      <div className="pg-explore-grid grid grid-cols-3 gap-2 md:gap-4">
        {filteredPhotos.map((item, index) => {
          const isFeatured = index % 10 === 2;

          return (
            <button
              type="button"
              key={item.id}
              aria-label={item.caption ? `Open post: ${item.caption.slice(0, 80)}` : "Open photo post"}
              onClick={() => setSelectedPostId(item.postId)}
              className={`relative group cursor-pointer overflow-hidden bg-neutral-900 ${
                isFeatured ? 'col-span-2 row-span-2 aspect-square' : 'aspect-square'
              }`}
            >
              <Image
                src={item.url}
                alt={item.caption || 'Explore photo'}
                fill
                sizes="(max-width: 768px) 33vw, 300px"
                className="object-cover transition-transform duration-300 group-hover:scale-105"
              />

              {item.mediaCount > 1 && (
                <div className="pg-media-overlay absolute top-2 right-2 z-10 text-white drop-shadow-md">
                  <Copy className="w-4 h-4 fill-white" />
                </div>
              )}

              {/* Hover Overlay */}
              <div className="pg-media-overlay absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-6 text-white font-semibold text-xs md:text-sm z-10">
                <div className="flex items-center gap-1.5">
                  <Heart className="w-5 h-5 fill-white text-white" />
                  <span>{item.likes.toLocaleString()}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <MessageCircle className="w-5 h-5 fill-white text-white" />
                  <span>{item.comments}</span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Empty State */}
      {!postsError && !isLoadingPosts && !hasMorePosts && filteredPhotos.length === 0 && (
        <div className="text-center py-20 px-4 bg-neutral-900/30 border border-neutral-800/60 rounded-2xl max-w-lg mx-auto my-8">
          <p className="text-sm font-semibold text-white">No photos found</p>
          <p className="text-xs text-neutral-400 mt-1.5">
            {searchQuery
              ? `No results matching "${searchQuery}". Try another hashtag or tag.`
              : activeTag === 'Popular' ? 'No loaded photos have likes or comments yet.' : 'Be the first creator to share an HD photo on Photogram!'}
          </p>
          <Link
            href="/"
            className="inline-block mt-4 text-xs font-semibold px-4 py-2 bg-[#0095f6] hover:bg-[#1877f2] text-white rounded-lg transition-colors"
          >
            Back to feed
          </Link>
        </div>
      )}

      <MorePhotos />

      {selectedPost && <ProfilePostDialog post={selectedPost} onClose={() => setSelectedPostId(null)} />}
    </div>
  );
}
