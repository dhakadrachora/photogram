// The rollout stays off until the matching database migration is deployed and verified.
export const friendBattlesEnabled = process.env.NEXT_PUBLIC_FRIEND_BATTLES === 'true';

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
  challenger_votes: number;
  opponent_votes: number;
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
