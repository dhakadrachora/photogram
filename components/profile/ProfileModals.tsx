'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Check, Link as LinkIcon, X } from 'lucide-react';
import { Profile } from '@/lib/types';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { usePosts } from '@/context/PostsContext';

interface ProfileQrModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: Profile | null;
  copiedLink: boolean;
  onCopyLink: () => void;
}

export function ProfileQrModal({
  isOpen,
  onClose,
  user,
  copiedLink,
  onCopyLink,
}: ProfileQrModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in select-none"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-3xl p-6 shadow-2xl text-white relative overflow-hidden bg-gradient-to-tr from-[#f09433] via-[#dc2743] to-[#bc1888]"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          aria-label="Close QR modal"
          className="absolute top-4 right-4 p-1.5 rounded-full bg-black/40 hover:bg-black/60 text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="bg-white rounded-2xl p-6 text-black flex flex-col items-center shadow-xl mt-4">
          <div className="relative w-16 h-16 rounded-full overflow-hidden border-2 border-white shadow-md mb-2 bg-neutral-900">
            <Image
              src={user?.avatar_url || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100'}
              alt={user?.username || 'User'}
              fill
              className="object-cover"
            />
          </div>

          <h4 className="font-bold text-base text-neutral-900">@{user?.username}</h4>
          <p className="text-xs text-neutral-500 mb-5">{user?.full_name}</p>

          <div className="w-44 h-44 border-4 border-black rounded-2xl p-3 flex flex-col justify-between bg-white relative">
            <div className="flex justify-between">
              <div className="w-10 h-10 border-4 border-black rounded-lg flex items-center justify-center p-1">
                <div className="w-full h-full bg-black rounded-xs" />
              </div>
              <div className="w-10 h-10 border-4 border-black rounded-lg flex items-center justify-center p-1">
                <div className="w-full h-full bg-black rounded-xs" />
              </div>
            </div>

            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="w-10 h-10 rounded-xl overflow-hidden ring-2 ring-white shadow">
                <Image src="/app-logo.png" alt="Logo" width={40} height={40} className="object-cover" />
              </div>
            </div>

            <div className="flex justify-between">
              <div className="w-10 h-10 border-4 border-black rounded-lg flex items-center justify-center p-1">
                <div className="w-full h-full bg-black rounded-xs" />
              </div>
              <div className="grid grid-cols-3 gap-1 w-9 h-9 p-0.5">
                <div className="bg-black rounded-xs" />
                <div className="bg-black rounded-xs" />
                <div className="bg-transparent" />
                <div className="bg-transparent" />
                <div className="bg-black rounded-xs" />
                <div className="bg-black rounded-xs" />
                <div className="bg-black rounded-xs" />
                <div className="bg-transparent" />
                <div className="bg-black rounded-xs" />
              </div>
            </div>
          </div>

          <p className="text-[11px] text-neutral-500 text-center mt-4">
            Scan to follow @{user?.username} on Photogram
          </p>
        </div>

        <div className="mt-4 flex gap-2">
          <button
            onClick={onCopyLink}
            className="w-full py-2.5 rounded-xl bg-black/60 hover:bg-black/80 text-white text-xs font-semibold backdrop-blur-md transition-colors cursor-pointer text-center flex items-center justify-center gap-1.5"
          >
            {copiedLink ? <Check className="w-4 h-4 text-green-400" /> : <LinkIcon className="w-4 h-4" />}
            <span>{copiedLink ? 'Link Copied!' : 'Copy Profile Link'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface FollowingListModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId?: string;
  onUnfollowed?: () => void;
}

export function FollowingListModal({
  isOpen,
  onClose,
  userId,
  onUnfollowed,
}: FollowingListModalProps) {
  const { toggleFollow } = usePosts();
  const [followingList, setFollowingList] = useState<Array<{ id: string; username: string; full_name: string; avatar_url: string }>>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen || !userId || !isSupabaseConfigured()) return;
    let active = true;
    setLoading(true);

    Promise.resolve(
      supabase
        .from('follows')
        .select('following_id, profiles!follows_following_id_fkey(id, username, full_name, avatar_url)')
        .eq('follower_id', userId)
    )
      .then(({ data }) => {
        if (!active) return;
        const list = (data || [])
          .map((row: any) => (Array.isArray(row.profiles) ? row.profiles[0] : row.profiles))
          .filter(Boolean);
        setFollowingList(list);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, userId]);

  if (!isOpen) return null;

  const handleUnfollow = async (target: { id: string; username: string }) => {
    const ok = await toggleFollow(target);
    if (ok) {
      setFollowingList((prev) => prev.filter((item) => item.id !== target.id));
      onUnfollowed?.();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm bg-[#262626] border border-neutral-700 rounded-2xl p-5 shadow-2xl text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <h3 className="font-semibold text-sm">Following ({followingList.length})</h3>
          <button
            onClick={onClose}
            aria-label="Close following list"
            className="p-1 rounded-full text-neutral-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="py-3">
          {loading ? (
            <div className="py-6 text-center text-neutral-400 text-xs">Loading...</div>
          ) : followingList.length === 0 ? (
            <div className="py-6 text-center text-neutral-400 text-xs">
              <p>You aren&apos;t following anyone yet. Discover creators from the home feed or search!</p>
            </div>
          ) : (
            <div className="space-y-3 max-h-60 overflow-y-auto no-scrollbar">
              {followingList.map((person) => (
                <div key={person.id} className="flex items-center justify-between py-1">
                  <Link
                    href={`/profile/${person.username}`}
                    onClick={onClose}
                    className="flex items-center gap-3 min-w-0"
                  >
                    <div className="relative w-9 h-9 rounded-full bg-neutral-800 overflow-hidden flex items-center justify-center text-xs font-semibold text-white uppercase ring-1 ring-neutral-700 shrink-0">
                      {person.avatar_url ? (
                        <Image src={person.avatar_url} alt={person.username} fill className="object-cover" />
                      ) : (
                        person.username[0]?.toUpperCase() || 'U'
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-xs text-white truncate">@{person.username}</p>
                      <p className="text-[10px] text-neutral-400 truncate">{person.full_name}</p>
                    </div>
                  </Link>
                  <button
                    onClick={() => handleUnfollow(person)}
                    className="text-xs font-semibold px-2.5 py-1 bg-neutral-700 hover:bg-neutral-600 text-white rounded-lg cursor-pointer shrink-0"
                  >
                    Unfollow
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
