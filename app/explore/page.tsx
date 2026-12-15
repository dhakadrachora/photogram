'use client';
import { VerifiedBadge } from '@/components/common/VerifiedBadge';
import { SuggestionsSidebar } from '@/components/feed/SuggestionsSidebar';
import { usePeopleSearch } from '@/hooks/usePeopleSearch';

import React, { useState, useEffect } from 'react';
import { MorePhotos } from '@/components/MorePhotos';
import { usePosts } from '@/context/PostsContext';
import { recentPopularPosts } from '@/lib/popularPosts';
import { Search, Heart, MessageCircle, Copy, X } from 'lucide-react';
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
  const { isLoadingPosts, hasMorePosts, posts } = usePosts();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTag, setActiveTag] = useState('For you');
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const selectedPost = posts.find(post => post.id === selectedPostId);

  const {people:matchedCreators,pending,failed}=usePeopleSearch(searchQuery);

  // Read URL query parameter (?q=hashtag or username) on mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const q = params.get('q');
      if (q) {
        setSearchQuery(q);
      }
    }
  }, []);

  // 100% Real Community Posts - Zero Mock Photos
  const combinedPhotos = (activeTag === 'Popular' ? recentPopularPosts(posts) : posts).flatMap((p) =>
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
  );

  const filteredPhotos = combinedPhotos.filter((item) => {
    // If tag is not 'For you', match against caption
    if (activeTag !== 'For you' && activeTag !== 'Popular') {
      const tagMatch = item.caption.toLowerCase().includes(activeTag.toLowerCase());
      if (!tagMatch && !searchQuery.trim()) return false;
    }

    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().replace(/^#/, '').replace(/^@/, '');
    return (
      item.author.toLowerCase().includes(q) ||
      item.caption.toLowerCase().includes(q)
    );
  });

  return (
    <div className="w-full max-w-5xl mx-auto px-1 sm:px-4 py-4 md:py-8 select-none">
      {/* Search Bar */}
      <div className="relative max-w-md mx-auto mb-4 px-2">
        <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
        <input
          type="text"
          placeholder="Search by name, @username or #hashtag"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full bg-neutral-900 border border-neutral-800 text-white text-xs pl-10 pr-9 py-2.5 rounded-xl outline-none focus:border-neutral-600 transition-colors"
        />
        {searchQuery && (
          <button
            onClick={() => setSearchQuery('')}
            className="absolute right-5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {!searchQuery.trim() && <SuggestionsSidebar placement="explore" />}
      {searchQuery.trim() && <p role="status" className="text-xs text-neutral-400 mb-2">{pending?'Searching people…':failed?'Search unavailable. Try again.':!matchedCreators.length?'No matching people.':''}</p>}
      {/* Filter Chips Horizontal Bar */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-3 mb-4 px-2">
        {EXPLORE_TAGS.map((tag) => (
          <button
            key={tag}
            onClick={() => {
              setActiveTag(tag);
              if (tag !== 'For you' && tag !== 'Popular') {
                setSearchQuery(tag);
              } else {
                setSearchQuery('');
              }
            }}
            className={`text-xs px-4 py-1.5 rounded-lg whitespace-nowrap font-medium transition-all ${
              activeTag === tag
                ? 'bg-white text-black font-semibold'
                : 'bg-neutral-900 border border-neutral-800 text-neutral-300 hover:bg-neutral-800'
            }`}
          >
            {tag}
          </button>
        ))}
      </div>

      {activeTag === 'Popular' && <p className="mb-3 px-2 text-xs text-neutral-600">Recent photos with engagement, ranked within loaded posts (last 7 days).</p>}
      {/* Real-time Matching Creators (Direct from Supabase Profiles) */}
      {searchQuery.trim() && matchedCreators.length > 0 && (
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
      <div className="grid grid-cols-3 gap-1 md:gap-4">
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
      {!isLoadingPosts && !hasMorePosts && filteredPhotos.length === 0 && (
        <div className="text-center py-20 px-4 bg-neutral-900/30 border border-neutral-800/60 rounded-2xl max-w-lg mx-auto my-8">
          <p className="text-sm font-semibold text-white">No photos found</p>
          <p className="text-xs text-neutral-400 mt-1.5">
            {searchQuery
              ? `No results matching "${searchQuery}". Try another hashtag or tag.`
              : 'Be the first creator to share an HD photo on Photogram!'}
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
