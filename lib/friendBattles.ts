// The rollout stays off until the matching database migration is deployed and verified.
export const friendBattlesEnabled = process.env.NEXT_PUBLIC_FRIEND_BATTLES === 'true';

// New invites use one server-enforced window. Historical durations remain readable.
export const BATTLE_DURATION_MINUTES = 24 * 60;

export function battleDurationLabel(minutes?: number | null) {
  return minutes === 60 ? '1 hour' : minutes === 360 ? '6 hours' : '24 hours';
}

export type BattleProfile = {
  id: string;
  username: string;
  full_name: string | null;
  avatar_url: string | null;
};

export type FriendBattle = {
  id: string;
  // Older private-only RPC payloads did not carry this field. Never infer public visibility.
  visibility?: 'public' | 'private';
  status: 'pending' | 'active' | 'declined' | 'completed' | 'cancelled' | 'expired';
  challenger: BattleProfile;
  opponent: BattleProfile;
  ends_at: string | null;
  created_at: string;
  // Fair public battles intentionally omit totals until a viewer votes or voting ends.
  challenger_votes: number | null;
  opponent_votes: number | null;
  rules_version?: number;
  duration_minutes?: number;
  results_visible?: boolean;
  vote_block_reason?: string | null;
  my_vote: string | null;
  can_vote: boolean;
  viewer_role: 'challenger' | 'opponent' | 'spectator';
};

export function battleAvatar(value: string | null) {
  if (!value) return '/avatar-default.svg';
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
  } catch { /* Use the stock avatar for missing or invalid URLs. */ }
  return '/avatar-default.svg';
}


export type BattleFilter = 'open' | 'pending' | 'active' | 'ended';

/** Client-side deadline guard; the server remains authoritative for votes and results. */
export function battleVotingOpen(match: FriendBattle, now: number) {
  return match.status === 'active' && Date.parse(match.ends_at ?? '') > now;
}

/** Closed battles leave Open and Live immediately, even before the next RPC refresh. */
export function battleMatchesFilter(match: FriendBattle, filter: BattleFilter, now: number) {
  const live = battleVotingOpen(match, now);
  if (filter === 'open') return match.status === 'pending' || live;
  if (filter === 'active') return live;
  if (filter === 'pending') return match.status === 'pending';
  return match.status !== 'pending' && !live;
}

/** A result is final only when the server marks the Battle completed. */
export function battleResult(match: FriendBattle) {
  if (match.status !== 'completed') return null;
  const left = match.challenger_votes;
  const right = match.opponent_votes;
  if (typeof left !== 'number' || typeof right !== 'number' || !Number.isSafeInteger(left) || !Number.isSafeInteger(right) || left < 0 || right < 0) return null;
  if (left === right) return { kind: left === 0 ? 'no-votes' as const : 'tie' as const, winner: null, winnerVotes: left, otherVotes: right, margin: 0 };
  const challengerWon = left > right;
  return { kind: 'winner' as const, winner: challengerWon ? match.challenger : match.opponent,
    winnerVotes: Math.max(left, right), otherVotes: Math.min(left, right), margin: Math.abs(left - right) };
}

/** Only final, visible Fair Public Battle results unlock the highest eligible prize. */
export const battlePrizes = [
  { margin: 100, views: '100K', likes: null, title: '100K Instagram Reels views' },
  { margin: 500, views: '500K', likes: null, title: '500K Instagram Reels views' },
  { margin: 1000, views: '1M', likes: '1K', title: '1M Instagram Reels views + 1K likes' },
] as const;
export function prizeForTier(tier: unknown) {
  return battlePrizes.find(prize => prize.margin === tier) ?? null;
}
export function prizeForMargin(margin: number) {
  if (!Number.isSafeInteger(margin)) return null;
  return [...battlePrizes].reverse().find(prize => margin >= prize.margin) ?? null;
}
export function battlePrize(match: FriendBattle) {
  if (match.visibility !== 'public' || match.rules_version !== 2 || match.results_visible !== true) return null;
  const result = battleResult(match);
  if (result?.kind !== 'winner') return null;
  const prize = prizeForMargin(result.margin);
  return prize ? { ...result, prize } : null;
}

/** Only a public final winner with a margin of at least 100 votes is eligible. */
export const leaderboardMinVotes = 100;
export function leaderboardResult(match: FriendBattle) {
  if (match.visibility !== 'public' || match.results_visible !== true) return null;
  const result = battleResult(match);
  return result?.kind === 'winner' && result.margin >= leaderboardMinVotes ? result : null;
}
