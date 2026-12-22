'use client';
import { useEffect, useState, useCallback } from 'react';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';

export function useProfileStats(id?: string) {
  const [stats, set] = useState<{id:string; followers:number | undefined; following:number | undefined; photos:number | undefined}>({id:'', followers:undefined, following:undefined, photos:undefined});
  const [revision, bump] = useState(0);
  const refreshStats = useCallback(() => bump(n => n + 1), []);
  useEffect(() => {
    if (!id || !isSupabaseConfigured()) return;
    let active = true;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 12000);
    Promise.all([
      supabase.from('follows').select('following_id',{head:true,count:'exact'}).eq('following_id',id).abortSignal(controller.signal),
      supabase.from('follows').select('follower_id',{head:true,count:'exact'}).eq('follower_id',id).abortSignal(controller.signal),
      supabase.from('posts').select('id,post_media!inner(media_type)',{head:true,count:'exact'}).eq('user_id',id).eq('post_media.media_type','image').abortSignal(controller.signal)
    ]).then(([a,b,c]) => {
      if (!active) return;
      set(prev => ({id, followers:a.count ?? (prev.id===id ? prev.followers : undefined),
        following:b.count ?? (prev.id===id ? prev.following : undefined),
        photos:c.count ?? (prev.id===id ? prev.photos : undefined)}));
    }).catch(() => {}).finally(() => window.clearTimeout(timeout));
    return () => {active=false;window.clearTimeout(timeout);controller.abort();};
  },[id,revision]);

  useEffect(() => {
    if (!id || !isSupabaseConfigured()) return;
    let timer: number | undefined;
    const schedule = () => {
      if (document.hidden || timer !== undefined) return;
      timer = window.setTimeout(() => { timer=undefined; refreshStats(); },900);
    };
    const channel = supabase.channel('profile-stats-'+id);
    for (const table of ['follows','posts','post_media']) {
      channel.on('postgres_changes',{event:'*',schema:'public',table},event=>{
        const row = event.new as Record<string,unknown>;
        if (event.eventType==='DELETE' || table==='post_media' ||
            [row.follower_id,row.following_id,row.user_id].includes(id)) schedule();
      });
    }
    channel.subscribe(status=>{if(status==='SUBSCRIBED')schedule()});
    document.addEventListener('visibilitychange',schedule);
    window.addEventListener('online',schedule);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange',schedule);
      window.removeEventListener('online',schedule);
      void supabase.removeChannel(channel);
    };
  },[id,refreshStats]);
  return {liveFollowersCount:stats.id===id?stats.followers ?? 0:0,liveFollowingCount:stats.id===id?stats.following ?? 0:0,
    followersKnown:stats.id===id && stats.followers !== undefined, followingKnown:stats.id===id && stats.following !== undefined,
    photoCount:stats.id===id?stats.photos:undefined,refreshStats};
}
