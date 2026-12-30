'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { dispatchBattleEvent } from '@/lib/battleEventDispatch';
import { weeklyBattles } from '@/lib/weeklyActivity';
import { useSearchParams } from 'next/navigation';
import PhotogramMark from '@/components/layout/PhotogramMark';
import { GoogleSignIn } from '@/components/auth/GoogleSignIn';
import BattleRules from '@/components/battle/BattleRules';
import dynamic from 'next/dynamic';
const PublicBattleSharing = dynamic(() => import('@/components/public-share/PublicBattleSharing'));
const WorldChat = dynamic(() => import('@/components/world/WorldChat'));
const RewardClaimControls = dynamic(() => import('@/components/battle/RewardClaimControls'));
import { BattleCountdown, FairBattleVoting } from '@/components/battle/FairBattleVoting';
import { ArrowUpRight, Clock3, Gift, Globe2, Link2, LockKeyhole, RefreshCw, ShieldCheck, Swords, Trophy } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { isUploadedDp } from '@/lib/profilePhoto';
import { BATTLE_DURATION_MINUTES, battleDurationLabel, battleAvatar, battleMatchesFilter, battleResult, battleVotingOpen, leaderboardMinVotes, leaderboardResult, battlePrizes, battlePrize, type BattleFilter, type BattleProfile, type FriendBattle } from '@/lib/friendBattles';

const filters = [
  { value: 'open', label: 'Open battles' },
  { value: 'pending', label: 'Invites' },
  { value: 'active', label: 'Live' },
  { value: 'ended', label: 'Past' },
] as const;

const button = 'pg-battle-button min-h-11 rounded-xl border border-neutral-900/15 px-4 py-2 text-sm font-semibold text-neutral-950 transition hover:bg-neutral-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-700 disabled:opacity-50';
const primary = 'pg-battle-primary min-h-11 rounded-xl bg-neutral-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-neutral-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-700 disabled:opacity-50';

function Player({ person, count, side, priority = false }: { person: BattleProfile; count?: number; priority?: boolean; side: 'left' | 'right' }) {
  return <div className={`flex min-w-0 flex-1 flex-col items-center gap-2 rounded-2xl px-2 py-4 text-center ${side === 'left' ? 'bg-slate-50' : 'bg-neutral-50/90'}`}>
    <Link href={`/profile/${encodeURIComponent(person.username)}`} prefetch={false} aria-label={`View profile @${person.username}`} className="flex w-full min-w-0 flex-col items-center gap-2 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 hover:underline">
    {/* The avatar URL comes from the participant's existing profile, not from an invite payload. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img loading={priority ? "eager" : "lazy"} decoding="async" width={240} height={240} className="aspect-square w-full max-w-[240px] rounded-2xl bg-white object-cover shadow-sm ring-2 ring-white" src={battleAvatar(person.avatar_url)} referrerPolicy="no-referrer" alt="" onError={e => { if (!e.currentTarget.src.endsWith('/avatar-default.svg')) e.currentTarget.src = '/avatar-default.svg'; }} />
    <span className="w-full truncate text-sm font-bold">{person.full_name?.trim() || person.username}</span>
    <span className="w-full truncate text-xs text-neutral-600">@{person.username}</span>
    </Link>
    {count !== undefined && <span className="mt-1 rounded-full bg-white px-3 py-1 text-xs font-bold tabular-nums shadow-sm">{count} {count === 1 ? 'vote' : 'votes'}</span>}
  </div>;
}

function BattlePrizeReward({ match, viewerId }: { match: FriendBattle; viewerId: string }) {
  const reward = battlePrize(match);
  const [expanded,setExpanded]=useState(false);
  if (!reward) return null;
  const isWinner = reward.winner.id === viewerId;
  return <div className="mt-3 rounded-2xl border border-violet-200 bg-violet-50 p-3 text-violet-950">
    {isWinner ? <details onToggle={e=>setExpanded(e.currentTarget.open)}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 rounded-xl font-bold focus-visible:outline-2">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-violet-700 text-white"><Gift size={25} aria-hidden="true" /></span>
        <span className="min-w-0 flex-1">{reward.prize.title}<span className="block text-xs font-medium text-violet-800">Prize unlocked • Tap to claim</span></span>
        <span aria-hidden="true" className="text-lg">›</span>
      </summary>
      <p className="mt-2 text-sm">Congratulations! You won by {reward.margin.toLocaleString('en-IN')} votes. Claim your highest eligible promotion reward for review by the Photogram team.</p>
      {expanded&&<RewardClaimControls key={viewerId+':'+match.id} matchId={match.id} />}
    </details> : <div className="flex items-center gap-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-violet-700 text-white"><Gift size={23} aria-hidden="true" /></span>
      <span className="text-sm font-bold">{reward.prize.title}<span className="block text-xs font-medium">Prize eligible • Won by {reward.margin.toLocaleString('en-IN')} votes</span></span>
    </div>}
  </div>;
}

function BattleResultCard({ match, viewerId, priority = false }: { match: FriendBattle; viewerId: string; priority?: boolean }) {
  const result = battleResult(match);
  if (!result) return null;
  const winner = result.winner;
  return <div className={`rounded-2xl border p-4 ${winner ? 'border-amber-200 bg-amber-50' : 'border-neutral-200 bg-neutral-50'}`}>
    {winner ? <div className="flex items-center gap-3">
      <Link href={`/profile/${encodeURIComponent(winner.username)}`} aria-label={`View winner @${winner.username}`} className="shrink-0 rounded-full focus-visible:outline-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img loading={priority ? "eager" : "lazy"} decoding="async" src={battleAvatar(winner.avatar_url)} alt="" width={64} height={64} className="size-16 rounded-full bg-white object-cover ring-2 ring-amber-300" referrerPolicy="no-referrer" onError={e => { if (!e.currentTarget.src.endsWith('/avatar-default.svg')) e.currentTarget.src = '/avatar-default.svg'; }} />
      </Link>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1 text-xs font-bold uppercase tracking-wide text-amber-900"><Trophy className="size-4" aria-hidden="true" /> Winner</p>
        <p className="mt-1 font-bold text-neutral-950">Congratulations, {winner.full_name?.trim() || winner.username}!</p>
        <Link href={`/profile/${encodeURIComponent(winner.username)}`} className="break-all text-sm text-neutral-800 underline">@{winner.username}</Link>
        <p className="mt-1 text-sm font-semibold text-amber-950">Won by {result.margin} {result.margin === 1 ? 'vote' : 'votes'}</p>
      </div>
    </div> : <p className="font-bold text-neutral-900">{result.kind === 'tie' ? (match.rules_version === 2 ? 'Draw' : 'Battle tied') : (match.rules_version === 2 ? 'Draw • No votes cast' : 'No votes cast • No winner')}</p>}
    <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-white/80 p-2 text-center">
      {[{player: match.challenger, votes: match.challenger_votes}, {player: match.opponent, votes: match.opponent_votes}].map(({player,votes}) => <div key={player.id} className="min-w-0">
        <Link href={`/profile/${encodeURIComponent(player.username)}`} className="block truncate text-xs font-medium text-neutral-700">@{player.username}</Link>
        <p className="text-xl font-extrabold tabular-nums text-neutral-900">{votes}</p><p className="text-xs text-neutral-600">{votes === 1 ? 'vote' : 'votes'}</p>
      </div>)}
    </div>
    <BattlePrizeReward match={match} viewerId={viewerId} />
    {match.visibility === 'public' && match.rules_version === 2 && [match.challenger.id,match.opponent.id].includes(viewerId) &&
      <PublicBattleSharing key={viewerId+':'+match.id} matchId={match.id} />}
  </div>;
}

const battlePageSize = 25;
type BattleCursor = { created_at: string; id: string };
type BattlePage = { items: FriendBattle[]; has_more: boolean };

async function readBattlePage(cursor?: BattleCursor, pageSize = battlePageSize, signal?: AbortSignal) {
  const query = supabase.rpc('photogram_battle_page', {
    p_before: cursor?.created_at ?? null,
    p_before_id: cursor?.id ?? null,
    p_page_size: pageSize,
  });
  const response = await (signal ? query.abortSignal(signal) : query);
  const data = response.data as BattlePage | null;
  if (response.error || !data || !Array.isArray(data.items) || typeof data.has_more !== 'boolean') throw new Error('Battle page unavailable');
  return data;
}

const safeBattleErrors = new Set([
  "Both players must upload a real profile photo before starting a Battle.",
  'Invitation unavailable.',
  'You can only invite a friend who follows you back.',
  'Daily battle invite limit reached.',
  'Please wait 24 hours after a declined invitation.',
  'A battle or invite is already open with this friend.',
  'You already voted in this battle.',
  'This vote is unavailable.',
  'You cannot vote for your own side.',
  'Verify your email or phone, or wait until your account is one hour old.',
  'New Battles must last 24 hours. Refresh Photogram to continue.',
]);
const matchIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function BattleHub({ preferred, matchId, userId, liveTab }: { preferred: string; matchId: string; userId: string; liveTab: boolean }) {
  const {user}=useAuth();
  const hasDp=isUploadedDp(user?.avatar_url,userId);
  const [leaderboard, setLeaderboard] = useState<FriendBattle[] | null>(null);
  const [leaderboardStarted, setLeaderboardStarted] = useState(false);
  const leaderboardSection = useRef<HTMLElement>(null);
  // Don't scan Battle history while the arena itself is loading.
  useEffect(() => {
    if (leaderboardStarted) return;
    const requested = () => {
      if (window.location.hash === '#battle-leaderboard') setLeaderboardStarted(true);
    };
    requested();
    if (!leaderboardSection.current || !('IntersectionObserver' in window)) {
      setLeaderboardStarted(true);
      return;
    }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) setLeaderboardStarted(true);
    }, { rootMargin: '120px' });
    observer.observe(leaderboardSection.current);
    window.addEventListener('hashchange', requested);
    return () => {
      observer.disconnect();
      window.removeEventListener('hashchange', requested);
    };
  }, [leaderboardStarted]);
  const [leaderboardError, setLeaderboardError] = useState(false);
  const [leaderboardMore, setLeaderboardMore] = useState(false);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const leaderboardRequest = useRef(0);
  const leaderboardPages = useRef(1);
  const leaderboardBusy = useRef(false);
  const refreshLeaderboard = useCallback(async () => {
    if (leaderboardBusy.current) return;
    leaderboardBusy.current = true;
    const request = ++leaderboardRequest.current;
    setLeaderboardLoading(true);
    try {
      // The recent RPC is capped at 50 matches, not 50 qualifying winners.
      // The history RPC lets members discover older winners without that cap.
      const [recent, first] = await Promise.all([
        supabase.rpc('photogram_battle_leaderboard', {p_limit: 50}),
        readBattlePage(undefined, 50),
      ]);
      if (request !== leaderboardRequest.current) return;
      if (recent.error || !Array.isArray(recent.data)) throw new Error('Leaderboard unavailable');
      const eligible = new Map<string, FriendBattle>();
      const add = (rows: FriendBattle[]) => {
        for (const match of rows) {
          if (leaderboardResult(match)) eligible.set(match.id, match);
        }
      };
      add(recent.data);
      let page = first;
      add(page.items);
      for (let index = 1; index < leaderboardPages.current && page.has_more; index++) {
        const last = page.items.at(-1);
        if (!last) break;
        page = await readBattlePage(last, 50);
        if (request !== leaderboardRequest.current) return;
        add(page.items);
      }
      setLeaderboard([...eligible.values()].sort((a, b) => Date.parse(b.ends_at ?? b.created_at) - Date.parse(a.ends_at ?? a.created_at) || b.id.localeCompare(a.id)));
      setLeaderboardMore(page.has_more && page.items.length > 0);
      setLeaderboardError(false);
    } catch {
      if (request === leaderboardRequest.current) {
        setLeaderboard(null);
        setLeaderboardMore(false);
        setLeaderboardError(true);
      }
    } finally {
      if (request === leaderboardRequest.current) {
        leaderboardBusy.current = false;
        setLeaderboardLoading(false);
      }
    }
  }, []);
  useEffect(() => {
    if (!leaderboardStarted) return;
    const requests = leaderboardRequest;
    void refreshLeaderboard();
    const visible = () => { if (document.visibilityState === 'visible') void refreshLeaderboard(); };
    const timer = window.setInterval(visible, 60_000);
    document.addEventListener('visibilitychange', visible);
    return () => { ++requests.current; leaderboardBusy.current = false; window.clearInterval(timer); document.removeEventListener('visibilitychange', visible); };
  }, [refreshLeaderboard, leaderboardStarted]);
  function loadOlderLeaderboard() {
    if (!leaderboardMore || leaderboardBusy.current) return;
    leaderboardPages.current += 1;
    void refreshLeaderboard();
  }
  const [battles, setBattles] = useState<FriendBattle[] | null>(null);
  const [selectedFilter, setFilter] = useState<BattleFilter | null>(liveTab ? 'active' : null);
  const focusScrolled = useRef(false);
  const [focusFound, setFocusFound] = useState<boolean | null>(null);
  const [linkReady, setLinkReady] = useState<FriendBattle | null>(null);
  const [copiedMatch, setCopiedMatch] = useState('');
  const [friends, setFriends] = useState<BattleProfile[]>([]);
  const [friendsState, setFriendsState] = useState<'loading' | 'ready' | 'error'>('loading');
  const friendsRequest = useRef<AbortController | null>(null);
  const lastFriendsRead = useRef(0);
  const refreshFriends = useCallback(async (force = false) => {
    if (friendsRequest.current || (!force && Date.now() - lastFriendsRead.current < 60_000)) return;
    const controller = new AbortController();
    friendsRequest.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 10_000);
    try {
      const { data, error } = await supabase.rpc('photogram_battle_friends').abortSignal(controller.signal);
      if (friendsRequest.current !== controller) return;
      if (error || !Array.isArray(data)) throw Error('Friend list unavailable');
      setFriends(data);
      setFriendsState('ready');
      lastFriendsRead.current = Date.now();
    } catch {
      if (friendsRequest.current === controller) setFriendsState('error');
    } finally {
      window.clearTimeout(timeout);
      if (friendsRequest.current === controller) friendsRequest.current = null;
    }
  }, []);
  useEffect(() => {
    void refreshFriends(true);
    const onVisible = () => { if (!document.hidden) void refreshFriends(); };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    const interval = window.setInterval(onVisible, 60_000);
    return () => {
      friendsRequest.current?.abort();
      friendsRequest.current = null;
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, [refreshFriends]);
  const [sendConsent, setSendConsent] = useState(false);
  const [acceptConsent, setAcceptConsent] = useState<Record<string, boolean>>({});
  const [now, setNow] = useState(() => Date.now());
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pendingVote,setPendingVote]=useState<{matchId:string;player:string}|null>(null);
  const [moreAvailable, setMoreAvailable] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [pageError, setPageError] = useState('');
  const cursor = useRef<BattleCursor | undefined>(undefined);
  const hasOlderPages = useRef(false);

  const working = useRef(false);
  const requestId = useRef(0);
  const battleRequest = useRef<AbortController | null>(null);
  const cancelRefresh = useCallback(() => {
    ++requestId.current;
    battleRequest.current?.abort();
    battleRequest.current = null;
  }, []);

  const refresh = useCallback(async (quiet = false) => {
    // Never starve a slow response with an overlapping background poll.
    if (quiet && battleRequest.current) return;
    battleRequest.current?.abort();
    const controller = new AbortController();
    battleRequest.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 12_000);
    const request = ++requestId.current;
    if (!quiet) { setLoading(true); setError(''); setPageError(''); }
    try {
      const [matches, focus] = await Promise.all([
        readBattlePage(undefined, battlePageSize, controller.signal),
        matchId ? supabase.rpc('photogram_battle_get', { p_battle: matchId }).abortSignal(controller.signal) : Promise.resolve(null),
      ]);
      if (request !== requestId.current) return;
      // The RPC is the authority. Do not display a pending invite even if a malformed response leaks it.
      const belongsToViewer = (match: FriendBattle) => match.status !== 'pending' || [match.challenger.id, match.opponent.id].includes(userId);
      const rows = matches.items.filter(belongsToViewer);
      cursor.current = matches.items.at(-1);
      hasOlderPages.current = false;
      setMoreAvailable(matches.has_more && !!cursor.current);
      const focused: FriendBattle | null = focus?.data && belongsToViewer(focus.data) ? focus.data : null;
      // A failed focused lookup must not imply the match is forbidden or hide the arena.
      const direct = focused ?? rows.find(row => row.id === matchId) ?? null;
      setFocusFound(focus?.error && !direct ? null : !!direct);
      setNow(Date.now());
      setBattles(direct ? [direct, ...rows.filter(row => row.id !== direct.id)] : rows);
      if (focus?.error && !direct && !quiet) setError('Could not open the shared Battle. Tap Refresh to retry.');
    } catch {
      if (!quiet && request === requestId.current) setError('Could not load Friend Battles. Tap Refresh to try again.');
    } finally {
      window.clearTimeout(timeout);
      if (battleRequest.current === controller) battleRequest.current = null;
      if (request === requestId.current) setLoading(false);
    }
  }, [matchId, userId]);

  useEffect(() => {
    void refresh();
    // An older page stays put while reading. Returning from a hidden tab
    // revalidates visibility and restarts from the newest matches.
    const onVisible = () => { if (document.visibilityState === 'visible') { setNow(Date.now()); if (!working.current) void refresh(true); } };
    const timer = window.setInterval(() => { if (!hasOlderPages.current) onVisible(); }, 8_000);
    document.addEventListener('visibilitychange', onVisible);
    return () => { cancelRefresh(); window.clearInterval(timer); document.removeEventListener('visibilitychange', onVisible); };
  }, [refresh, cancelRefresh]);

  useEffect(() => {
    const next = Math.min(...(battles ?? []).filter(match => match.status === 'active')
      .map(match => Date.parse(match.ends_at ?? '')).filter(deadline => Number.isFinite(deadline) && deadline > now));
    if (!Number.isFinite(next)) return;
    const deadlineTimer = window.setTimeout(() => {
      setNow(Date.now());
      if (leaderboardStarted) void refreshLeaderboard();
      if (!working.current) void refresh(true);
    }, Math.min(2147483647, Math.max(0, next - Date.now() + 300)));
    return () => window.clearTimeout(deadlineTimer);
  }, [battles, now, refresh, refreshLeaderboard, leaderboardStarted]);

  useEffect(() => {
    if (!matchId || !focusFound || focusScrolled.current) return;
    const frame = window.requestAnimationFrame(() => {
      const target = document.getElementById(`battle-match-${matchId}`);
      if (!target) return;
      focusScrolled.current = true;
      target.focus({preventScroll: true});
      target.scrollIntoView({block: 'start'});
    });
    return () => window.cancelAnimationFrame(frame);
  }, [matchId, focusFound]);

  const candidate = draft ?? preferred;
  const selected = friendsState === 'ready' && friends.some(friend => friend.id === candidate) ? candidate : '';
  const chosenFriend=friends.find(friend=>friend.id===selected);
  const canInvite=hasDp && !!chosenFriend && isUploadedDp(chosenFriend.avatar_url,chosenFriend.id);
  const incoming = battles?.filter(match => match.status === 'pending' && match.viewer_role === 'opponent') ?? [];
  const focusedMatch = battles?.find(match => match.id === matchId);
  const filter = selectedFilter ?? (focusedMatch && battleMatchesFilter(focusedMatch, 'ended', now) ? 'ended' : 'open');
  const visible = battles?.filter(match => battleMatchesFilter(match, filter, now));

  async function loadOlder() {
    const before = cursor.current;
    if (!moreAvailable || !before || working.current || loading) return;
    cancelRefresh();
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
        return [...(current ?? []), ...page.items.filter(row => !seen.has(row.id) && (row.status !== 'pending' || [row.challenger.id, row.opponent.id].includes(userId)))];
      });
    } catch {
      if (request === requestId.current) setPageError('Could not load older battles. Try again.');
    } finally {
      working.current = false;
      if (request === requestId.current) setLoadingMore(false);
    }
  }

  async function run(action: 'invite' | 'respond' | 'accept-public' | 'vote' | 'cancel', id: string, choice?: boolean | string) {
    if (working.current) return;
    const match = battles?.find(row => row.id === id);
    if (action === 'invite' && (!sendConsent || selected !== id || !canInvite)) return;
    if (action === 'accept-public' && !hasDp) {setError('Both players must upload a real profile photo before starting a Battle.');return;}
    if (action === 'accept-public' && (!acceptConsent[id] || match?.status !== 'pending' || match.visibility !== 'public' || match.viewer_role !== 'opponent')) return;
    if (action === 'respond' && choice === true && match?.visibility === 'public') return;
    if (action === 'vote' && (!match?.can_vote || match.status !== 'active' || !match.ends_at ||
      !(Date.parse(match.ends_at) > Date.now()) || (choice !== match.challenger.id && choice !== match.opponent.id) ||
      (match.rules_version === 2 ? choice === userId || choice === match.my_vote : !!match.my_vote))) return;
    working.current = true;
    setBusy(true);
    if(action==='vote'&&typeof choice==='string')setPendingVote({matchId:id,player:choice});
    setError('');
    setNotice('');
    try {
      const reply = action === 'invite'
        ? await supabase.rpc('photogram_battle_invite_fair', { p_friend: id, p_duration_minutes: BATTLE_DURATION_MINUTES })
        : action === 'accept-public'
          ? await supabase.rpc('photogram_battle_accept_public', { p_battle: id })
        : action === 'respond'
          ? await supabase.rpc('photogram_battle_respond', { p_battle: id, p_accept: choice })
          : action === 'cancel'
            ? await supabase.rpc('photogram_battle_cancel', { p_battle: id })
            : await supabase.rpc('photogram_battle_vote', { p_battle: id, p_player: choice });
      if (reply.error) throw new Error(reply.error.message);
      if(action==='invite'||action==='accept-public'||action==='vote'&&!match?.my_vote||action==='respond'&&choice===true) void dispatchBattleEvent(action==='invite'?reply.data:id);
      if (action === 'invite') { setDraft(''); setSendConsent(false); setFilter('pending'); }
      if (action === 'accept-public') {
        setAcceptConsent(current => ({ ...current, [id]: false }));
        setFilter('active');
        setNow(Date.now());
      }
      if (action === 'respond' && choice === true) setFilter('active');
      setNotice(action === 'invite' ? 'Invite sent. Your friend can open it from Notifications or the Invites tab.' : action === 'cancel' ? 'Invite withdrawn.' : action === 'vote' ? (match?.my_vote ? 'Vote switched.' : 'Vote recorded.') : action === 'accept-public' ? 'Battle is live. Voting is open for 24 hours.' : choice ? 'Battle accepted.' : 'Invite declined.');
      if (action !== 'vote') window.dispatchEvent(new Event('photogram-battle-activity'));

      await refresh();
    } catch (failure) {
      await refresh(true);
      setError(failure instanceof Error && safeBattleErrors.has(failure.message) ? failure.message : 'Could not complete that action. Check the current status and try again.');
    } finally {
      working.current = false;
      setBusy(false);
      setPendingVote(null);
    }
  }

  async function copyMatch(match: FriendBattle) {
    if (!battleVotingOpen(match, Date.now())) return;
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

  const weekly = weeklyBattles(battles ?? [], now);
  const liveForRail = (battles ?? []).filter(match => match.visibility === 'public' && battleVotingOpen(match, now)).slice(0, 4);

  return <div className="pg-page-frame pg-with-rail pg-battle-page pb-8 pt-5 md:pt-8">
    <div className="min-w-0 space-y-4">
    <header className="pg-battle-hero pg-premium-hero flex flex-col items-start justify-between gap-5 rounded-3xl p-5 sm:p-7">
      <div className="min-w-0"><span className="pg-premium-eyebrow"><Clock3 size={15} aria-hidden="true"/> THE 24-HOUR ARENA</span><h1 className="mt-3 flex items-center gap-2 text-3xl font-extrabold tracking-tight sm:text-4xl"><Swords size={27} aria-hidden="true" /> Friend Battles</h1><p className="mt-2 text-sm">24 hours. Two real profile photos. One winner.</p></div>
      <nav aria-label="Battle shortcuts" className="flex flex-wrap gap-2">
        <a href="#battle-list" className="pg-battle-hero-link"><Swords size={17} aria-hidden="true" /> Arena</a>
        <a href="#battle-prizes" className="pg-battle-hero-link"><Gift size={17} aria-hidden="true" /> Prizes</a>
        <a href="#battle-rules" className="pg-battle-hero-link"><ShieldCheck size={17} aria-hidden="true" /> Rules</a>
        <Link href="/battle-guide#video-guide" prefetch={false} className="pg-battle-hero-link"><span aria-hidden="true">▶</span> Video guide</Link>
        <a href="#battle-leaderboard" onClick={()=>setLeaderboardStarted(true)} className="pg-battle-hero-link"><Trophy size={17} aria-hidden="true" /> Leaderboard</a>
        <a href="#battle-chat" className="pg-battle-hero-link"><Globe2 size={17} aria-hidden="true" /> World Chat</a>
      </nav>
    </header>
    {incoming.length > 0 && !matchId && <aside className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-neutral-200 bg-neutral-50 p-3" aria-label="Incoming Battle invites">
      <p className="font-semibold text-neutral-950">{incoming.length === 1 ? `@${incoming[0].challenger.username} challenged you to a Battle` : `${incoming.length} friends challenged you to a Battle`}</p>
      <Link prefetch={false} href={`/battle?match=${encodeURIComponent(incoming[0].id)}`} className={`${primary} inline-flex items-center`}>Review invite</Link>
    </aside>}

    <section id="challenge-friend-panel" className="pg-battle-panel scroll-mt-24 space-y-3 rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5 text-neutral-900" aria-labelledby="challenge-friend">
      <div className="flex items-center gap-3"><span className="pg-premium-icon" aria-hidden="true"><Swords size={24}/></span><div><span className="pg-premium-label">START HERE</span><h2 id="challenge-friend" className="text-lg font-bold">Challenge a friend</h2></div></div>
      {!hasDp && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-950">Upload your real Battle DP first. <Link href="/profile" className="font-bold underline">Upload DP</Link></p>}
      {selected && chosenFriend && !isUploadedDp(chosenFriend.avatar_url,chosenFriend.id) && <p className="text-sm text-amber-800">Your friend must upload their own real DP before you can challenge them.</p>}
      <form className="space-y-3" onSubmit={e => { e.preventDefault(); if (selected) void run('invite', selected); }}>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <label htmlFor="battle-friend" className="block text-sm font-medium">Mutual friend</label>
            <select id="battle-friend" className="mt-1 min-h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm" value={selected} disabled={busy || friendsState !== 'ready' || !friends.length} onChange={e => { setDraft(e.target.value); setSendConsent(false); }}>
              <option value="">{friendsState === 'loading' ? 'Loading friends…' : friendsState === 'error' ? 'Could not load friends' : friends.length ? 'Choose a friend' : 'No mutual friends yet'}</option>
              {friends.map(friend => <option key={friend.id} value={friend.id}>@{friend.username}</option>)}
            </select>
          </div>
          <button className={primary} disabled={!canInvite || !sendConsent || busy} type="submit">Send public Battle invite</button>
        </div>
        <div className="pg-battle-duration flex items-center gap-3 rounded-xl border p-3" data-battle-duration="1440">
          <span className="pg-duration-icon grid size-10 shrink-0 place-items-center rounded-xl"><Clock3 size={21} aria-hidden="true" /></span>
          <div><p className="text-sm font-bold">24-hour Battle</p><p className="text-xs text-neutral-600">Voting starts when your friend accepts and closes automatically.</p></div>
        </div>
        {selected && <label className="flex min-h-11 items-start gap-2 rounded-xl bg-slate-50 px-3 py-2 text-sm">
          <input id="battle-public-send-consent" type="checkbox" checked={sendConsent} disabled={!selected || busy} onChange={e => setSendConsent(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-neutral-700" />
          <span>I agree to share our names, profile photos and scores with signed-in members once accepted, even after voting ends. Until then the invite is private.</span>
        </label>}
      </form>
      {friendsState === 'ready' && !friends.length && <p className="text-sm text-neutral-600">Follow each other to send an invite.</p>}
      {friendsState === 'error' && <p role="alert" className="text-sm text-neutral-700">Friend list unavailable. <button type="button" className="font-semibold underline" onClick={() => void refreshFriends(true)}>Retry friends</button></p>}
      <div role="status" aria-live="polite">{notice && <p className="text-sm font-semibold text-emerald-800">{notice}</p>}</div>
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
    </section>

    <section aria-labelledby="battle-list">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 id="battle-list" className="text-lg font-bold text-neutral-900">Battle arena</h2>
        <button type="button" onClick={() => { void refresh(); void refreshFriends(true); }} disabled={loading || busy || loadingMore} className={button}><RefreshCw size={14} aria-hidden="true" className="mr-1 inline" /> Refresh</button>
      </div>
      <div className="mb-3 grid grid-cols-4 gap-1 rounded-2xl border border-neutral-200 bg-neutral-100 p-1" role="group" aria-label="Filter battles">
        {filters.map(option => <button key={option.value} type="button" aria-pressed={filter === option.value} onClick={() => setFilter(option.value)} className={`min-h-11 rounded-xl px-1 py-2 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-700 sm:text-sm ${filter === option.value ? 'bg-neutral-700 text-white' : 'text-neutral-700 hover:bg-white'}`}>{option.label}</button>)}
      </div>
      {matchId && focusFound === false && <p className="mb-2 text-sm text-neutral-600">This match is not available to your account.</p>}
      {visible === undefined ? <p className="text-sm text-neutral-600">{loading ? 'Loading battles…' : 'No battle information available.'}</p>
        : !visible.length ? <div className="pg-premium-empty rounded-2xl border border-neutral-200 bg-white p-5"><span className="pg-premium-icon" aria-hidden="true"><Swords size={25}/></span><div className="min-w-0 flex-1"><p className="font-bold text-neutral-900">{filter === 'open' ? 'No open battles or invites.' : moreAvailable ? 'No matches here yet.' : 'No battles in this view.'}</p><p className="mt-1 text-sm text-neutral-600">{filter === 'ended' ? 'Finished battles appear here.' : 'Challenge a mutual friend when you’re ready.'}</p></div>{filter !== 'ended' && <a href="#challenge-friend-panel" className="pg-secondary-action shrink-0">Start a Battle <ArrowUpRight size={14} aria-hidden="true"/></a>}</div>
        : <div className="space-y-3">{visible.map((match, index) => {
          const votingOpen = battleVotingOpen(match, now);
          const scored = votingOpen || match.status === 'completed';
          const status = match.status === 'pending' ? match.viewer_role === 'opponent' ? 'Invite received' : 'Waiting for acceptance'
            : match.status === 'active' ? 'Live now' : match.status === 'completed' ? 'Battle ended' : match.status === 'declined' ? 'Invite declined' : match.status === 'expired' ? 'Invite expired' : 'Battle cancelled';
          const deadline = match.ends_at ? new Date(match.ends_at) : null;
          const publicBattle = match.visibility === 'public';
          const publicMatch = publicBattle && (match.status === 'active' || match.status === 'completed');
          const fair = match.rules_version === 2;
          const finalResult = match.status === 'completed' && (!fair || match.results_visible === true) && battleResult(match);
          const shareLabel = publicMatch ? 'Public Battle link' : 'Private match link';
          return <article id={`battle-match-${match.id}`} tabIndex={-1} className={`pg-battle-match scroll-mt-24 space-y-3 rounded-3xl border bg-white p-3 text-neutral-900 shadow-sm sm:p-4 ${match.id === matchId ? 'border-neutral-600 ring-2 ring-neutral-100' : 'border-neutral-200'}`} key={match.id}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ${votingOpen ? 'bg-emerald-100 text-emerald-900' : 'bg-neutral-100 text-neutral-800'}`}>
                <span aria-hidden="true" className={`size-1.5 rounded-full ${votingOpen ? 'bg-emerald-600' : 'bg-neutral-500'}`} />{match.status === 'active' && !votingOpen ? 'Voting closed' : status}
              </p>
              <p className="inline-flex items-center gap-1 rounded-full bg-neutral-100 px-2 py-1 text-xs font-semibold text-neutral-800">
                {publicBattle ? <Globe2 size={12} aria-hidden="true" /> : <LockKeyhole size={12} aria-hidden="true" />}
                {publicMatch ? 'Public to members' : publicBattle ? 'Public on acceptance' : 'Private Battle'}
              </p>
              {fair && match.status === 'pending' && <p className="text-xs font-medium text-neutral-700">{battleDurationLabel(match.duration_minutes)} of voting on acceptance</p>}
              {votingOpen && deadline && <BattleCountdown endsAt={deadline.toISOString()} />}
            </div>
            {finalResult ? <BattleResultCard match={match} viewerId={userId} priority={index===0||match.id===matchId} /> : fair && votingOpen ? <FairBattleVoting priority={index===0||match.id===matchId} match={match} userId={userId} busy={busy} pendingPlayer={pendingVote?.matchId===match.id?pendingVote.player:undefined} onVote={player => void run('vote', match.id, player)} /> : <div className="flex items-center gap-2 sm:gap-3">
              <Player priority={index===0||match.id===matchId} side="left" person={match.challenger} count={scored && (!fair || (match.status === 'completed' && match.results_visible === true)) ? match.challenger_votes ?? undefined : undefined} />
              <span aria-label="versus" className="shrink-0 rounded-full bg-slate-100 px-2 py-2 text-xs font-black text-slate-700">VS</span>
              <Player priority={index===0||match.id===matchId} side="right" person={match.opponent} count={scored && (!fair || (match.status === 'completed' && match.results_visible === true)) ? match.opponent_votes ?? undefined : undefined} />
            </div>}
            {match.status === 'pending' && match.viewer_role === 'opponent' && <div className="space-y-2">
              {!hasDp && <p className="text-sm text-amber-800">Upload your real DP to accept. <Link href="/profile" className="underline font-semibold">My profile</Link></p>}
              {publicBattle && <label className="flex min-h-11 items-start gap-2 rounded-xl bg-slate-50 px-3 py-2 text-sm">
                <input type="checkbox" checked={!!acceptConsent[match.id]} disabled={busy} onChange={e => { const checked = e.target.checked; setAcceptConsent(current => ({ ...current, [match.id]: checked })); }} className="mt-0.5 size-4 shrink-0 accent-neutral-700" />
                <span>I agree to share both players’ names, profile photos and scores with signed-in members, even after voting ends.</span>
              </label>}
              <div className="flex flex-wrap justify-center gap-2">
                <button className={primary} disabled={busy || !hasDp || (publicBattle && !acceptConsent[match.id])} onClick={() => void run(publicBattle ? 'accept-public' : 'respond', match.id, true)}>{publicBattle ? 'Accept public Battle' : 'Accept private Battle'}</button>
                <button className={button} disabled={busy} onClick={() => void run('respond', match.id, false)}>Decline invite</button>
              </div>
            </div>}
            {match.status === 'pending' && match.viewer_role === 'challenger' && <div className="flex justify-center">
              <button className={button} disabled={busy} onClick={() => void run('cancel',match.id)}>Withdraw invite</button>
            </div>}
            {votingOpen && (!publicBattle || publicMatch) && <div className="flex flex-wrap justify-center gap-2">
              {(!fair || matchId !== match.id) && <Link prefetch={false} href={`/battle?match=${encodeURIComponent(match.id)}`} className={`${button} inline-flex items-center`}>{fair && publicMatch ? "Battle details" : "Match link"}</Link>}
              <button className={`${button} inline-flex items-center gap-1.5`} disabled={busy} type="button" onClick={() => void copyMatch(match)}><Link2 size={15} aria-hidden="true" /> {publicMatch ? 'Copy public Battle link' : 'Copy private link'}</button>
            </div>}
            {votingOpen && copiedMatch === match.id && <p role="status" className="text-center text-xs font-semibold text-emerald-800">{shareLabel} copied.</p>}
            {votingOpen && linkReady?.id === match.id && <label className="block text-sm font-medium">{shareLabel}
              <input readOnly className="mt-1 w-full rounded-lg border border-neutral-200 p-2 text-xs" value={`${window.location.origin}/battle?match=${encodeURIComponent(match.id)}`} onFocus={e => e.currentTarget.select()} />
            </label>}
            {votingOpen && !publicBattle && match.viewer_role !== 'spectator' && <p className="text-center text-xs text-neutral-600">Players can’t vote in private Battles.</p>}
            {!fair && votingOpen && match.can_vote && !match.my_vote && <div className="flex flex-wrap justify-center gap-2">
              {[match.challenger, match.opponent].map(player => <button className={`${primary} max-w-full break-all`} disabled={busy} key={player.id} onClick={() => void run('vote', match.id, player.id)}>Vote for @{player.username}</button>)}
            </div>}
            {votingOpen && match.my_vote && <p className="text-center text-sm font-semibold text-emerald-800">You voted for @{match.my_vote === match.challenger.id ? match.challenger.username : match.opponent.username}.</p>}
            {match.status === 'active' && !votingOpen && <p role="status" className="text-center text-sm text-neutral-600">Voting closed. Finalizing result…</p>}
            {match.status === 'completed' && !finalResult && <p role="status" className="text-center text-sm text-neutral-600">Final result unavailable. Refresh to try again.</p>}
            {match.status === 'completed' && matchId !== match.id && <Link prefetch={false} href={`/battle?match=${encodeURIComponent(match.id)}`} className="block text-center text-sm font-semibold text-neutral-800 underline">View result</Link>}
          </article>;
        })}</div>}
      {moreAvailable && <button type="button" className={`${button} mt-3 w-full bg-white`} disabled={loading || busy || loadingMore} onClick={() => void loadOlder()}>{loadingMore ? 'Loading older battles…' : 'Load more battles'}</button>}
      {pageError && <p role="alert" className="mt-2 text-sm text-red-800">{pageError}</p>}
    </section>
    <section id="battle-prizes" className="pg-battle-reward scroll-mt-24 space-y-3 rounded-2xl border border-violet-200 bg-violet-50 p-4 text-violet-950" aria-labelledby="battle-prizes-title">
      <div className="flex items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-violet-700 text-white"><Gift size={25} aria-hidden="true" /></span>
        <div><h2 id="battle-prizes-title" className="text-lg font-bold">Battle Prize List</h2><p className="text-xs">Win by the required vote margin. Claim your highest qualifying prize.</p></div>
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        {battlePrizes.map(prize => <div key={prize.margin} className="pg-prize-tier rounded-xl border border-violet-200 bg-white p-3">
          <p className="text-xs font-bold text-violet-800">Win by {prize.margin.toLocaleString('en-IN')}+ votes</p>
          <p className="mt-1 text-2xl font-extrabold tracking-tight text-neutral-950">{prize.views}</p>
          <p className="text-sm font-semibold text-neutral-800">Instagram Reels views</p>
          {prize.likes && <p className="mt-1 text-sm font-bold text-violet-800">+ {prize.likes} likes</p>}
        </div>)}
      </div>
      <p className="text-xs leading-relaxed">Valid public Fair Battles only. Promotion targets are reviewed and fulfilled manually through genuine promotion; exact engagement is not guaranteed. No bots, payment, password or OTP.</p>
    </section>

    <BattleRules />

    <section aria-labelledby="weekly-battles" className="pg-battle-panel space-y-3 rounded-2xl border border-neutral-200 bg-white p-4">
      <h2 id="weekly-battles" className="text-lg font-bold text-neutral-900">Weekly top Battles</h2>
      <p className="text-xs text-neutral-600">Completed public-to-members Battles from the last 7 days, ranked by total votes among loaded results only. Separate from reward eligibility and the Battle Leaderboard.</p>
      {battles === null ? <p role="status" className="text-sm text-neutral-600">Loading weekly Battles…</p> : weekly.length ? <ol className="space-y-2">{weekly.map(({match,votes})=><li key={match.id}><Link prefetch={false} href={'/battle?match='+encodeURIComponent(match.id)} className="block rounded-xl border border-neutral-200 p-3 text-sm font-semibold break-all">@{match.challenger.username} vs @{match.opponent.username} · {votes} {votes===1?'vote':'votes'}</Link></li>)}</ol> : <p className="text-sm text-neutral-600">No eligible completed Battles in the loaded results this week.</p>}
    </section>
    <section ref={leaderboardSection} aria-labelledby="battle-leaderboard" className="pg-battle-panel space-y-3 rounded-2xl border border-neutral-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="battle-leaderboard" className="flex items-center gap-2 text-lg font-bold text-neutral-900"><Trophy size={22} className="text-amber-700" aria-hidden="true" /> Battle Leaderboard</h2>
          <p className="mt-1 text-sm text-neutral-700">Only public Battle winners who win by {leaderboardMinVotes}+ votes qualify.</p>
        </div>
        <button type="button" className={button} disabled={leaderboardLoading} onClick={() => { if (!leaderboardStarted) setLeaderboardStarted(true); else void refreshLeaderboard(); }}>Refresh results</button>
      </div>
      {leaderboardError ? <p role="alert" className="text-sm text-red-800">Could not load results. Tap Refresh results to try again.</p>
        : leaderboard === null ? <p role="status" className="text-sm text-neutral-600">{leaderboardStarted ? "Loading results…" : "Results load when you open the leaderboard."}</p>
        : !leaderboard.length ? <p className="rounded-xl bg-neutral-50 p-3 text-sm text-neutral-600">{leaderboardMore ? 'No qualifying winners in the results checked so far.' : 'No qualifying winners yet.'}</p>
        : <div className="space-y-3">{leaderboard.map(match => {
          const result = leaderboardResult(match);
          if (!result) return null;
          const { winner, winnerVotes, margin } = result;
          const name = winner.full_name?.trim() || winner.username;
          return <div key={match.id} data-leaderboard-battle={match.id} className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
            <div className="flex items-center gap-3">
              <Link href={`/profile/${encodeURIComponent(winner.username)}`} className="shrink-0 rounded-full focus-visible:outline-2" aria-label={`View winner @${winner.username}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img loading="lazy" decoding="async" src={battleAvatar(winner.avatar_url)} alt="" width={56} height={56} className="size-14 rounded-full bg-white object-cover ring-2 ring-amber-300" referrerPolicy="no-referrer" onError={e => { if (!e.currentTarget.src.endsWith('/avatar-default.svg')) e.currentTarget.src = '/avatar-default.svg'; }} />
              </Link>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1 text-xs font-bold uppercase tracking-wide text-amber-900"><Trophy size={15} aria-hidden="true" /> Winner</p>
                <p className="break-words font-bold text-neutral-950">Congratulations, {name}!</p>
                <Link href={`/profile/${encodeURIComponent(winner.username)}`} className="break-all text-sm text-neutral-800 underline">@{winner.username}</Link>
                <p className="mt-1 text-sm font-bold text-amber-950">{winnerVotes} votes · Won by {margin} {margin === 1 ? 'vote' : 'votes'}</p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-1 text-xs text-neutral-700">
              {match.ends_at && <time dateTime={match.ends_at}>Ended {new Date(match.ends_at).toLocaleString(undefined, {dateStyle:'medium',timeStyle:'short'})}</time>}
              <Link prefetch={false} href={`/battle?match=${encodeURIComponent(match.id)}`} className="font-semibold text-neutral-800 underline">View Battle</Link>
            </div>
          </div>;
        })}</div>}
      {leaderboardMore && <button type="button" className={`${button} w-full`} disabled={leaderboardLoading} onClick={loadOlderLeaderboard}>{leaderboardLoading ? 'Checking older results…' : 'Find older qualifying winners'}</button>}
    </section>
    <DeferredChat />
    </div>
    <aside className="pg-side-rail pg-battle-panel space-y-3 rounded-2xl border bg-white p-4" aria-labelledby="battle-rail-title">
      <h2 id="battle-rail-title" className="flex items-center gap-2 text-base font-bold text-neutral-950"><Swords size={18} aria-hidden="true" /> Live Battles</h2>
      {battles === null ? <p className="text-sm text-neutral-600">Checking for live Battles…</p> : liveForRail.length ? <ul className="space-y-2">
        {liveForRail.map(match => <li key={match.id}><Link className="block break-words rounded-xl border border-neutral-100 px-3 py-2 text-sm font-medium text-neutral-950 hover:bg-neutral-50" href={`/battle?match=${encodeURIComponent(match.id)}`}><span className="block">@{match.challenger.username} vs @{match.opponent.username}</span>{match.ends_at && <span className="mt-2 block"><BattleCountdown endsAt={match.ends_at} /></span>}</Link></li>)}
      </ul> : <p className="text-sm text-neutral-600">No live Battles.</p>}
      <a href="#battle-list" onClick={() => setFilter('active')} className="pg-text-action">See Live Battles <ArrowUpRight size={15} aria-hidden="true" /></a>
    </aside>
  </div>;
}

function DeferredChat() {
  const container = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (["#world-chat", "#battle-chat"].includes(window.location.hash) || !container.current || !('IntersectionObserver' in window)) { setReady(true); return; }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        setReady(true);
        observer.disconnect();
      }
    }, {rootMargin:'120px'});
    observer.observe(container.current);
    return () => observer.disconnect();
  }, []);
  return <div id="battle-chat" className="min-h-16 scroll-mt-24" ref={container}>{ready ? <WorldChat embedded /> :
    <button className={button} type="button" onClick={() => setReady(true)}>Open World Chat</button>}</div>;
}

function BattleLoading() {
  return <div className="pg-page-frame flex min-h-[50dvh] flex-col items-center justify-center gap-3 text-sm text-neutral-600" role="status" aria-label="Loading Battles"><PhotogramMark size={45} /><span className="pg-loading-spinner" aria-hidden="true" />Loading Battles…</div>;
}

function FriendBattlesRoute() {
  const { user } = useAuth();
  const params = useSearchParams();
  const preferred = params.get('friend') ?? '';
  const requested = params.get('match') ?? '';
  const matchId = matchIdPattern.test(requested) ? requested.toLowerCase() : '';
  const liveTab = !matchId && params.get('tab') === 'live';
  if (!user) return <GoogleSignIn destination={matchId ? `/battle?match=${encodeURIComponent(matchId)}` : preferred ? `/battle?friend=${encodeURIComponent(preferred)}` : liveTab ? '/battle?tab=live' : '/battle'} />;
  return <BattleHub key={user.id + ':' + matchId + ':' + liveTab} preferred={preferred} matchId={matchId} userId={user.id} liveTab={liveTab} />;
}

export default function FriendBattlesPage() {
  return <Suspense fallback={<BattleLoading />}><FriendBattlesRoute /></Suspense>;
}
