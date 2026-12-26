'use client';
import Link from 'next/link';
import {useEffect,useState} from 'react';
import {supabase} from '@/lib/supabase';
type Consent={mine:boolean;published:boolean;slug?:string|null};
function statusValue(v:unknown):Consent|null{
 if(!v||typeof v!=='object'||!('mine' in v)||typeof v.mine!=='boolean'||!('published' in v)||typeof v.published!=='boolean')return null;
 const slug='slug' in v&&typeof v.slug==='string'&&/^[0-9a-f]{32}$/.test(v.slug)?v.slug:null;
 if(v.published&&!slug)return null;return {mine:v.mine,published:v.published,slug};
}
export default function PublicBattleSharing({matchId}:{matchId:string}){
 const [open,setOpen]=useState(false),[agreed,setAgreed]=useState(false),[state,setState]=useState<Consent|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[reload,setReload]=useState(0);
 useEffect(()=>{if(!open)return;const c=new AbortController();setState(null);setMessage('');
  void(async()=>{try{const {data,error}=await supabase.rpc('photogram_public_battle_mine',{p_battle:matchId}).abortSignal(c.signal);if(c.signal.aborted)return;const v=statusValue(data);if(error||!v)throw Error('Unavailable');setState(v);}catch{if(!c.signal.aborted)setMessage('Public sharing is unavailable for this result.');}})();
  return()=>c.abort();
 },[open,matchId,reload]);
 async function setConsent(publish:boolean){
  if(!state||busy||publish&&!agreed)return;setBusy(true);setMessage('');
  try{const {data,error}=await supabase.rpc('photogram_public_battle_set',{p_battle:matchId,p_publish:publish});const v=statusValue(data);if(error||!v)throw Error('Unavailable');setState(v);setAgreed(false);setMessage(publish?(v.published?'Both participants approved: public score card is active.':'Your choice is recorded. The card remains unavailable until the other player separately approves.'):'Consent withdrawn. The public link is disabled; search or social caches may take time to disappear.');}
  catch{setMessage('Could not change consent. Please refresh status.');}finally{setBusy(false);}
 }
 const button='min-h-11 rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm font-semibold disabled:opacity-50';
 return <details className="mt-3 rounded-xl border border-neutral-200 p-3" onToggle={e=>setOpen(e.currentTarget.open)}>
  <summary className="cursor-pointer font-semibold">Optional public result card</summary>
  {open&&<div className="mt-3 space-y-3 text-sm"><p>Only anonymous Player A/B labels and final vote totals are shared. No photos, names, profiles or voter information. Both participants must separately consent. Once public, anyone can view or search for the card. Copies and search/social caches may persist after either player withdraws.</p>
  {state?.published&&state.slug&&<Link href={'/public/result/'+state.slug} prefetch={false} className="block min-h-11 break-all py-2 font-semibold underline">Open or share the public result</Link>}
  {state?.mine&&!state.published&&<p role="status">You approved. The card is still private or unavailable.</p>}
  {state&&!state.mine&&<><label className="flex gap-2"><input type="checkbox" checked={agreed} onChange={e=>setAgreed(e.target.checked)} className="size-5 shrink-0"/>I am 18 or older and explicitly agree to publish and permit indexing of this anonymous final-score card, with no personal information.</label><button className={button} disabled={busy||!agreed} type="button" onClick={()=>void setConsent(true)}>Approve public card</button></>}
  {state&&(state.mine||state.published)&&<button className={button} disabled={busy} type="button" onClick={()=>void setConsent(false)}>Withdraw consent</button>}
  <button className={button} disabled={busy} type="button" onClick={()=>setReload(x=>x+1)}>Refresh status</button>
  {message&&<p role="status">{message}</p>}</div>}
 </details>;
}
