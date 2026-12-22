'use client';

import { VerifiedBadge } from '@/components/common/VerifiedBadge';

import { QRCodeSVG } from 'qrcode.react';
import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Check, Link as LinkIcon, X } from 'lucide-react';
import { Profile } from '@/lib/types';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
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
              src={user?.avatar_url || '/avatar-default.svg'}
              alt={user?.username || 'User'}
              fill
              sizes="64px"
              className="object-cover"
            />
          </div>

          <h4 className="font-bold text-base text-neutral-900">@{user?.username} {user?.is_verified === true && <VerifiedBadge small />}</h4>
          <p className="text-xs text-neutral-500 mb-5">{user?.full_name}</p>

          {user?.username && (
            <QRCodeSVG
              title={`Open @${user.username} on Photogram`}
              value={new URL('/profile/' + encodeURIComponent(user.username), window.location.origin).href}
              size={208} level="M" marginSize={4}
              className="max-w-full h-auto"
            />
          )}

          <p className="text-[11px] text-neutral-500 text-center mt-4">
            Scan to view @{user?.username} on Photogram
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
  mode?: 'followers' | 'following';
}

export function FollowingListModal({
  isOpen,
  onClose,
  userId,
  onUnfollowed,
  mode = 'following',
}: FollowingListModalProps) {
  const { user } = useAuth();
  const { toggleFollow } = usePosts();
  const canUnfollow = mode === 'following' && user?.id === userId;
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [pending, setPending] = useState<string | null>(null);
  const [followingList, setFollowingList] = useState<Array<{ id: string; username: string; full_name: string; avatar_url: string; is_verified?: boolean }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isOpen) return;
    if (!userId || !isSupabaseConfigured()) { setFailed(true); setLoading(false); return; }
    let active = true;
    const controller = new AbortController();
    setFollowingList([]);
    setFailed(false);
    setLoading(true);

    Promise.resolve(
      supabase
        .from('follows')
        .select(mode === 'followers' ? 'follower_id, profiles!follows_follower_id_fkey(id, username, full_name, avatar_url, is_verified)' : 'following_id, profiles!follows_following_id_fkey(id, username, full_name, avatar_url, is_verified)')
        .eq(mode === 'followers' ? 'following_id' : 'follower_id', userId)
        .abortSignal(controller.signal)
    )
      .then(({ data, error }) => {
        if (!active) return;
        if (error) { setFailed(true); return; }
        const list = (data || [])
          .map((row: any) => (Array.isArray(row.profiles) ? row.profiles[0] : row.profiles))
          .filter(Boolean);
        setFollowingList(list);
      })
      .catch(() => { if (active) setFailed(true); })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [isOpen, userId, mode, retry]);

  if (!isOpen) return null;

  const handleUnfollow = async (target: { id: string; username: string }) => {
    if (!canUnfollow || pending) return;
    setPending(target.id);
    try {
      const ok = await toggleFollow(target);
      if (ok) {
        setFollowingList((prev) => prev.filter((item) => item.id !== target.id));
        onUnfollowed?.();
      } else { setFailed(true); }
    } finally { setPending(null); }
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
          <h3 className="font-semibold text-sm">{mode === 'followers' ? 'Followers' : 'Following'}{!loading && !failed ? ` (${followingList.length})` : ''}</h3>
          <button
            onClick={onClose}
            aria-label="Close people list"
            className="p-1 rounded-full text-neutral-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="py-3">
          {loading ? (
            <div className="py-6 text-center text-neutral-400 text-xs">Loading...</div>
          ) : failed ? (
            <div className="py-5 text-center text-xs" role="status">Could not load or update the list. <button className="text-sky-300 underline" onClick={() => setRetry(n => n + 1)}>Retry</button></div>
          ) : followingList.length === 0 ? (
            <div className="py-6 text-center text-neutral-400 text-xs">
              <p>{mode === 'followers' ? 'No followers yet.' : 'No following accounts yet.'}</p>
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
                        <Image src={person.avatar_url} alt={person.username} fill sizes="36px" className="object-cover" />
                      ) : (
                        person.username[0]?.toUpperCase() || 'U'
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="flex min-w-0 items-center gap-1 font-semibold text-xs text-white"><span className="truncate">@{person.username}</span>{person.is_verified === true && <VerifiedBadge small />}</p>
                      <p className="text-[10px] text-neutral-400 truncate">{person.full_name}</p>
                    </div>
                  </Link>
                  {canUnfollow && <button
                    disabled={pending !== null}
                    onClick={() => handleUnfollow(person)}
                    className="text-xs font-semibold px-2.5 py-1 bg-neutral-700 hover:bg-neutral-600 text-white rounded-lg cursor-pointer shrink-0"
                  >
                    {pending === person.id ? 'Updating…' : 'Unfollow'}
                  </button>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
