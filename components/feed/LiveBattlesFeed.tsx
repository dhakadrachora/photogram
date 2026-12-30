'use client';

import { BattleCountdown } from '@/components/battle/FairBattleVoting';
import ShareMatchLink from '@/components/battle/ShareMatchLink';
import Link from 'next/link';
import { ArrowUpRight, Swords } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { battleAvatar, friendBattlesEnabled, type BattleProfile, type FriendBattle } from '@/lib/friendBattles';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

const validId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const cardLimit = 4;
const pollMs = 12_000;
const deadline = (battle: FriendBattle) => Date.parse(battle.ends_at ?? '');
function showable(battle: FriendBattle, now: number) {
  return battle?.status === 'active' && battle.visibility === 'public' && validId.test(battle.id)
    && deadline(battle) > now
    && typeof battle.challenger?.username === 'string' && !!battle.challenger.username
    && typeof battle.opponent?.username === 'string' && !!battle.opponent.username;
}

function Player({ player, priority }: { player: BattleProfile; priority: boolean }) {
  return <Link href={`/profile/${encodeURIComponent(player.username)}`} prefetch={false} aria-label={`View profile @${player.username}`} className="flex min-w-0 flex-col items-center gap-1 rounded-2xl bg-neutral-50 px-2 py-3 text-center focus-visible:outline-2 hover:underline">
    {/* The photo is public to members for this battle, not a private attachment. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={battleAvatar(player.avatar_url)} decoding="async" width={240} height={240} loading={priority ? "eager" : "lazy"} referrerPolicy="no-referrer"
      className="aspect-square w-full max-w-48 shrink-0 rounded-2xl bg-neutral-100 object-cover" alt=""
      onError={e => { if (!e.currentTarget.src.endsWith('/avatar-default.svg')) e.currentTarget.src = '/avatar-default.svg'; }} />
    <span className="w-full truncate text-sm font-semibold text-neutral-950">{player.full_name?.trim() || player.username}</span>
    <span className="w-full truncate text-xs text-neutral-600 underline underline-offset-2">@{player.username}</span>
  </Link>;
}

function MemberLiveBattlesFeed({ viewerId }: { viewerId: string }) {
  const [battles, setBattles] = useState<FriendBattle[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let stopped = false;
    let inFlight: AbortController | undefined;
    let expiryTimer: number | undefined;
    const prune = () => {
      const now = Date.now();
      setBattles(rows => rows.every(row => showable(row, now)) ? rows : rows.filter(row => showable(row, now)));
    };
    const load = async () => {
      if (!stopped) prune();
      if (stopped || document.hidden || inFlight) return;
      const controller = new AbortController();
      inFlight = controller;
      const timeout = window.setTimeout(() => controller.abort(), 8_000);
      try {
        const { data, error } = await supabase.rpc('photogram_battle_live_feed', { p_limit: cardLimit }).abortSignal(controller.signal);
        if (stopped) return;
        if(error || !Array.isArray(data)) throw new Error('Live Battles unavailable');
        window.clearTimeout(expiryTimer);
        const now = Date.now();
        const live = (data as FriendBattle[]).filter(row => showable(row, now)).slice(0, cardLimit);
        setFailed(false);
        setBattles(live);
        setLoaded(true);
        if (live.length) {
          const next = Math.min(...live.map(deadline));
          expiryTimer = window.setTimeout(() => {
            void load();
          }, Math.max(0, next - now + 15));
        }
      } catch {
        if (!stopped) { setLoaded(true); setFailed(true); setBattles(rows=>rows.filter(row=>showable(row,Date.now()))); }
      } finally {
        window.clearTimeout(timeout);
        if (inFlight === controller) inFlight = undefined;
      }
    };
    void load();
    const poll = window.setInterval(() => void load(), pollMs);
    const refresh = () => {
      if (document.hidden) return;
      void load();
    };
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    window.addEventListener('online', refresh);
    window.addEventListener('photogram-battle-activity', refresh);
    return () => {
      stopped = true;
      inFlight?.abort();
      window.clearInterval(poll);
      window.clearTimeout(expiryTimer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('online', refresh);
      window.removeEventListener('photogram-battle-activity', refresh);
    };
  }, [viewerId]);

  if (!loaded) return <section className="pg-battle-panel rounded-2xl border border-neutral-200 bg-white p-4" aria-busy="true"><h2 className="font-bold">Live Battles</h2><div className="mt-3 h-16 animate-pulse rounded-xl bg-neutral-100" role="status" aria-label="Loading live Battles" /></section>;
  if (!battles.length) return <section className="pg-battle-panel pg-premium-card rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="flex items-center gap-2 font-bold"><Swords size={18} aria-hidden="true"/> Live Battles</h2><span className="pg-premium-live-state">{failed?'Reconnecting':'No live matches'}</span></div><div className="pg-premium-empty mt-4"><span className="pg-premium-icon" aria-hidden="true"><Swords size={25}/></span><div className="min-w-0 flex-1"><h3 className="font-bold">{failed?'Reconnecting to the arena':'Be the first to challenge a friend'}</h3><p className="mt-1 text-sm text-neutral-600">{failed?'Could not load live Battles. Retrying shortly…':'No live Battles are showing right now.'}</p></div><Link href="/battle" className="pg-secondary-action shrink-0">Open Battle Arena <ArrowUpRight size={15} aria-hidden="true"/></Link></div></section>;
  return <section aria-label="Live Battles" className="mb-4 space-y-2">
    <div className="flex items-center justify-between gap-2">
      <h2 className="flex items-center gap-2 text-base font-bold text-neutral-950"><Swords size={18} aria-hidden="true" /> Live Battles</h2>
      <Link href="/battle?tab=live#battle-list" className="pg-text-action">See all <ArrowUpRight size={15} aria-hidden="true" /></Link>
    </div>
    {failed && <p role="status" className="text-sm text-neutral-600">Reconnecting. These matches may have changed.</p>}
    {battles.map((battle,index) => <article key={battle.id} data-live-battle-id={battle.id}
      className="pg-battle-match space-y-3 rounded-2xl border border-neutral-200 bg-white p-3 shadow-sm sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="rounded-full bg-neutral-950 px-2.5 py-1 text-xs font-bold text-white pg-live-battle-label">{failed ? 'Last seen live' : 'Voting open'}</span>
        <BattleCountdown endsAt={battle.ends_at!} />
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
        <Player priority={index===0} player={battle.challenger} />
        <span className="text-xs font-bold text-neutral-500">VS</span>
        <Player priority={index===0} player={battle.opponent} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
      <Link prefetch={false} href={`/battle?match=${encodeURIComponent(battle.id)}`} className="pg-primary-action flex-1">
        {!failed && battle.can_vote && !battle.my_vote ? 'View & vote' : 'View Battle'} <ArrowUpRight size={15} aria-hidden="true" />
      </Link>
      <ShareMatchLink matchId={battle.id} />
      </div>
    </article>)}
  </section>;
}

export default function LiveBattlesFeed() {
  const { user } = useAuth();
  if (!friendBattlesEnabled || !isSupabaseConfigured() || !user?.id) return null;
  return <MemberLiveBattlesFeed key={user.id} viewerId={user.id} />;
}
