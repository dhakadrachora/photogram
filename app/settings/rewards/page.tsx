'use client';

import Link from 'next/link';
import { useEffect,useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { prizeForTier } from '@/lib/friendBattles';
import { normalizeInstagramReel } from '@/lib/instagramReel';

type QueueStatus='requested'|'delivered';
type Reward={battle_id:string;username:string;winner_votes:number;other_votes:number;prize_tier:number|null;reel_url:string|null;requested_at:string;status:QueueStatus;delivered_at:string|null};

function OwnerQueue(){
  const [status,setStatus]=useState<QueueStatus>('requested');
  const [offset,setOffset]=useState(0);
  const [revision,setRevision]=useState(0);
  const [rows,setRows]=useState<Reward[]>([]);
  const [allowed,setAllowed]=useState<boolean|null>(null);
  const [more,setMore]=useState(false);
  const [loading,setLoading]=useState(true);
  const [active,setActive]=useState<string|null>(null);
  const [confirmId,setConfirmId]=useState<string|null>(null);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  useEffect(()=>{
    const controller=new AbortController();
    setLoading(true);setRows([]);setMore(false);setError('');setConfirmId(null);
    void(async()=>{
      try{
        const {data,error:rpcError}=await supabase.rpc('photogram_battle_reward_admin_list',{p_status:status,p_offset:offset}).abortSignal(controller.signal);
        if(controller.signal.aborted)return;
        if(rpcError)throw rpcError;
        setAllowed(data?.allowed===true);
        if(data?.allowed===true){setRows(Array.isArray(data.items)?data.items:[]);setMore(data.has_more===true);}
      }catch{if(!controller.signal.aborted){setAllowed(null);setError('Could not load reward requests.');}}
      finally{if(!controller.signal.aborted)setLoading(false);}
    })();
    return()=>controller.abort();
  },[status,offset,revision]);
  async function delivered(id:string){
    if(active||confirmId!==id)return;
    setActive(id);setError('');setNotice('');
    try{
      const {data,error:rpcError}=await supabase.rpc('photogram_battle_reward_mark_delivered',{p_battle:id});
      if(rpcError||data!==true)throw new Error('Update unavailable');
      setConfirmId(null);setNotice('Gift marked as delivered.');setOffset(0);setRevision(r=>r+1);
    }catch{setError('Could not confirm delivery. Refresh the queue before retrying.');}
    finally{setActive(null);}
  }
  return <>
    {loading&&<p role="status">Loading reward requests…</p>}
    {allowed===false&&<p>You are not authorized to manage Battle rewards.</p>}
    {allowed===true&&<>
      <p className="text-sm text-neutral-700">Review verified Battle wins and open each submitted Reel. Confirm the winner owns the public Reel before arranging genuine promotion. Mark delivered only after actual fulfillment.</p>
      <div className="flex flex-wrap gap-2" aria-label="Reward filters">
        {(['requested','delivered'] as const).map(value=><button type="button" key={value} aria-pressed={status===value} disabled={!!active} onClick={()=>{setStatus(value);setOffset(0);setConfirmId(null);setNotice('');}} className={`min-h-11 rounded-xl border px-4 font-semibold ${status===value?'bg-neutral-900 text-white':'border-neutral-200 bg-white'}`}>{value==='requested'?'Pending':'Delivered'}</button>)}
        <button type="button" disabled={loading||!!active} onClick={()=>setRevision(r=>r+1)} className="min-h-11 rounded-xl border border-neutral-200 px-4">Refresh</button>
      </div>
      {!loading&&!rows.length&&!error&&<p className="text-sm text-neutral-700">No {status==='requested'?'pending':'delivered'} reward requests.</p>}
      <ul className="space-y-3">
        {rows.map(row=>{const reel=normalizeInstagramReel(row.reel_url);const ready=!!reel||row.prize_tier===null;return <li key={row.battle_id} className="space-y-2 rounded-xl border border-neutral-200 bg-white p-4">
          <p className="font-semibold">@{row.username}</p>
          <p className="text-sm font-bold">{prizeForTier(row.prize_tier)?.title ?? "Legacy reward"}</p>
          <p className="text-sm text-neutral-800">{row.winner_votes}–{row.other_votes} votes · Margin {row.winner_votes-row.other_votes}</p>
          <p className="text-xs text-neutral-600">Requested: {new Date(row.requested_at).toLocaleString()}</p>
          {row.delivered_at&&<p className="text-xs text-neutral-600">Delivered: {new Date(row.delivered_at).toLocaleString()}</p>}
          {reel?<a href={reel} target="_blank" rel="noopener noreferrer" className="block break-all text-sm font-semibold text-sky-700 underline">Open Instagram Reel</a>:row.prize_tier!==null&&<p className="text-sm text-amber-800">Waiting for winner’s Reel link.</p>}
          <Link href={`/battle?match=${encodeURIComponent(row.battle_id)}`} className="block text-sm font-semibold text-sky-700 underline">Review Battle result</Link>
          {row.status==='requested'&&ready&&(confirmId===row.battle_id?<div className="space-y-2 rounded-lg bg-neutral-50 p-3">
            <p className="text-sm font-medium">Confirm only if the winner owns the Reel and you have actually fulfilled the promotion reward.</p>
            <div className="flex flex-wrap gap-2"><button type="button" disabled={!!active} onClick={()=>void delivered(row.battle_id)} className="min-h-11 rounded-lg bg-neutral-900 px-3 py-2 text-sm font-semibold text-white">Confirm delivery</button><button type="button" disabled={!!active} onClick={()=>setConfirmId(null)} className="min-h-11 rounded-lg border px-3 py-2 text-sm">Cancel</button></div>
          </div>:<button type="button" disabled={!!active} onClick={()=>setConfirmId(row.battle_id)} className="min-h-11 rounded-lg border border-neutral-200 px-3 text-sm font-semibold">Mark delivered</button>)}
        </li>})}
      </ul>
      {(more||offset>0)&&<div className="flex gap-2"><button type="button" disabled={!offset||loading||!!active} onClick={()=>setOffset(o=>Math.max(0,o-50))} className="min-h-11 rounded-lg border px-3 disabled:opacity-50">Previous</button><button type="button" disabled={!more||loading||!!active} onClick={()=>setOffset(o=>o+50)} className="min-h-11 rounded-lg border px-3 disabled:opacity-50">Next</button></div>}
    </>}
    {error&&<p role="alert" className="text-sm text-red-800">{error} {!loading&&<button type="button" onClick={()=>setRevision(r=>r+1)} className="underline">Try again</button>}</p>}
    {notice&&<p role="status" className="text-sm text-green-800">{notice}</p>}
  </>;
}

export default function RewardsPage(){
  const {user,isLoading}=useAuth();
  return <main className="mx-auto max-w-xl space-y-4 px-4 py-8 pb-24">
    <Link href="/settings" className="text-sm font-semibold text-sky-700 underline">Back to settings</Link>
    <h1 className="text-2xl font-bold">Battle rewards</h1>
    {isLoading?<p role="status">Loading…</p>:!user?.id?<Link href="/login?next=/settings/rewards" className="text-sky-700 underline">Sign in to continue</Link>:<OwnerQueue key={user.id}/>}
  </main>;
}
