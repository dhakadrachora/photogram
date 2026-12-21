'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw, Swords } from 'lucide-react';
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

function Player({ person, count }: { person: BattleProfile; count?: number }) {
  return <div className="flex min-w-0 flex-1 flex-col items-center gap-1 text-center">
    {/* The avatar URL comes from the participant's existing profile, not from an invite payload. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img width={64} height={64} className="size-16 rounded-full border border-emerald-950/15 bg-emerald-50 object-cover" src={battleAvatar(person.avatar_url)} referrerPolicy="no-referrer" alt="" onError={e => { if (!e.currentTarget.src.endsWith('/avatar-default.svg')) e.currentTarget.src = '/avatar-default.svg'; }} />
    <span className="w-full truncate text-sm font-bold">{person.full_name?.trim() || person.username}</span>
    <span className="w-full truncate text-xs text-neutral-600">@{person.username}</span>
    {count !== undefined && <span className="mt-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold">{count} {count === 1 ? 'vote' : 'votes'}</span>}
  </div>;
}

function BattleHub({ preferred }: { preferred: string }) {
  const [battles, setBattles] = useState<FriendBattle[] | null>(null);
  const [filter, setFilter] = useState<(typeof filters)[number]['value']>('all');
  const [friends, setFriends] = useState<BattleProfile[]>([]);
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const working = useRef(false);
  const requestId = useRef(0);
  const cancelRefresh = useCallback(() => { ++requestId.current; }, []);

  const refresh = useCallback(async (quiet = false) => {
    const request = ++requestId.current;
    if (!quiet) { setLoading(true); setError(''); }
    try {
      const [matches, targets] = await Promise.all([
        supabase.rpc('photogram_battle_list'),
        supabase.rpc('photogram_battle_friends'),
      ]);
      if (request !== requestId.current) return;
      if (matches.error || targets.error) throw new Error('Read failed');
      setBattles(Array.isArray(matches.data) ? matches.data : []);
      setFriends(Array.isArray(targets.data) ? targets.data : []);
    } catch {
      if (!quiet && request === requestId.current) setError('Could not load Friend Battles. Tap Refresh to try again.');
    } finally {
      if (request === requestId.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const onVisible = () => { if (document.visibilityState === 'visible' && !working.current) void refresh(true); };
    const timer = window.setInterval(onVisible, 15_000);
    document.addEventListener('visibilitychange', onVisible);
    return () => { cancelRefresh(); window.clearInterval(timer); document.removeEventListener('visibilitychange', onVisible); };
  }, [refresh, cancelRefresh]);

  const candidate = draft ?? preferred;
  const selected = friends.some(friend => friend.id === candidate) ? candidate : '';
  const visible = battles?.filter(match => filter === 'all' || (filter === 'ended' ? !['pending', 'active'].includes(match.status) : match.status === filter));

  async function run(action: 'invite' | 'respond' | 'vote', id: string, choice?: boolean | string) {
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
          : await supabase.rpc('photogram_battle_vote', { p_battle: id, p_player: choice });
      if (reply.error) throw new Error('Battle action failed');
      if (action === 'invite') setDraft('');
      setNotice(action === 'invite' ? 'Battle invite sent.' : action === 'vote' ? 'Vote recorded.' : choice ? 'Battle accepted.' : 'Invite declined.');
      await refresh();
    } catch {
      setError('Could not complete that action. Refresh to check the latest status before retrying.');
    } finally {
      working.current = false;
      setBusy(false);
    }
  }

  return <div className="mx-auto max-w-2xl space-y-4 px-3 pb-28 pt-5 sm:px-5">
    <header className="rounded-3xl bg-emerald-950 p-5 text-white sm:p-7">
      <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.15em] text-emerald-200"><Swords size={17} aria-hidden="true" /> Photogram 1v1</p>
      <h1 className="mt-2 text-3xl font-extrabold tracking-tight">Friend Battles</h1>
      <p className="mt-2 max-w-prose text-sm text-emerald-100">Challenge someone you follow who follows you back. Once they accept, both profile photos appear automatically and mutual friends can vote for 24 hours.</p>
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
        <button type="button" onClick={() => void refresh()} disabled={loading || busy} className={button}><RefreshCw size={14} aria-hidden="true" className="mr-1 inline" /> Refresh</button>
      </div>
      <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Filter battles">
        {filters.map(option => <button key={option.value} type="button" aria-pressed={filter === option.value} onClick={() => setFilter(option.value)} className={filter === option.value ? primary : button}>{option.label}</button>)}
      </div>
      {visible === undefined ? <p className="text-sm text-neutral-600">{loading ? 'Loading battles…' : 'No battle information available.'}</p>
        : !visible.length ? <p className="rounded-2xl border border-neutral-200 bg-white p-4 text-sm text-neutral-600">{filter === 'all' ? 'No invites or matches yet.' : 'No battles in this view.'}</p>
        : <div className="space-y-3">{visible.map(match => {
          const scored = match.status === 'active' || match.status === 'completed';
          const winner = match.challenger_votes === match.opponent_votes ? null : match.challenger_votes > match.opponent_votes ? match.challenger : match.opponent;
          const total = match.challenger_votes + match.opponent_votes;
          const status = match.status === 'pending' ? match.viewer_role === 'opponent' ? 'Invite received' : 'Waiting for acceptance'
            : match.status === 'active' ? 'Voting open' : match.status === 'completed' ? 'Battle ended' : match.status === 'declined' ? 'Invite declined' : match.status === 'expired' ? 'Invite expired' : 'Battle cancelled';
          const deadline = match.ends_at ? new Date(match.ends_at) : null;
          return <article className="space-y-3 rounded-2xl border border-neutral-200 bg-white p-4 text-neutral-900" key={match.id}>
            <p className="text-center text-xs font-bold uppercase tracking-wide text-emerald-800">{status}</p>
            <div className="flex items-center gap-2">
              <Player person={match.challenger} count={scored ? match.challenger_votes : undefined} />
              <span aria-label="versus" className="shrink-0 rounded-full bg-neutral-100 px-2 py-1 text-xs font-black text-neutral-700">VS</span>
              <Player person={match.opponent} count={scored ? match.opponent_votes : undefined} />
            </div>
            {match.status === 'pending' && match.viewer_role === 'opponent' && <div className="flex flex-wrap justify-center gap-2">
              <button className={primary} disabled={busy} onClick={() => void run('respond', match.id, true)}>Accept Battle</button>
              <button className={button} disabled={busy} onClick={() => void run('respond', match.id, false)}>Decline invite</button>
            </div>}
            {match.status === 'active' && deadline && Number.isFinite(deadline.getTime()) && <p className="text-center text-xs text-neutral-600">Voting closes {deadline.toLocaleString()}</p>}
            {match.status === 'active' && match.can_vote && !match.my_vote && <div className="flex flex-wrap justify-center gap-2">
              {[match.challenger, match.opponent].map(player => <button className={button} disabled={busy} key={player.id} onClick={() => void run('vote', match.id, player.id)}>Vote for @{player.username}</button>)}
            </div>}
            {match.my_vote && <p className="text-center text-sm font-semibold text-emerald-800">You voted for @{match.my_vote === match.challenger.id ? match.challenger.username : match.opponent.username}.</p>}
            {match.status === 'completed' && <p className="text-center text-sm font-bold">{total === 0 ? 'No votes cast' : winner ? `Winner: @${winner.username}` : 'Tie'}</p>}
          </article>;
        })}</div>}
    </section>
  </div>;
}

export default function FriendBattlesPage() {
  const { user, isLoading } = useAuth();
  const [preferred, setPreferred] = useState('');
  useEffect(() => {
    setPreferred(new URLSearchParams(window.location.search).get('friend') || '');
  }, []);
  if (!user) return <p className="p-5 text-sm">{isLoading ? 'Loading…' : 'Sign in to open Friend Battles.'}</p>;
  return <BattleHub key={user.id} preferred={preferred} />;
}
