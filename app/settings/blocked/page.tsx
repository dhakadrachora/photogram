'use client';
import Link from 'next/link';
import { useEffect,useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';

type Block = {blocked_id:string;blocked_username:string};
export default function BlockedAccountsPage(){
  const {user,isLoading}=useAuth();
  const uid=user?.id;
  const [rows,setRows]=useState<Block[]>([]);
  const [pending,setPending]=useState(true);
  const [active,setActive]=useState('');
  const [msg,setMsg]=useState('');
  useEffect(()=>{
    setRows([]);setMsg('');setPending(Boolean(uid));
    if(!uid)return;
    const c=new AbortController();
    void (async()=>{
      try{
        const {data,error}=await supabase.from('user_blocks').select('blocked_id,blocked_username').eq('blocker_id',uid).order('created_at',{ascending:false}).abortSignal(c.signal);
        if(c.signal.aborted)return;
        if(error)setMsg('The blocked accounts list is unavailable.');
        else setRows(data||[]);
      }catch{if(!c.signal.aborted)setMsg('The blocked accounts list is unavailable.');}
      finally{if(!c.signal.aborted)setPending(false);}
    })();
    return()=>c.abort();
  },[uid]);
  async function unblock(target:string){
    if(!uid||active)return;
    setActive(target);setMsg('');
    try{
      const {error}=await supabase.from('user_blocks').delete().eq('blocker_id',uid).eq('blocked_id',target);
      if(error)throw error;
      setRows(prev=>prev.filter(row=>row.blocked_id!==target));
      setMsg('Account unblocked.');
    }catch{setMsg('Could not unblock this account.');}
    finally{setActive('');}
  }
  return <main className="mx-auto max-w-lg space-y-4 px-4 py-8">
    <Link href="/settings" className="text-sky-700 underline">Back to settings</Link>
    <h1 className="text-xl font-semibold">Blocked accounts</h1>
    {isLoading||pending?<p>Loading…</p>:!uid?<Link href="/login?next=/settings/blocked">Sign in to manage blocked accounts.</Link>:rows.length?<ul className="divide-y">{rows.map(row=><li className="flex items-center justify-between py-3" key={row.blocked_id}><span>@{row.blocked_username}</span><button type="button" disabled={Boolean(active)} className="font-semibold text-red-700" onClick={()=>void unblock(row.blocked_id)}>Unblock</button></li>)}</ul>:!msg&&<p>No blocked accounts.</p>}
    {msg&&<p role="status">{msg}</p>}
  </main>;
}
