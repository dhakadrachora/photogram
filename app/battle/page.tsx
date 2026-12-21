'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import WorldChat from '@/components/world/WorldChat';
import { ArrowUpRight, Clock3, Globe2, Link2, LockKeyhole, RefreshCw, Swords } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { battleAvatar, type BattleProfile, type FriendBattle } from '@/lib/friendBattles';

const filters = [
  { value: 'all', label: 'All battles' },
  { value: 'pending', label: 'Invites' },
  { value: 'active', label: 'Live' },
  { value: 'ended', label: 'Past' },
] as const;

const button = 'min-h-11 rounded-xl border border-emerald-900/15 px-4 py-2 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:opacity-50';
const primary = 'min-h-11 rounded-xl bg-emerald-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:opacity-50';

function Player({ person, count, side }: { person: BattleProfile; count?: number; side: 'left' | 'right' }) {
  return <div className={`flex min-w-0 flex-1 flex-col items-center gap-2 rounded-2xl px-2 py-4 text-center ${side === 'left' ? 'bg-emerald-50/90' : 'bg-indigo-50/90'}`}>
    {/* The avatar URL comes from the participant's existing profile, not from an invite payload. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img width={64} height={64} className="size-16 rounded-full bg-white object-cover shadow-sm ring-2 ring-white" src={battleAvatar(person.avatar_url)} referrerPolicy="no-referrer" alt="" onError={e => { if (!e.currentTarget.src.endsWith('/avatar-default.svg')) e.currentTarget.src = '/avatar-default.svg'; }} />
    <span className="w-full truncate text-sm font-bold">{person.full_name?.trim() || person.username}</span>
    <span className="w-full truncate text-xs text-neutral-600">@{person.username}</span>
    {count !== undefined && <span className="mt-1 rounded-full bg-white px-3 py-1 text-xs font-bold tabular-nums shadow-sm">{count} {count === 1 ? 'vote' : 'votes'}</span>}
  </div>;
}

const battlePageSize = 25;
type BattleCursor = { created_at: string; id: string };
type BattlePage = { items: FriendBattle[]; has_more: boolean };

async function readBattlePage(cursor?: BattleCursor) {
  const response = await supabase.rpc('photogram_battle_page', {
    p_before: cursor?.created_at ?? null,
    p_before_id: cursor?.id ?? null,
    p_page_size: battlePageSize,
  });
  const data = response.data as BattlePage | null;
  if (response.error || !data || !Array.isArray(data.items) || typeof data.has_more !== 'boolean') throw new Error('Battle page unavailable');
  return data;
}

const matchIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function BattleHub({ preferred, matchId }: { preferred: string; matchId: string }) {
  const [battles, setBattles] = useState<FriendBattle[] | null>(null);
  const [filter, setFilter] = useState<(typeof filters)[number]['value']>('all');
  const [focusFound, setFocusFound] = useState<boolean | null>(null);
  const [linkReady, setLinkReady] = useState<FriendBattle | null>(null);
  const [copiedMatch, setCopiedMatch] = useState('');
  const [friends, setFriends] = useState<BattleProfile[]>([]);
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [moreAvailable, setMoreAvailable] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [pageError, setPageError] = useState('');
  const cursor = useRef<BattleCursor | undefined>(undefined);
  const hasOlderPages = useRef(false);

  const working = useRef(false);
  const requestId = useRef(0);
  const cancelRefresh = useCallback(() => { ++requestId.current; }, []);

  const refresh = useCallback(async (quiet = false) => {
    const request = ++requestId.current;
    if (!quiet) { setLoading(true); setError(''); setPageError(''); }
    try {
      const [matches, targets, focus] = await Promise.all([
        readBattlePage(),
        supabase.rpc('photogram_battle_friends'),
        matchId ? supabase.rpc('photogram_battle_get', { p_battle: matchId }) : Promise.resolve(null),
      ]);
      if (request !== requestId.current) return;
      if (targets.error || focus?.error) throw new Error('Read failed');
      const rows = matches.items;
      cursor.current = rows.at(-1);
      hasOlderPages.current = false;
      setMoreAvailable(matches.has_more && !!cursor.current);
      const focused: FriendBattle | null = focus?.data ?? null;
      setFocusFound(!!focused);
      setBattles(focused ? [focused, ...rows.filter(row => row.id !== focused.id)] : rows);
      setFriends(Array.isArray(targets.data) ? targets.data : []);
    } catch {
      if (!quiet && request === requestId.current) setError('Could not load Friend Battles. Tap Refresh to try again.');
    } finally {
      if (request === requestId.current) setLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    void refresh();
    // An older page stays put while reading. Returning from a hidden tab
    // revalidates visibility and restarts from the newest matches.
    const onVisible = () => { if (document.visibilityState === 'visible' && !working.current) void refresh(true); };
    const timer = window.setInterval(() => { if (!hasOlderPages.current) onVisible(); }, 15_000);
    document.addEventListener('visibilitychange', onVisible);
    return () => { cancelRefresh(); window.clearInterval(timer); document.removeEventListener('visibilitychange', onVisible); };
  }, [refresh, cancelRefresh]);

  const candidate = draft ?? preferred;
  const selected = friends.some(friend => friend.id === candidate) ? candidate : '';
  const visible = battles?.filter(match => filter === 'all' || (filter === 'ended' ? !['pending', 'active'].includes(match.status) : match.status === filter));

  async function loadOlder() {
    const before = cursor.current;
    if (!moreAvailable || !before || working.current || loading) return;
    working.current = true;
    const request = ++requestId.current;
    setLoadingMore(true);
    setPageError('');
    try {
      const page = await readBattlePage(before);
      if (request !== requestId.current) return;
      const last = page.items.at(-1);
      if (last) cursor.current = last;
      hasOlderPages.current = true;
      setMoreAvailable(page.has_more && !!last);
      setBattles(current => {
        const seen = new Set(current?.map(row => row.id) ?? []);
        return [...(current ?? []), ...page.items.filter(row => !seen.has(row.id))];
      });
    } catch {
      if (request === requestId.current) setPageError('Could not load older battles. Try again.');
    } finally {
      working.current = false;
      if (request === requestId.current) setLoadingMore(false);
    }
  }

  async function run(action: 'invite' | 'respond' | 'vote' | 'cancel', id: string, choice?: boolean | string) {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const reply = action === 'invite'
        ? await supabase.rpc('photogram_battle_invite', { p_friend: id })
        : action === 'respond'
          ? await supabase.rpc('photogram_battle_respond', { p_battle: id, p_accept: choice })
          : action === 'cancel'
            ? await supabase.rpc('photogram_battle_cancel', { p_battle: id })
            : await supabase.rpc('photogram_battle_vote', { p_battle: id, p_player: choice });
      if (reply.error) throw new Error('Battle action failed');
      if (action === 'invite') setDraft('');
      setNotice(action === 'invite' ? 'Battle invite sent.' : action === 'cancel' ? 'Invite withdrawn.' : action === 'vote' ? 'Vote recorded.' : choice ? 'Battle accepted.' : 'Invite declined.');
      if (action !== 'vote') window.dispatchEvent(new Event('photogram-battle-activity'));

      await refresh();
    } catch {
      setError('Could not complete that action. Refresh to check the latest status before retrying.');
    } finally {
      working.current = false;
      setBusy(false);
    }
  }

  async function copyMatch(match: FriendBattle) {
    const url = new URL('/battle', window.location.origin);
    url.searchParams.set('match', match.id);
    try {
      await navigator.clipboard.writeText(url.toString());
      setCopiedMatch(match.id);
      setLinkReady(null);
    } catch {
      setCopiedMatch('');
      setLinkReady(match);
    }
  }

  return <div className="mx-auto max-w-2xl space-y-4 px-3 pb-28 pt-5 sm:px-5">
    <header className="overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-950 via-teal-950 to-slate-950 p-5 text-white shadow-md sm:p-7">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.14em] text-emerald-200"><Swords size={17} aria-hidden="true" /> Photogram 1v1</p>
        <span className="inline-flex items-center gap-1 rounded-full border border-white/20 px-2 py-1 text-xs text-emerald-100"><LockKeyhole size={12} aria-hidden="true" /> Private</span>
      </div>
      <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">Friend Battles</h1>
      <p className="mt-2 max-w-prose text-sm leading-relaxed text-emerald-100">Invite a mutual friend. When they accept, both profile photos appear and shared mutual friends have 24 hours to vote.</p>
      <a href="#world-chat" className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-sm font-semibold text-white hover:bg-white/20"><Globe2 size={16} aria-hidden="true" /> Jump to World Chat <ArrowUpRight size={14} aria-hidden="true" /></a>
    </header>

    <section className="space-y-3 rounded-2xl border border-neutral-200 bg-white p-4 text-neutral-900" aria-labelledby="challenge-friend">
      <h2 id="challenge-friend" className="text-lg font-bold">Challenge a friend</h2>
      <form className="flex flex-col gap-2 sm:flex-row sm:items-end" onSubmit={e => { e.preventDefault(); if (selected) void run('invite', selected); }}>
        <div className="min-w-0 flex-1">
          <label htmlFor="battle-friend" className="block text-sm font-medium">Mutual friend</label>
          <select id="battle-friend" className="mt-1 min-h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm" value={selected} disabled={busy || !friends.length} onChange={e => setDraft(e.target.value)}>
            <option value="">{battles === null ? 'Loading friends…' : friends.length ? 'Choose a friend' : 'No mutual friends yet'}</option>
            {friends.map(friend => <option key={friend.id} value={friend.id}>@{friend.username}</option>)}
          </select>
        </div>
        <button className={primary} disabled={!selected || busy} type="submit">Send Battle invite</button>
      </form>
      {battles !== null && !friends.length && <p className="text-sm text-neutral-600">Follow each other on Photogram to challenge one another.</p>}
      <div role="status" aria-live="polite">{notice && <p className="text-sm font-semibold text-emerald-800">{notice}</p>}</div>
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
    </section>

    <section aria-labelledby="battle-list">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 id="battle-list" className="text-lg font-bold text-neutral-900">Invites and matches</h2>
        <button type="button" onClick={() => void refresh()} disabled={loading || busy || loadingMore} className={button}><RefreshCw size={14} aria-hidden="true" className="mr-1 inline" /> Refresh</button>
      </div>
      <div className="mb-3 grid grid-cols-4 gap-1 rounded-2xl border border-neutral-200 bg-neutral-100 p-1" role="group" aria-label="Filter battles">
        {filters.map(option => <button key={option.value} type="button" aria-pressed={filter === option.value} onClick={() => setFilter(option.value)} className={`min-h-11 rounded-xl px-1 py-2 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 sm:text-sm ${filter === option.value ? 'bg-emerald-900 text-white' : 'text-neutral-700 hover:bg-white'}`}>{option.label}</button>)}
      </div>
      {matchId && focusFound === false && <p className="mb-2 text-sm text-neutral-600">This match is not available to your account.</p>}
      {visible === undefined ? <p className="text-sm text-neutral-600">{loading ? 'Loading battles…' : 'No battle information available.'}</p>
        : !visible.length ? <p className="rounded-2xl border border-neutral-200 bg-white p-4 text-sm text-neutral-600">{filter === 'all' ? 'No invites or matches yet.' : moreAvailable ? 'No matches in this view yet. Load older battles to keep looking.' : 'No battles in this view.'}</p>
        : <div className="space-y-3">{visible.map(match => {
          const scored = match.status === 'active' || match.status === 'completed';
          const winner = match.challenger_votes === match.opponent_votes ? null : match.challenger_votes > match.opponent_votes ? match.challenger : match.opponent;
          const total = match.challenger_votes + match.opponent_votes;
          const status = match.status === 'pending' ? match.viewer_role === 'opponent' ? 'Invite received' : 'Waiting for acceptance'
            : match.status === 'active' ? 'Voting open' : match.status === 'completed' ? 'Battle ended' : match.status === 'declined' ? 'Invite declined' : match.status === 'expired' ? 'Invite expired' : 'Battle cancelled';
          const deadline = match.ends_at ? new Date(match.ends_at) : null;
          return <article className={`space-y-3 rounded-3xl border bg-white p-3 text-neutral-900 shadow-sm sm:p-4 ${match.id === matchId ? 'border-emerald-600 ring-2 ring-emerald-100' : 'border-neutral-200'}`} key={match.id}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ${match.status === 'active' ? 'bg-emerald-100 text-emerald-900' : 'bg-neutral-100 text-neutral-800'}`}>
                <span aria-hidden="true" className={`size-1.5 rounded-full ${match.status === 'active' ? 'bg-emerald-600' : 'bg-neutral-500'}`} />{status}
              </p>
              {match.status === 'active' && deadline && Number.isFinite(deadline.getTime()) && <p className="inline-flex items-center gap-1 text-xs text-neutral-600"><Clock3 size={14} aria-hidden="true" /> Voting closes <time dateTime={deadline.toISOString()}>{deadline.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</time></p>}
            </div>
            <div className="flex items-center gap-2 sm:gap-3">
              <Player side="left" person={match.challenger} count={scored ? match.challenger_votes : undefined} />
              <span aria-label="versus" className="shrink-0 rounded-full bg-slate-950 px-2 py-2 text-xs font-black text-white">VS</span>
              <Player side="right" person={match.opponent} count={scored ? match.opponent_votes : undefined} />
            </div>
            {match.status === 'pending' && match.viewer_role === 'opponent' && <div className="flex flex-wrap justify-center gap-2">
              <button className={primary} disabled={busy} onClick={() => void run('respond', match.id, true)}>Accept Battle</button>
              <button className={button} disabled={busy} onClick={() => void run('respond', match.id, false)}>Decline invite</button>
            </div>}
            {match.status === 'pending' && match.viewer_role === 'challenger' && <div className="flex justify-center">
              <button className={button} disabled={busy} onClick={() => void run('cancel',match.id)}>Withdraw invite</button>
            </div>}
            <div className="flex flex-wrap justify-center gap-2">
              <Link href={`/battle?match=${encodeURIComponent(match.id)}`} className={`${button} inline-flex items-center`}>Match link</Link>
              <button className={`${button} inline-flex items-center gap-1.5`} disabled={busy} type="button" onClick={() => void copyMatch(match)}><Link2 size={15} aria-hidden="true" /> Copy private link</button>
            </div>
            {copiedMatch === match.id && <p role="status" className="text-center text-xs font-semibold text-emerald-800">Private match link copied.</p>}
            {linkReady?.id === match.id && <label className="block text-sm font-medium">Private match link
              <input readOnly className="mt-1 w-full rounded-lg border border-neutral-200 p-2 text-xs" value={`${window.location.origin}/battle?match=${encodeURIComponent(match.id)}`} onFocus={e => e.currentTarget.select()} />
            </label>}
            {match.status === 'active' && match.viewer_role !== 'spectator' && <p className="text-center text-xs text-neutral-600">Players cannot vote in their own battle.</p>}
            {match.status === 'active' && match.can_vote && !match.my_vote && <div className="flex flex-wrap justify-center gap-2">
              {[match.challenger, match.opponent].map(player => <button className={`${primary} max-w-full break-all`} disabled={busy} key={player.id} onClick={() => void run('vote', match.id, player.id)}>Vote for @{player.username}</button>)}
            </div>}
            {match.my_vote && <p className="text-center text-sm font-semibold text-emerald-800">You voted for @{match.my_vote === match.challenger.id ? match.challenger.username : match.opponent.username}.</p>}
            {match.status === 'completed' && <p className="text-center text-sm font-bold">{total === 0 ? 'No votes cast' : winner ? `Winner: @${winner.username}` : 'Tie'}</p>}
          </article>;
        })}</div>}
      {moreAvailable && <button type="button" className={`${button} mt-3 w-full bg-white`} disabled={loading || busy || loadingMore} onClick={() => void loadOlder()}>{loadingMore ? 'Loading older battles…' : 'Load more battles'}</button>}
      {pageError && <p role="alert" className="mt-2 text-sm text-red-800">{pageError}</p>}
    </section>
    <WorldChat embedded />
  </div>;
}

function FriendBattlesRoute() {
  const { user, isLoading } = useAuth();
  const params = useSearchParams();
  const preferred = params.get('friend') ?? '';
  const requested = params.get('match') ?? '';
  const matchId = matchIdPattern.test(requested) ? requested : '';
  if (!user) return <p className="p-5 text-sm">{isLoading ? 'Loading…' : 'Sign in to open Friend Battles.'}</p>;
  return <BattleHub key={user.id + ':' + matchId} preferred={preferred} matchId={matchId} />;
}

export default function FriendBattlesPage() {
  return <Suspense fallback={<p className="p-5 text-sm">Loading Battles…</p>}><FriendBattlesRoute /></Suspense>;
}
