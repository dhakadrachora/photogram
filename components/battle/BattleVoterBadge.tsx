'use client';

import { useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { friendBattlesEnabled } from '@/lib/friendBattles';

type Tier = 'top_judge' | 'active_voter';

export default function BattleVoterBadge({ profileId, viewerId }: { profileId: string; viewerId?: string }) {
  const [badge, setBadge] = useState<{ profileId: string; viewerId: string; tier: Tier } | null>(null);
  useEffect(() => {
    if (!viewerId || !isSupabaseConfigured() || !friendBattlesEnabled) return;
    const controller = new AbortController();
    supabase.rpc('photogram_battle_voter_badge', { p_profile: profileId }).abortSignal(controller.signal)
      .then(({ data, error }) => {
        if (!controller.signal.aborted) {
          setBadge(!error && (data === 'top_judge' || data === 'active_voter') ? { profileId, viewerId, tier: data } : null);
        }
      });
    return () => controller.abort();
  }, [profileId, viewerId]);

  if (!badge || badge.profileId !== profileId || badge.viewerId !== viewerId) return null;
  const top = badge.tier === 'top_judge';
  return <span title={top ? 'Voted as a spectator on 7 consecutive UTC days' : 'Voted as a spectator on 3 consecutive UTC days'}
    className="inline-flex rounded-full border border-neutral-600 px-2 py-0.5 text-xs font-medium">
    {top ? 'Top Judge' : 'Active Voter'}
  </span>;
}
