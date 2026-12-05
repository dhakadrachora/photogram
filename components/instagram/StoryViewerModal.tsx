'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { X, ChevronLeft, ChevronRight, Pause, Play, Heart, Send, Eye, BadgeCheck } from 'lucide-react';
import { Story } from '@/lib/types';
import { useAuth } from '@/context/AuthContext';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { sendDirectMessage } from '@/lib/direct-messages';

export interface StoryViewerModalProps {
  isOpen: boolean;
  onClose: () => void;
  stories?: Story[];
  initialIndex?: number;
}

export function StoryViewerModal({
  isOpen,
  onClose,
  stories = [],
  initialIndex = 0,
}: StoryViewerModalProps) {
  const { user } = useAuth();
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [progress, setProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [replyStatus, setReplyStatus] = useState('');
  const [isSendingReply, setIsSendingReply] = useState(false);
  const [viewers, setViewers] = useState<Array<{
    id: string;
    username: string;
    full_name: string;
    avatar_url: string;
    is_verified?: boolean;
    viewed_at: string;
  }>>([]);
  const [showViewersDrawer, setShowViewersDrawer] = useState(false);

  const currentStory = stories[currentIndex] || stories[0];
  const isAuthor = Boolean(
    user &&
    currentStory &&
    (user.id === currentStory.user_id ||
     user.id === currentStory.user?.id ||
     user.username?.toLowerCase() === currentStory.user?.username?.toLowerCase())
  );

  useEffect(() => {
    setCurrentIndex(initialIndex);
    setProgress(0);
    setShowViewersDrawer(false);
  }, [initialIndex, isOpen]);

  useEffect(() => {
    setReplyText('');
    setReplyStatus('');
  }, [currentStory?.id, isOpen]);

  async function sendReply(text: string) {
    const authorId = currentStory?.user_id;
    if (!user || !authorId || isAuthor || !text.trim() || isSendingReply) return;
    setIsSendingReply(true);
    setReplyStatus('');
    try {
      await sendDirectMessage(user.id, authorId, `Story reply: ${text.trim()}`);
      setReplyText('');
      setReplyStatus('Sent to Direct Messages.');
    } catch (error) {
      setReplyStatus(error instanceof Error ? error.message : 'Could not send your reply.');
    } finally {
      setIsSendingReply(false);
    }
  }

  // Record story view when other users view, or load views for author
  useEffect(() => {
    if (!isOpen || !currentStory?.id) return;
    const storyId = currentStory.id;
    const storageKey = `photogram_story_views_${storyId}`;

    let list: any[] = [];
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) list = JSON.parse(raw);
    } catch {}

    if (isAuthor) {
      setViewers(list);

      // Also query live Supabase story_views table
      if (isSupabaseConfigured()) {
        supabase
          .from('story_views')
          .select(`
            id,
            created_at,
            profiles (
              id,
              username,
              full_name,
              avatar_url,
              is_verified
            )
          `)
          .eq('story_id', storyId)
          .order('created_at', { ascending: false })
          .then(({ data, error }) => {
            if (!error && data && data.length > 0) {
              const dbViewers = data.map((row: any) => {
                const prof = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
                return {
                  id: prof?.id || row.id,
                  username: prof?.username || 'user',
                  full_name: prof?.full_name || prof?.username || 'User',
                  avatar_url: prof?.avatar_url || '',
                  is_verified: !!prof?.is_verified,
                  viewed_at: row.created_at,
                };
              });

              const merged = [...dbViewers, ...list].filter(
                (v, idx, arr) =>
                  arr.findIndex((t) => t.username.toLowerCase() === v.username.toLowerCase()) === idx
              );
              setViewers(merged);
            }
          });
      }
    } else if (user) {
      const alreadyRecorded = list.some(
        (v) => v.username?.toLowerCase() === user.username.toLowerCase()
      );
      if (!alreadyRecorded) {
        const record = {
          id: user.id || user.username,
          username: user.username,
          full_name: user.full_name || user.username,
          avatar_url: user.avatar_url || '',
          is_verified: !!user.is_verified,
          viewed_at: new Date().toISOString(),
        };
        const updated = [record, ...list];
        try {
          localStorage.setItem(storageKey, JSON.stringify(updated));
        } catch {}

        // Record to live Supabase story_views
        if (isSupabaseConfigured() && user.id && user.id !== 'usr_me') {
          Promise.resolve(
            supabase
              .from('story_views')
              .insert({
                story_id: storyId,
                viewer_id: user.id,
              })
          ).catch(() => {});
        }
      }
    }
  }, [currentStory?.id, isAuthor, isOpen, user]);

  const handleNext = useCallback(() => {
    if (currentIndex < stories.length - 1) {
      setCurrentIndex((prev) => prev + 1);
      setProgress(0);
    } else {
      onClose();
    }
  }, [currentIndex, stories.length, onClose]);

  const handlePrev = useCallback(() => {
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
      setProgress(0);
    }
  }, [currentIndex]);

  // Progress timer for auto-advance (5 seconds per story)
  useEffect(() => {
    if (!isOpen || stories.length === 0 || isPaused || replyText || isSendingReply || replyStatus) return;

    const interval = setInterval(() => setProgress((prev) => Math.min(100, prev + 2)), 100);

    return () => clearInterval(interval);
  }, [isOpen, stories.length, isPaused, replyText, isSendingReply, replyStatus]);

  useEffect(() => {
    if (isOpen && progress === 100) handleNext();
  }, [isOpen, progress, handleNext]);

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') handleNext();
      if (e.key === 'ArrowLeft') handlePrev();
      if (e.key === ' ') setIsPaused((p) => !p);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, handleNext, handlePrev]);

  if (!isOpen || stories.length === 0) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md select-none"
      onClick={onClose}
    >
      {/* Top Close Button */}
      <button
        onClick={onClose}
        aria-label="Close story viewer"
        className="absolute top-4 right-4 z-50 p-2 text-white/80 hover:text-white rounded-full bg-black/40 hover:bg-black/60 transition-colors cursor-pointer"
      >
        <X className="w-6 h-6" />
      </button>

      {/* Story Container (Instagram 9:16 vertical card) */}
      <div
        className="relative w-full max-w-[420px] h-[90vh] max-h-[820px] bg-neutral-900 rounded-2xl overflow-hidden shadow-2xl flex flex-col justify-between"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Progress Bars */}
        <div className="absolute top-3 left-3 right-3 z-30 flex items-center gap-1.5">
          {stories.map((_, idx) => (
            <div
              key={idx}
              className="flex-1 h-1 bg-white/30 rounded-full overflow-hidden"
            >
              <div
                className="h-full bg-white transition-all duration-100 ease-linear"
                style={{
                  width:
                    idx < currentIndex
                      ? '100%'
                      : idx === currentIndex
                      ? `${progress}%`
                      : '0%',
                }}
              />
            </div>
          ))}
        </div>

        {/* User Header */}
        <div className="absolute top-6 left-3 right-3 z-30 flex items-center justify-between text-white drop-shadow-md">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full overflow-hidden ring-2 ring-white/80">
              <Image
                src={
                  currentStory.user?.avatar_url ||
                  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100'
                }
                alt={currentStory.user?.username || 'User'}
                width={36}
                height={36}
                className="object-cover w-full h-full"
              />
            </div>
            <div>
              <div className="flex items-center gap-1">
                <span className="font-semibold text-xs text-white">
                  {currentStory.user?.username || 'story_user'}
                </span>
                {currentStory.user?.is_verified && (
                  <span className="text-[#0095f6] text-[10px]">●</span>
                )}
              </div>
              <span className="text-[10px] text-white/70">Recently</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsPaused((p) => !p)}
              className="p-1 text-white/80 hover:text-white"
            >
              {isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            </button>
            <button
              onClick={onClose}
              className="p-1 text-white/80 hover:text-white md:hidden"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Story Media (Image or Video) */}
        <div className="relative w-full h-full bg-black flex items-center justify-center">
          {currentStory.media_url?.includes('.mp4') ||
          currentStory.media_url?.startsWith('data:video') ||
          (currentStory as any).media_type === 'video' ? (
            <video
              src={currentStory.media_url}
              autoPlay
              playsInline
              loop
              muted
              className="w-full h-full object-cover"
            />
          ) : (
            <Image
              src={currentStory.media_url}
              alt={currentStory.caption || 'Story'}
              fill
              priority
              className="object-cover"
            />
          )}

          {/* Left/Right Tap Areas */}
          <div
            className="absolute left-0 top-16 bottom-20 w-1/3 z-20 cursor-pointer"
            onClick={handlePrev}
          />
          <div
            className="absolute right-0 top-16 bottom-20 w-2/3 z-20 cursor-pointer"
            onClick={handleNext}
          />
        </div>

        {/* Story Bottom Bar: Author (Viewers Button) vs Viewer (Reply & Like) */}
        {isAuthor ? (
          <div className="absolute bottom-4 left-3 right-3 z-30 flex items-center justify-between">
            <button
              onClick={() => {
                setIsPaused(true);
                setShowViewersDrawer(true);
              }}
              className="flex items-center gap-2 px-4 py-2 rounded-full bg-black/60 backdrop-blur-md border border-white/20 text-white text-xs font-semibold hover:bg-black/80 transition-colors cursor-pointer"
            >
              <Eye className="w-4 h-4 text-[#0095f6]" />
              <span>{viewers.length} {viewers.length === 1 ? 'Viewer' : 'Viewers'}</span>
            </button>
            <span className="text-[11px] text-white/70 font-medium">Your story</span>
          </div>
        ) : (
          <div className="absolute bottom-4 left-3 right-3 z-30 space-y-2">
            {replyStatus && <p role="status" className="rounded-lg bg-black/75 px-3 py-2 text-xs text-white">{replyStatus}</p>}
            <div className="flex items-center gap-2">
              <form onSubmit={(event) => { event.preventDefault(); void sendReply(replyText); }} className="flex flex-1 items-center rounded-full border border-white/20 bg-black/40 px-4 py-2 text-xs backdrop-blur-md">
                <input
                  type="text"
                  aria-label="Story reply"
                  placeholder={`Reply to ${currentStory.user?.username || 'story'}...`}
                  value={replyText}
                  maxLength={2000}
                  onChange={(event) => setReplyText(event.target.value)}
                  className="w-full bg-transparent text-white placeholder-white/60 outline-none"
                />
                {replyText.trim() && (
                  <button type="submit" aria-label="Send story reply" disabled={isSendingReply} className="ml-2 text-[#0095f6] disabled:opacity-50">
                    <Send className="h-4 w-4" />
                  </button>
                )}
              </form>
              <button type="button" aria-label="Send a heart reaction" disabled={isSendingReply} onClick={() => void sendReply('❤️')} className="rounded-full border border-white/20 bg-black/40 p-2.5 text-white backdrop-blur-md hover:text-red-500 disabled:opacity-50">
                <Heart className="h-5 w-5" />
              </button>
            </div>
          </div>
        )}

        {/* Slide-Up Viewers Sheet for Story Author */}
        {isAuthor && showViewersDrawer && (
          <div
            className="absolute inset-x-0 bottom-0 max-h-[65%] bg-neutral-950/95 backdrop-blur-xl border-t border-neutral-800 rounded-t-3xl z-40 p-4 flex flex-col animate-in slide-in-from-bottom shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-neutral-800">
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4 text-[#0095f6]" />
                <h4 className="font-bold text-sm text-white">
                  Story Viewers ({viewers.length})
                </h4>
              </div>
              <button
                onClick={() => {
                  setShowViewersDrawer(false);
                  setIsPaused(false);
                }}
                className="p-1 rounded-full text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-neutral-900 py-2 space-y-1">
              {viewers.length === 0 ? (
                <div className="py-8 text-center text-xs text-neutral-400">
                  <p className="font-semibold text-white">No views yet</p>
                  <p className="text-[11px] text-neutral-500 mt-1">
                    When someone views your story, their profile will appear here.
                  </p>
                </div>
              ) : (
                viewers.map((viewer) => (
                  <Link
                    key={viewer.username}
                    href={`/profile/${viewer.username}`}
                    onClick={() => onClose()}
                    className="flex items-center justify-between py-2 px-1 hover:bg-neutral-900 rounded-xl transition-colors group cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="relative w-9 h-9 rounded-full overflow-hidden bg-neutral-800 shrink-0">
                        {viewer.avatar_url ? (
                          <Image
                            src={viewer.avatar_url}
                            alt={viewer.username}
                            fill
                            className="object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-neutral-800 text-white font-semibold text-xs">
                            {viewer.username[0]?.toUpperCase()}
                          </div>
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-1">
                          <span className="font-semibold text-xs text-white group-hover:underline">
                            {viewer.username}
                          </span>
                          {viewer.is_verified && (
                            <BadgeCheck className="w-3.5 h-3.5 text-[#0095f6] fill-[#0095f6]" />
                          )}
                        </div>
                        <p className="text-[10px] text-neutral-400">{viewer.full_name}</p>
                      </div>
                    </div>
                    <span className="text-[10px] text-neutral-500">Viewed</span>
                  </Link>
                ))
              )}
            </div>
          </div>
        )}

        {/* Navigation Arrows for Desktop */}
        {currentIndex > 0 && (
          <button
            onClick={handlePrev}
            className="hidden md:flex absolute -left-14 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/50 hover:bg-black/80 text-white items-center justify-center transition-colors z-40"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
        )}

        {currentIndex < stories.length - 1 && (
          <button
            onClick={handleNext}
            className="hidden md:flex absolute -right-14 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/50 hover:bg-black/80 text-white items-center justify-center transition-colors z-40"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        )}
      </div>
    </div>
  );
}

export default StoryViewerModal;
