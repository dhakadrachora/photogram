'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { X, Heart } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';

interface NotificationItem {
  id: string;
  user: string;
  avatar: string;
  action: string;
  time: string;
  media?: string;
  isFollow?: boolean;
}

interface NotificationsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function NotificationsModal({ isOpen, onClose }: NotificationsModalProps) {
  const { user } = useAuth();
  const [failed, setFailed] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  useEffect(() => {
    setNotifications([]);
    if (!isOpen || !user || !isSupabaseConfigured()) return;
    let active = true;
    let request = 0;

    async function refresh(viewer: string) {
      const version = ++request;
      const [events, follows] = await Promise.all([
        supabase.from('notifications').select('id, actor_id, type, created_at')
          .eq('user_id', viewer).in('type', ['like', 'comment'])
          .order('created_at', { ascending: false }).limit(30),
        supabase.from('follows').select('follower_id, created_at')
          .eq('following_id', viewer).order('created_at', { ascending: false }).limit(30),
      ]);
      if (!active || request !== version) return;
      if (events.error && follows.error) {
        setFailed(true);
        return;
      }
      const activity = [
        ...(events.data ?? []),
        ...(follows.data ?? []).map(row => ({
          id: 'follow-' + row.follower_id,
          actor_id: row.follower_id,
          type: 'follow',
          created_at: row.created_at,
        })),
      ].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)).slice(0, 30);
      if (!activity.length) {
        setFailed(Boolean(events.error || follows.error));
        setNotifications([]);
        return;
      }
      const ids = [...new Set(activity.map(item => item.actor_id))];
      const profiles = await supabase.from('profiles').select('id, username, avatar_url').in('id', ids);
      if (!active || request !== version) return;
      setFailed(Boolean(events.error || follows.error || profiles.error));
      const byId = new Map(profiles.data?.map(profile => [profile.id, profile]));
      setNotifications(activity.flatMap(item => {
        const actor = byId.get(item.actor_id);
        if (!actor) return [];
        return [{
          id: item.id,
          user: actor.username,
          avatar: actor.avatar_url || '/icon.png',
          action: item.type === 'like' ? 'liked your photo.' :
            item.type === 'comment' ? 'commented on your post.' : 'started following you.',
          time: new Date(item.created_at).toLocaleString(),
        }];
      }));
    }

    const update = () => void refresh(user.id).catch(() => {
      if (active) setFailed(true);
    });
    setFailed(false);
    update();
    const timer = window.setInterval(update, 30000);
    const channel = supabase.channel('activity-' + user.id)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: 'user_id=eq.' + user.id }, update)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'follows', filter: 'following_id=eq.' + user.id }, update)
      .subscribe();
    return () => {
      active = false;
      window.clearInterval(timer);
      void supabase.removeChannel(channel);
    };
  }, [user, isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-end sm:justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-sm animate-in fade-in select-none"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md h-full sm:h-[80vh] bg-[#121212] border-l sm:border border-[#262626] sm:rounded-2xl shadow-2xl flex flex-col text-white overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Heart className="w-5 h-5 text-rose-500 fill-rose-500" />
            <h3 className="font-semibold text-base">Notifications</h3>
          </div>
          <button
            onClick={onClose}
            aria-label="Close notifications"
            className="p-1 rounded-full text-neutral-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {failed && <p role="status" className="p-3 text-sm">Some activity could not load. Retrying…</p>}
        {notifications.length > 0 ? (
          <div className="flex-1 overflow-y-auto divide-y divide-white/5 p-2">
            <div className="px-3 py-2 text-xs font-semibold text-neutral-400 uppercase tracking-wider">
              Recent
            </div>
            {notifications.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between p-3 rounded-xl hover:bg-white/5 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="relative w-11 h-11 rounded-full overflow-hidden bg-neutral-800 flex-shrink-0">
                    <Image src={item.avatar} alt={item.user} fill className="object-cover" />
                  </div>
                  <div className="text-xs leading-snug">
                    <Link href={'/profile/' + encodeURIComponent(item.user)} onClick={onClose} className="font-semibold hover:underline">
                      {item.user}
                    </Link>{' '}
                    <span className="text-neutral-300">
                      {item.action}
                    </span>
                    <span className="text-neutral-500 ml-1.5 font-medium">{item.time}</span>
                  </div>
                </div>

                {item.media && (
                  <div className="relative w-10 h-10 rounded-lg overflow-hidden flex-shrink-0 border border-white/10">
                    <Image src={item.media} alt="thumbnail" fill className="object-cover" />
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          /* Official 1:1 Instagram Empty Notifications Screen */
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-neutral-400">
            <div className="w-16 h-16 rounded-full border border-neutral-700 flex items-center justify-center mb-3 text-neutral-400">
              <Heart className="w-8 h-8 stroke-[1.5]" />
            </div>
            <p className="text-sm font-semibold text-white">Your activity</p>
            <p className="text-xs text-neutral-500 mt-1 max-w-[260px] leading-relaxed">
              When someone likes or comments on one of your photos, you&apos;ll see it here.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export default NotificationsModal;
