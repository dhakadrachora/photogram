'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { prizeForTier } from '@/lib/friendBattles';
import { normalizeInstagramReel } from '@/lib/instagramReel';

type ClaimStatus = 'eligible' | 'requested' | 'delivered' | 'unavailable' | 'error';

export default function RewardClaimControls({matchId}:{matchId:string}) {
  const [status,setStatus]=useState<ClaimStatus|null>(null);
  const [busy,setBusy]=useState(true);
  const [prizeTitle,setPrizeTitle]=useState<string|null>(null);
  const [reelInput,setReelInput]=useState('');
  const [savedReel,setSavedReel]=useState<string|null>(null);
  const [consent,setConsent]=useState(false);
  const [error,setError]=useState('');
  const canonical=normalizeInstagramReel(reelInput);
  const canProvideReel=status==='eligible'||(status==='requested'&&!!prizeTitle&&!savedReel);
  const getClaim=useCallback(async(submit:boolean,reel:string|null=null,signal?:AbortSignal)=>{
    setBusy(true);setError('');
    try {
      const request=supabase.rpc('photogram_battle_reward_claim_reel',{p_battle:matchId,p_submit:submit,p_reel_url:reel});
      const {data,error:rpcError}=await (signal?request.abortSignal(signal):request);
      if(signal?.aborted)return;
      if(rpcError)throw rpcError;
      if(data?.error==='invalid_reel'){setError('Enter a valid direct Instagram Reel link.');return;}
      const next=data?.status;
      const prize=prizeForTier(data?.prize_tier);
      setPrizeTitle(prize?.title ?? null);
      setSavedReel(normalizeInstagramReel(data?.reel_url));
      setStatus((next==='eligible'&&prize)||next==='requested'||next==='delivered'?next:'unavailable');
    } catch {
      if(!signal?.aborted){setError(submit?'Could not confirm the request. Refresh its status before retrying.':'Could not check your reward. Try again.');if(!submit)setStatus('error');}
    } finally { if(!signal?.aborted)setBusy(false); }
  },[matchId]);
  useEffect(()=>{const controller=new AbortController();void getClaim(false,null,controller.signal);return()=>controller.abort();},[getClaim]);
  return <div className="mt-3 space-y-3">
    {busy&&<p role="status" className="text-sm text-violet-800">Checking reward…</p>}
    {prizeTitle&&<p className="text-sm font-bold">{prizeTitle}</p>}
    {canProvideReel&&<form className="space-y-3" onSubmit={e=>{e.preventDefault();if(canonical&&consent&&!busy)void getClaim(true,canonical);}}>
      <label className="block space-y-1 text-sm font-semibold"><span>Your public Instagram Reel link</span>
        <input type="url" inputMode="url" autoComplete="off" maxLength={2048} required value={reelInput} onChange={e=>setReelInput(e.target.value)} placeholder="https://www.instagram.com/reel/…" className="min-h-11 w-full rounded-xl border border-violet-300 bg-white p-3 text-sm text-neutral-950 focus-visible:outline-2 focus-visible:outline-violet-700"/>
      </label>
      {reelInput&&!canonical&&<p className="text-xs text-red-800">Copy the direct link from your public Instagram Reel.</p>}
      <label className="flex items-start gap-2 text-xs leading-relaxed"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)} required className="mt-0.5 size-4 shrink-0 accent-violet-700"/> <span>This is my own Reel. I agree to share its link privately with Photogram's reward team for review.</span></label>
      <button type="submit" disabled={busy||!canonical||!consent} className="min-h-11 w-full rounded-xl bg-violet-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">{status==='requested'?'Add Reel link':'Claim prize'}</button>
    </form>}
    {savedReel&&<a href={savedReel} target="_blank" rel="noopener noreferrer" className="block text-sm font-semibold underline break-all">View submitted Reel</a>}
    {status==='requested'&&<p role="status" className="rounded-lg bg-white px-3 py-2 text-sm font-semibold">{savedReel||!prizeTitle?'Request received. The Photogram team will review your reward.':'Request received. Add your Reel link for review.'}</p>}
    {status==='delivered'&&<p role="status" className="rounded-lg bg-white px-3 py-2 text-sm font-semibold">The Photogram team marked your reward as delivered.</p>}
    {status==='unavailable'&&<p className="text-sm">This reward is not eligible or has already been claimed by another verified winner.</p>}
    {error&&<p role="alert" className="text-sm text-red-800">{error}</p>}
    {status!==null&&<button type="button" disabled={busy} onClick={()=>void getClaim(false)} className="min-h-11 rounded-lg border border-violet-300 px-3 text-sm font-semibold disabled:opacity-50">Refresh claim status</button>}
    <p className="text-xs text-violet-800">Promotion is reviewed and fulfilled manually. Your Reel must be public and owned by you. Never share passwords, OTPs or payment. <Link href="/report" className="font-semibold underline">Contact support</Link> for corrections.</p>
  </div>;
}
