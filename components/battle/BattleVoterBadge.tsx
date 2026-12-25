'use client';

import { useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { friendBattlesEnabled } from '@/lib/friendBattles';

type Tier = 'top_judge' | 'active_voter';
const champEnabled=process.env.NEXT_PUBLIC_PHOTOGRAM_BATTLE_CHAMP==='true';

export default function BattleVoterBadge({ profileId, viewerId }: { profileId: string; viewerId?: string }) {
  const [badge, setBadge] = useState<{ profileId: string; viewerId: string; tier: Tier } | null>(null);
  const [champ,setChamp]=useState<{profileId:string;viewerId:string}|null>(null);
  useEffect(() => {
    if (!viewerId || !isSupabaseConfigured() || !friendBattlesEnabled) return;
    const controller = new AbortController();
    supabase.rpc('photogram_battle_voter_badge', { p_profile: profileId }).abortSignal(controller.signal)
      .then(({ data, error }) => {
        if (!controller.signal.aborted) {
          setBadge(!error && (data === 'top_judge' || data === 'active_voter') ? { profileId, viewerId, tier: data } : null);
        }
      });
    if(champEnabled) void supabase.rpc('photogram_battle_champ',{p_profile:profileId}).abortSignal(controller.signal).then(({data,error})=>{if(!controller.signal.aborted)setChamp(!error&&data===true?{profileId,viewerId}:null);});
    return () => controller.abort();
  }, [profileId, viewerId]);

  const voter=badge&&badge.profileId===profileId&&badge.viewerId===viewerId?badge:null;
  const earned=champ&&champ.profileId===profileId&&champ.viewerId===viewerId;
  if(!voter&&!earned)return null;
  const top=voter?.tier==='top_judge';
  return <>{voter&&<span title={top ? 'Voted as a spectator on 7 consecutive UTC days' : 'Voted as a spectator on 3 consecutive UTC days'}
    className="inline-flex rounded-full border border-neutral-600 px-2 py-0.5 text-xs font-medium">
    {top ? 'Top Judge' : 'Active Voter'}
  </span>}{earned&&<span title="Won at least three eligible completed fair public Battles. Separate from reward eligibility." className="inline-flex rounded-full border border-amber-700 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-900">Battle Champ</span>}</>;
}
