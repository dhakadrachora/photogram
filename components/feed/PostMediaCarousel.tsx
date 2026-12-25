'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { ChevronLeft, ChevronRight, Heart, ImageOff } from 'lucide-react';
import { PostMedia } from '@/lib/types';

interface PostMediaCarouselProps {
  media: PostMedia[];
  activeIndex: number;
  onIndexChange: (idx: number) => void;
  showHeartPop: boolean;
  onDoubleTap: () => void;
  priority?: boolean;
}

// Key this child by the current media identity. A previous slide's late load/error
// event must never update another slide or leave its placeholder in the wrong state.
function PostPhoto({ src, eager, high }: { src: string; eager: boolean; high: boolean }) {
  const [state, setState] = useState<'loading' | 'loaded' | 'failed'>('loading');
  const [attempt, setAttempt] = useState(0);
  return (
    <>
      {state === 'loading' && <div className="absolute inset-0 grid place-items-center bg-neutral-100 text-neutral-600" role="status" aria-label="Loading photo"><span className="text-sm">Loading photo…</span></div>}
      {state === 'failed' ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-neutral-100 p-4 text-center text-neutral-700" role="status">
          <ImageOff className="size-7" aria-hidden="true" />
          <span className="text-sm">Photo could not load.</span>
          <button type="button" className="pg-secondary-action" onClick={(event) => {
            event.stopPropagation();
            setAttempt(value=>value+1);
            setState('loading');
          }}>Retry photo</button>
        </div>
      ) : (
        <Image
          key={attempt}
          src={src}
          alt="Post media"
          fill
          loading={eager ? 'eager' : 'lazy'}
          fetchPriority={high ? 'high' : 'auto'}
          sizes="(max-width: 640px) calc(100vw - 26px), 540px"
          className={state === 'loaded' ? 'object-cover' : 'object-cover opacity-0'}
          onLoad={event => setState(event.currentTarget.naturalWidth > 0 ? 'loaded' : 'failed')}
          onError={() => setState('failed')}
        />
      )}
    </>
  );
}

export function PostMediaCarousel({
  media,
  activeIndex,
  onIndexChange,
  showHeartPop,
  onDoubleTap,
  priority = false,
}: PostMediaCarouselProps) {
  const current = media[activeIndex] || media[0];

  return (
    <div
      className="pg-post-media relative aspect-square w-full bg-neutral-950 overflow-hidden cursor-pointer select-none"
      onClick={onDoubleTap}
    >
      {current?.media_type === 'image' && current.media_url ? (
        <PostPhoto key={current.id + ':' + current.media_url} src={current.media_url}
          eager={priority || activeIndex > 0} high={priority && activeIndex === 0} />
      ) : (
        <div className="absolute inset-0 grid place-items-center bg-neutral-100 text-sm text-neutral-700" role="status">Photo unavailable.</div>
      )}

      {/* Heart pop animation on double tap */}
      {showHeartPop && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
          <Heart className="w-24 h-24 fill-[#ff3040] text-[#ff3040] animate-heart-pop drop-shadow-2xl" />
        </div>
      )}

      {/* Multiple media arrows */}
      {media.length > 1 && (
        <>
          {activeIndex > 0 && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onIndexChange(activeIndex - 1);
              }}
              aria-label="Previous photo"
              className="absolute left-2.5 top-1/2 -translate-y-1/2 pg-media-control w-10 h-10 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 transition-colors z-10"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}

          {activeIndex < media.length - 1 && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onIndexChange(activeIndex + 1);
              }}
              aria-label="Next photo"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 pg-media-control w-10 h-10 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 transition-colors z-10"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          )}

          {/* Dot indicators */}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 z-10">
            {media.map((_, idx) => (
              <span
                key={idx}
                className={`w-1.5 h-1.5 rounded-full transition-all ${
                  idx === activeIndex ? 'bg-[#0095f6] scale-125' : 'bg-white/60'
                }`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export default PostMediaCarousel;
