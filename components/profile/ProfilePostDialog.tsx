'use client';

import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { PostCard } from '@/components/feed/PostCard';
import type { Post } from '@/lib/types';

export function ProfilePostDialog({ post, onClose }: { post: Post; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previous = document.activeElement;
    closeRef.current?.focus();
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = oldOverflow;
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, []);

  return createPortal(
    <div
      className="pg-post-dialog fixed inset-0 z-[60] bg-black/80 overflow-y-auto overscroll-contain"
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Photo post"
        className="relative w-full max-w-xl mx-auto my-2 rounded-xl bg-white dark:bg-black shadow-xl"
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && !event.defaultPrevented) onClose();
        }}
      >
        <header className="pg-post-dialog-header flex items-center justify-between px-4 py-2 border-b border-neutral-300 dark:border-neutral-800">
          <span className="font-semibold text-sm text-black dark:text-white">Post</span>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Close post" className="p-2 rounded-full hover:bg-neutral-200 dark:hover:bg-neutral-800 text-black dark:text-white">
            <X className="w-5 h-5" />
          </button>
        </header>
        <PostCard key={post.id} post={post} priority />
      </section>
    </div>,
    document.body
  );
}
