'use client';

import { VerifiedBadge } from '@/components/common/VerifiedBadge';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { X, Heart, Swords } from 'lucide-react';
import { friendBattlesEnabled, type FriendBattle } from '@/lib/friendBattles';
import { useAuth } from '@/context/AuthContext';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';

interface NotificationItem {
  id: string;
  user: string;
  isVerified?: boolean;
  avatar: string;
  action: string;
  time: string;
  post?: string;
  isFollow?: boolean;
}

interface NotificationsModalProps {
  onUnread: (n:number)=>void;
  onBattlePending: (n:number)=>void;
  isOpen: boolean;
  onClose: () => void;
}

export function NotificationsModal({ isOpen, onClose, onUnread, onBattlePending }: NotificationsModalProps) {
  const { user } = useAuth();
  const [failed, setFailed] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [battleInvites, setBattleInvites] = useState<FriendBattle[]>([]);
  const [battleInboxFailed, setBattleInboxFailed] = useState(false);

  const [busy,setBusy] = useState(true);
  const viewer=user?.id;
  useEffect(() => {
    setNotifications([]);
    setBusy(true);
    if (!viewer || !isSupabaseConfigured()) { onUnread(0); return; }
    let active=true, request=0;
    let pending=false;
    async function updateUnread(viewer:string, version:number) {
      const {count,error}=await supabase.from('notifications').select('id',{count:'exact',head:true}).eq('user_id',viewer).eq('type','follow').eq('is_read',false);
      if(error) throw error;
      if(active && request===version) onUnread(count ?? 0);
    }
    async function refresh(viewer:string) {
      const version=++request;
      if (!isOpen) {
        await updateUnread(viewer,version);
        return;
      }
      const events=await supabase.from('notifications').select('id,actor_id,type,created_at,post_id,is_read')
        .eq('user_id',viewer).eq('type','follow').order('created_at',{ascending:false}).limit(50);
      if (!active || version!==request) return;
      if(events.error) throw events.error;
      const activity=events.data ?? [];
      if(!activity.length){ setNotifications([]); setFailed(false); setBusy(false); onUnread(0); return; }
      const ids = [...new Set(activity.map(item => item.actor_id))];
      const profiles = await supabase.from('profiles').select('id, username, avatar_url, is_verified').in('id', ids);
      if (!active || request !== version) return;
      if(profiles.error) throw profiles.error;
      setFailed(false); setBusy(false);
      const byId = new Map(profiles.data?.map(profile => [profile.id, profile]));
      setNotifications(activity.flatMap(item => {
        const actor = byId.get(item.actor_id);
        if (!actor) return [];
        return [{
          id: item.id,
          user: actor.username,
          isVerified: actor.is_verified === true,
          post:item.post_id, avatar: actor.avatar_url || '/avatar-default.svg',
          action: 'started following you.',
          time: new Date(item.created_at).toLocaleString(),
        }];
      }));
      const idsRead=activity.filter(x=>!x.is_read && byId.has(x.actor_id)).map(x=>x.id);
      if(idsRead.length && !document.hidden){
        const result=await supabase.from('notifications').update({is_read:true}).eq('user_id',viewer).in('id',idsRead);
        if(result.error) throw result.error;
      }
      if(active && request===version) await updateUnread(viewer,version);
    }

    const update = () => {
      if (document.hidden || pending || !active) return;
      pending=true;
      void refresh(viewer).catch(() => {
        if (active) {setBusy(false);setFailed(true);}
      }).finally(()=>{pending=false;});
    };
    setFailed(false);
    update();
    const timer = window.setInterval(update, 60000);
    document.addEventListener('visibilitychange',update);
    const channel = supabase.channel('activity-' + viewer)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: 'user_id=eq.' + viewer }, update)
      .subscribe(state=>{if(state==='SUBSCRIBED') update()});
    return () => {
      document.removeEventListener('visibilitychange',update);
      active = false;
      window.clearInterval(timer);
      void supabase.removeChannel(channel);
    };
  }, [viewer, isOpen, onUnread]);

  useEffect(() => {
    setBattleInvites([]);
    setBattleInboxFailed(false);
    onBattlePending(0);
    if (!viewer || !friendBattlesEnabled || !isSupabaseConfigured()) return;
    let active = true;
    let pending = false;
    let current: AbortController | undefined;
    const refresh = async () => {
      if (!active || pending || document.hidden) return;
      pending = true;
      const controller = new AbortController();
      current = controller;
      const timeout = window.setTimeout(() => controller.abort(), 10_000);
      try {
        const { data, error } = await supabase.rpc('photogram_battle_pending_invites').abortSignal(controller.signal);
        if (!active) return;
        if (error || !Array.isArray(data)) throw new Error('Battle inbox unavailable');
        const invites = (data as FriendBattle[]).filter(invite => invite.status === 'pending' && invite.opponent.id === viewer);
        setBattleInboxFailed(false);
        setBattleInvites(invites);
        onBattlePending(invites.length);
      } catch { if (active) setBattleInboxFailed(true); }
      finally { window.clearTimeout(timeout); pending = false; current = undefined; }
    };
    void refresh();
    // Keep an open inbox responsive. Spread background badge reads across clients.
    const pollMs = isOpen ? 6_000 : 20_000 + Math.floor(Math.random() * 5_000);
    const timer = window.setInterval(refresh, pollMs);
    window.addEventListener('online', refresh);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    window.addEventListener('photogram-battle-activity', refresh);
    return () => {
      active = false;
      current?.abort();
      window.clearInterval(timer);
      window.removeEventListener('online', refresh);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('photogram-battle-activity', refresh);
    };
  }, [viewer, isOpen, onBattlePending]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-end sm:justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-sm animate-in fade-in select-none"
      onClick={onClose}
    >
      <div
        role="dialog" aria-label="Notifications" aria-modal="true" className="pg-notification-sheet pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] w-full sm:max-w-md h-full sm:h-[80vh] bg-[#121212] border-l sm:border border-[#262626] sm:rounded-2xl shadow-2xl flex flex-col text-white overflow-hidden"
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

        <Link href="/announcements" onClick={onClose} className="block border-b border-white/10 px-5 py-3 text-sm font-semibold text-sky-400">Official announcements &amp; app updates →</Link>
        {battleInboxFailed && <p role="status" className="border-b border-white/10 px-5 py-3 text-sm">Battle invites could not load. <button type="button" className="underline" onClick={() => window.dispatchEvent(new Event('photogram-battle-activity'))}>Retry Battle invites</button></p>}
        {battleInvites.length > 0 && <section aria-label="Battle invitations" className="max-h-[40vh] shrink-0 overflow-y-auto border-b border-white/10 p-3">
          <h4 className="mb-1 px-2 text-xs font-bold uppercase tracking-wide text-emerald-200">Battle invitations</h4>
          {battleInvites.map(invite => <Link key={invite.id} href={`/battle?match=${encodeURIComponent(invite.id)}`} onClick={onClose} className="flex min-h-11 items-center gap-3 rounded-xl px-2 py-2 text-sm text-white hover:bg-white/10">
            <Swords size={18} aria-hidden="true" className="shrink-0 text-emerald-300" />
            <span><span className="font-semibold">@{invite.challenger.username}</span> challenged you to {invite.visibility === 'public' ? 'a public 1v1 Battle' : 'a private 1v1 Battle'}. Review the invitation.</span>
            <span aria-hidden="true" className="ml-auto text-emerald-300">→</span>
          </Link>)}
        </section>}
        {failed && <p role="status" className="p-3 text-sm">Some activity could not load. Retrying…</p>}
        {busy ? <p role="status" className="p-5">Loading activity…</p> : notifications.length > 0 ? (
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
                  <div className="text-sm leading-snug">
                    <Link href={'/profile/' + encodeURIComponent(item.user)} onClick={onClose} className="font-semibold hover:underline">
                      {item.user} {item.isVerified === true && <VerifiedBadge small />}
                    </Link>{' '}
                    <span className="text-neutral-300">
                      {item.action}
                    </span>
                    <span className="block text-xs text-neutral-400 mt-1 font-medium">{item.time}</span>
                  </div>
                </div>

                {item.post && <a href={'/#'+item.post} onClick={onClose} className="text-sm text-sky-400 px-2 py-3">View</a>}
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
              New followers, likes and comments will appear here.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export default NotificationsModal;
