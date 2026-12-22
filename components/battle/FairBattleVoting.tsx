'use client';

import { useEffect, useState } from 'react';
import { Clock3, Share2 } from 'lucide-react';
import { battleAvatar, type BattleProfile, type FriendBattle } from '@/lib/friendBattles';

export const fairDurations = [{minutes: 60, label: '1 hour'}, {minutes: 360, label: '6 hours'}, {minutes: 1440, label: '24 hours'}] as const;
export type FairDuration = typeof fairDurations[number]['minutes'];

export function battleDurationLabel(minutes?: number | null) {
  return fairDurations.find(option => option.minutes === minutes)?.label ?? '24 hours';
}

export function BattleCountdown({ endsAt }: { endsAt: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const refresh = () => setNow(Date.now());
    refresh();
    const timer = window.setInterval(refresh, 1000);
    document.addEventListener('visibilitychange', refresh);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', refresh); };
  }, [endsAt]);
  const left = Math.max(0, Math.ceil((Date.parse(endsAt) - now) / 1000));
  if (!Number.isFinite(left)) return null;
  const time = [Math.floor(left / 3600), Math.floor(left / 60) % 60, left % 60].map(value => String(value).padStart(2, '0')).join(':');
  return <span className={`pg-battle-countdown inline-flex items-center gap-1.5 rounded-full px-3 py-2 font-mono text-sm font-bold tabular-nums ${left <= 60 ? "pg-battle-countdown-urgent" : ""}`}>
    <Clock3 size={13} aria-hidden="true" />
    <time dateTime={endsAt} aria-label={left ? `Time left: ${Math.floor(left / 3600)} hours, ${Math.floor(left / 60) % 60} minutes, ${left % 60} seconds` : 'Voting closed'} title={new Date(endsAt).toLocaleString()}>{left ? time : 'Voting closed'}</time>
  </span>;
}

const ownLabel = 'Your side · No self-vote';
const voteAction = 'min-h-12 w-full rounded-xl border px-2 py-2 text-xs font-bold leading-tight break-words focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-800 disabled:cursor-not-allowed sm:text-sm';
const validCount = (count: unknown): count is number => typeof count === 'number' && Number.isSafeInteger(count) && count >= 0;

function Side({ player, own, chosen, mayVote, busy, count, percent, tone, onVote, switching }: {
  player: BattleProfile; own: boolean; chosen: boolean; mayVote: boolean; busy: boolean;
  count: number | null; percent: number | null; tone: 'cyan' | 'violet'; onVote: () => void; switching: boolean;
}) {
  const colors = tone === 'cyan'
    ? { fill: 'bg-cyan-700', foreground: 'bg-cyan-800 hover:bg-cyan-900 text-white border-cyan-800', light: 'bg-cyan-50 border-cyan-100' }
    : { fill: 'bg-violet-700', foreground: 'bg-violet-800 hover:bg-violet-900 text-white border-violet-800', light: 'bg-violet-50 border-violet-100' };
  const active = mayVote && !own && !chosen;
  return <div className={`pg-battle-side min-w-0 space-y-3 rounded-2xl border p-3 text-center sm:p-4 ${colors.light}`}>
    {/* Existing participant avatar; not included in shared result images. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={battleAvatar(player.avatar_url)} className="mx-auto aspect-square w-full max-w-40 rounded-2xl bg-white object-cover ring-2 ring-white sm:max-w-48" width={112} height={112} referrerPolicy="no-referrer" alt="" onError={e => { if (!e.currentTarget.src.endsWith('/avatar-default.svg')) e.currentTarget.src = '/avatar-default.svg'; }} />
    <div className="min-w-0">
      <p className="truncate text-sm font-bold text-neutral-950 sm:text-base" title={player.full_name?.trim() || player.username}>{player.full_name?.trim() || player.username}</p>
      <p className="truncate text-xs text-neutral-600" title={`@${player.username}`}>@{player.username}</p>
    </div>
    {count !== null && percent !== null && <div className="space-y-1 text-sm font-bold tabular-nums">
      <div className="flex flex-wrap justify-between gap-x-2 gap-y-1"><span>{percent}%</span><span>{count} {count === 1 ? 'vote' : 'votes'}</span></div>
      <div role="progressbar" aria-label={`@${player.username} vote share`} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-white">
        <div className={`h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none ${colors.fill}`} style={{width: `${percent}%`}} />
      </div>
    </div>}
    <button type="button" onClick={onVote} disabled={busy || !active}
      aria-label={own ? `${ownLabel}: @${player.username}` : chosen ? `Voted for @${player.username}` : `${switching ? 'Switch vote to' : 'Vote for'} @${player.username}`}
      className={`${voteAction} ${active ? colors.foreground : 'border-neutral-200 bg-white text-neutral-700'}`}>
      {own ? ownLabel : chosen ? 'Voted ✓' : switching ? 'Switch vote' : 'Vote'}
    </button>
  </div>;
}

export function FairBattleVoting({ match, userId, busy, onVote }: { match: FriendBattle; userId: string; busy: boolean; onVote: (playerId: string) => void }) {
  // The server masks these too. Fail closed if a stale or malformed payload includes live totals.
  const show = match.results_visible === true && !!match.my_vote && validCount(match.challenger_votes) && validCount(match.opponent_votes);
  const left = show ? match.challenger_votes as number : null;
  const right = show ? match.opponent_votes as number : null;
  const total = left !== null && right !== null ? left + right : null;
  const leftPercent = total === null || left === null ? null : total > 0 ? Math.round(100 * left / total) : 0;
  const rightPercent = leftPercent === null ? null : total ? 100 - leftPercent : 0;
  const ineligible = match.vote_block_reason === 'account_age_or_verification';
  const reason = ineligible ? 'Voting is available to verified accounts or accounts at least 1 hour old.' : 'Your account isn’t eligible to vote in this Battle.';
  return <section className="space-y-2" aria-label="Fair voting">
    <div className="pg-battle-versus grid grid-cols-2 gap-2 sm:gap-4">
      <Side player={match.challenger} count={left} percent={leftPercent} own={userId === match.challenger.id} chosen={match.my_vote === match.challenger.id} mayVote={match.can_vote} busy={busy} tone="cyan" onVote={() => onVote(match.challenger.id)} switching={!!match.my_vote} />
      <Side player={match.opponent} count={right} percent={rightPercent} own={userId === match.opponent.id} chosen={match.my_vote === match.opponent.id} mayVote={match.can_vote} busy={busy} tone="violet" onVote={() => onVote(match.opponent.id)} switching={!!match.my_vote} />
    </div>
    <div className="flex flex-wrap justify-between gap-2 text-xs text-neutral-600">
      {total !== null ? <p className="font-semibold tabular-nums">{total} total {total === 1 ? 'vote' : 'votes'}</p> : <p>Results stay hidden until you vote or the Battle ends.</p>}
      {match.can_vote && <p>One vote. Switch sides before time runs out.</p>}
    </div>
    {!match.can_vote && <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-950">{reason}</p>}
  </section>;
}

/** Built on-device upon the winner's explicit request. Never embeds another profile or a photo. */
export function ShareBattleResult({ left, right, winnerName, matchId }: { left: number; right: number; winnerName: string; matchId: string }) {
  const [message, setMessage] = useState('');
  const outcome = left === right ? 'Draw' : `Winner by ${Math.abs(left - right)} ${Math.abs(left - right) === 1 ? 'vote' : 'votes'}`;
  const share = async () => {
    const title = 'Photogram Battle result';
    const copy = `I won a Photogram Battle · ${left}–${right}. Sign in to view the Battle.`;
    const destination = new URL('/battle', window.location.origin);
    destination.searchParams.set('match', matchId);
    const link = destination.href;
    setMessage('');
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1080; canvas.height = 1080;
      let file: File | undefined;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const background = ctx.createLinearGradient(0, 0, 1080, 1080);
        background.addColorStop(0, '#0e3559'); background.addColorStop(1, '#3c226e');
        ctx.fillStyle = background; ctx.fillRect(0, 0, 1080, 1080);
        ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
        ctx.font = 'bold 52px system-ui'; ctx.fillText('PHOTOGRAM BATTLE', 540, 220);
        ctx.font = 'bold 68px system-ui'; ctx.fillText(winnerName.slice(0, 58), 540, 415, 900);
        ctx.font = '42px system-ui'; ctx.fillText(outcome, 540, 490, 900);
        ctx.font = 'bold 130px system-ui'; ctx.fillText(`${left} – ${right}`, 540, 685, 900);
        ctx.font = '36px system-ui'; ctx.fillText('Final result • signed-in Battles', 540, 870);
        const bytes = Uint8Array.from(atob(canvas.toDataURL('image/png').split(',')[1]), c => c.charCodeAt(0));
        file = new File([bytes], 'photogram-battle-result.png', {type: 'image/png'});
      }
      if (navigator.share) {
        const rich = file ? {title, text: copy, url: link, files: [file]} : null;
        await navigator.share(rich && navigator.canShare?.(rich) ? rich : {title, text: copy, url: link});
      } else if (file) {
        const url = URL.createObjectURL(file);
        const a = document.createElement('a');
        a.href = url; a.download = file.name; a.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        setMessage('Result card downloaded.');
      } else {
        await navigator.clipboard.writeText(`${copy} ${link}`);
        setMessage('Result copied.');
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      try {
        await navigator.clipboard.writeText(`${copy} ${link}`);
        setMessage('Result copied instead.');
      } catch { setMessage('Sharing unavailable on this browser.'); }
    }
  };
  return <div className="mt-3 space-y-1">
    <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm font-semibold text-neutral-900 hover:bg-neutral-50" onClick={() => void share()}><Share2 size={16} aria-hidden="true" /> Share result card</button>
    <p className="text-xs text-neutral-700">Card includes your name and final score, not the other player’s profile. The match link requires sign-in.</p>
    {message && <p role="status" className="text-xs text-neutral-700">{message}</p>}
  </div>;
}
