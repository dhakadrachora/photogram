'use client';
import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';

const reasons = [['spam','Spam'],['harassment','Harassment'],['unsafe_content','Unsafe content'],['impersonation','Impersonation'],['other','Other']] as const;

export default function SafetyActions({ target, username, post, onBlocked }: {target:string;username:string;post?:string;onBlocked?:()=>void}) {
  const uid = useAuth().user?.id;
  const [mode,setMode] = useState<'none'|'report'|'block'>('none');
  const [known,setKnown] = useState(false);
  const [wasBlocked,setWasBlocked] = useState(false);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState('');
  const [reason,setReason] = useState('spam');
  useEffect(()=>{
    const abort = new AbortController();
    setKnown(false); setWasBlocked(false); setMode('none'); setMessage('');
    if (!uid || uid===target) return;
    void (async()=>{
      try {
        const found=await supabase.from('user_blocks').select('blocked_id').eq('blocker_id',uid).eq('blocked_id',target).abortSignal(abort.signal).maybeSingle();
        if (!abort.signal.aborted && !found.error) {setWasBlocked(Boolean(found.data));setKnown(true);}
      } catch {}
    })();
    return ()=>abort.abort();
  }, [uid,target]);
  if (!uid || uid===target || !known) return null;
  async function submit() {
    if (!uid || busy || mode==='none') return;
    setBusy(true);setMessage('');
    try {
      if (mode==='report') {
        const {error}=await supabase.from('content_reports').insert(post?{post_id:post,reason}:{profile_id:target,reason});
        if (error?.code==='23505') {setMessage('You already reported this.');setMode('none');return;}
        if (error) throw error;
        setMessage('Report saved for moderation.');
      } else {
        const result=wasBlocked ? await supabase.from('user_blocks').delete().eq('blocker_id',uid).eq('blocked_id',target) : await supabase.from('user_blocks').insert({blocked_id:target,blocked_username:username});
        if (result.error && (wasBlocked || result.error.code!=='23505')) throw result.error;
        setMessage(wasBlocked?'Account unblocked.':'Account blocked.');
        if (!wasBlocked) onBlocked?.();
        setWasBlocked(!wasBlocked);
      }
      setMode('none');
    } catch {setMessage(mode==='report'?'Report could not be saved. Try again.':'Block setting could not be saved. Try again.');}
    finally {setBusy(false);}
  }
  return <div className="space-y-2 p-3 text-sm">
    <div className="flex flex-wrap items-center gap-4">
      <button type="button" className="font-semibold text-red-600" onClick={()=>{setMode('report');setMessage('');}}>Report {post?'post':'profile'}</button>
      <button type="button" className="font-semibold text-red-600" onClick={()=>{setMode('block');setMessage('');}}>{wasBlocked?'Unblock account':'Block account'}</button>
    </div>
    {mode==='report'&&<label className="block"><span>Reason for report </span><select className="rounded border p-1 text-neutral-900" value={reason} onChange={e=>setReason(e.target.value)}>{reasons.map(([key,name])=><option key={key} value={key}>{name}</option>)}</select></label>}
    {mode==='block'&&<p className="text-neutral-400">{wasBlocked?'This account can interact with you again.':'While signed in, this hides the account’s posts and prevents direct messages between you.'}</p>}
    {mode!=='none'&&<div className="flex gap-3">
      <button type="button" disabled={busy} className="rounded-lg bg-red-700 px-3 py-1 text-white" onClick={()=>void submit()}>{mode==='report'?'Submit report':wasBlocked?'Confirm unblock':'Confirm block'}</button>
      <button type="button" disabled={busy} onClick={()=>setMode('none')}>Cancel</button>
    </div>}
    {message&&<p role="status">{message}</p>}
  </div>;
}
