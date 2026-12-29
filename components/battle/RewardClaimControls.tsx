'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { prizeForTier } from '@/lib/friendBattles';

type ClaimStatus = 'eligible' | 'requested' | 'delivered' | 'unavailable' | 'error';

export default function RewardClaimControls({matchId}:{matchId:string}) {
  const [status,setStatus]=useState<ClaimStatus|null>(null);
  const [busy,setBusy]=useState(true);
  const [prizeTitle,setPrizeTitle]=useState<string|null>(null);
  const [error,setError]=useState('');
  const getClaim=useCallback(async(submit:boolean,signal?:AbortSignal)=>{
    setBusy(true);setError('');
    try {
      const request=supabase.rpc('photogram_battle_reward_claim',{p_battle:matchId,p_submit:submit});
      const {data,error:rpcError}=await (signal?request.abortSignal(signal):request);
      if(signal?.aborted)return;
      if(rpcError)throw rpcError;
      const next=data?.status;
      const prize=prizeForTier(data?.prize_tier);
      setPrizeTitle(prize?.title ?? null);
      setStatus((next==='eligible'&&prize)||next==='requested'||next==='delivered'?next:'unavailable');
    } catch {
      if(!signal?.aborted){setError(submit?'Could not confirm the request. Refresh its status before retrying.':'Could not check your reward. Try again.');if(!submit)setStatus('error');}
    } finally { if(!signal?.aborted)setBusy(false); }
  },[matchId]);
  useEffect(()=>{const controller=new AbortController();void getClaim(false,controller.signal);return()=>controller.abort();},[getClaim]);
  return <div className="mt-3 space-y-2">
    {busy&&<p role="status" className="text-sm text-violet-800">Checking reward…</p>}
    {prizeTitle&&<p className="text-sm font-bold">{prizeTitle}</p>}
    {status==='eligible'&&!error&&<button type="button" disabled={busy} onClick={()=>void getClaim(true)} className="min-h-11 w-full rounded-xl bg-violet-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">Claim prize</button>}
    {status==='requested'&&<p role="status" className="rounded-lg bg-white px-3 py-2 text-sm font-semibold">Request received. Waiting for the Photogram team to deliver your gift.</p>}
    {status==='delivered'&&<p role="status" className="rounded-lg bg-white px-3 py-2 text-sm font-semibold">The Photogram team marked your gift as delivered.</p>}
    {status==='unavailable'&&<p className="text-sm">This reward is not eligible or has already been claimed by another verified winner.</p>}
    {error&&<p role="alert" className="text-sm text-red-800">{error}</p>}
    {status!==null&&<button type="button" disabled={busy} onClick={()=>void getClaim(false)} className="min-h-11 rounded-lg border border-violet-300 px-3 text-sm font-semibold disabled:opacity-50">Refresh claim status</button>}
    <p className="text-xs text-violet-800">The request is recorded in Photogram. Promotion is reviewed and fulfilled manually, and never requires a password, OTP or payment. <Link href="/report" className="font-semibold underline">Contact support</Link>.</p>
  </div>;
}
