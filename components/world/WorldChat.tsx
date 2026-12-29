'use client';

import { VerifiedBadge } from '@/components/common/VerifiedBadge';

import Link from 'next/link';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { Globe2, Send, Share2, ArrowDown, Search } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';

type Author = {username:string;is_verified?:boolean};
type Row = {id:string;user_id:string;created_at:string;body:string;profiles:Author|null};
const day = 86400000;
const pageSize = 60;
const fields = 'id,user_id,created_at,body,profiles(username,is_verified)';
const alive = (row:Row) => Date.parse(row.created_at)+day>Date.now();
const order = (a:Row,b:Row) => a.created_at.localeCompare(b.created_at)||a.id.localeCompare(b.id);

async function readWorldPage(before?: Row) {
  let query = supabase.from('world_messages').select(fields)
    .gte('created_at',new Date(Date.now()-day).toISOString());
  if (before) query = query.or(`created_at.lt.${before.created_at},and(created_at.eq.${before.created_at},id.lt.${before.id})`);
  const controller=new AbortController();
  const timeout=window.setTimeout(()=>controller.abort(),12000);
  try {
    const {data,error} = await query.order('created_at',{ascending:false}).order('id',{ascending:false}).limit(pageSize).abortSignal(controller.signal);
    if (error) throw error;
    return (data ?? []) as unknown as Row[];
  } finally {window.clearTimeout(timeout);}
}

export default function WorldChat({ embedded = false }: { embedded?: boolean }) {
  const Heading = embedded ? 'h2' : 'h1';
  const {user}=useAuth();
  const [rows,setRows]=useState<Row[]>([]);
  const [more,setMore]=useState(false);
  const [draft,setDraft]=useState('');
  const [busy,setBusy]=useState(false);
  const [status,setStatus]=useState('Connecting…');
  const [feedback,setFeedback]=useState('');
  const [loading,setLoading]=useState(true);
  const [jump,setJump]=useState(false);
  const [search,setSearch]=useState('');
  const [matches,setMatches]=useState<Author[]>([]);
  const scroll=useRef<HTMLDivElement>(null);
  const follow=useRef(true);
  const sending=useRef(false);
  const adding=useRef(false);
  const loadedPages=useRef(1);
  const revision=useRef(0);
  const merge=useCallback((batch:Row[])=>{
    setRows(old=>{
      const map=new Map(old.map(row=>[row.id,row]));
      for(const row of batch) map.set(row.id,row);
      return Array.from(map.values()).filter(alive).sort(order);
    });
  },[]);

  useEffect(()=>{
    if(!user?.id)return;
    let stopped=false, online=false, refreshing=false, lastUpdated=0, timer:number|undefined;
    loadedPages.current=1;
    setRows([]);setMore(false);setLoading(true);
    const refresh=async()=>{
      if(stopped||refreshing||adding.current||sending.current)return;
      refreshing=true;
      const started=revision.current;
      try {
        // Re-read the whole history window the member has opened. Merging only
        // new rows left deleted/blocked messages on screen after a missed event.
        let page=await readWorldPage();
        const snapshot=[...page];
        for(let index=1;index<loadedPages.current&&page.length===pageSize;index++){
          page=await readWorldPage(page[page.length-1]);
          snapshot.push(...page);
        }
        if(stopped)return;
        if(started!==revision.current||sending.current||adding.current){schedule();return;}
        const unique=new Map(snapshot.map(row=>[row.id,row]));
        setRows([...unique.values()].filter(alive).sort(order));
        setMore(page.length===pageSize);
        lastUpdated=Date.now();
        setLoading(false);
        setStatus(online?'Live':'Reconnecting…');
      }catch{
        if(!stopped){setLoading(false);setStatus('Unable to load · retrying');online=false;}
      }finally{refreshing=false;}
    };
    const schedule=()=>{
      if(timer!==undefined||document.hidden)return;
      timer=window.setTimeout(()=>{timer=undefined;void refresh()},220);
    };
    const channel=supabase.channel(embedded?'world-room-battle':'world-room')
      .on('postgres_changes',{schema:'public',table:'world_messages',event:'INSERT'},schedule)
      .on('postgres_changes',{schema:'public',table:'world_messages',event:'DELETE'},e=>{
        revision.current++;
        setRows(prev=>prev.filter(row=>row.id!==e.old.id));schedule();
      }).subscribe(state=>{
        if(stopped)return;
        online=state==='SUBSCRIBED';
        setStatus(online?'Live':'Reconnecting…');
        if(online)schedule();
      });
    void refresh();
    const fallback=window.setInterval(()=>{if(!online||Date.now()-lastUpdated>30_000)schedule()},12000);
    const expire=window.setInterval(()=>setRows(prev=>prev.every(alive)?prev:prev.filter(alive)),1000);
    window.addEventListener('online',schedule);
    document.addEventListener('visibilitychange',schedule);
    return ()=>{stopped=true;clearTimeout(timer);clearInterval(expire);clearInterval(fallback);
      window.removeEventListener('online',schedule);document.removeEventListener('visibilitychange',schedule);
      void supabase.removeChannel(channel);};
  },[user?.id,merge,embedded]);

  const newest=rows.at(-1)?.id;
  useLayoutEffect(()=>{
    const box=scroll.current;
    if(!box||!newest)return;
    // Never scroll the document or an ancestor while following new messages.
    if(follow.current)box.scrollTop=box.scrollHeight;
    else setJump(true);
  },[newest]);

  const older=async()=>{
    if(adding.current||!rows.length)return;
    adding.current=true;
    const first=rows[0];
    revision.current++;
    try {
      const batch=await readWorldPage(first);
      const box=scroll.current, oldHeight=box?.scrollHeight||0,top=box?.scrollTop||0;
      loadedPages.current++;
      merge(batch);
      setMore(batch.length===pageSize);
      requestAnimationFrame(()=>{if(box)box.scrollTop=top+box.scrollHeight-oldHeight;});
    }catch{setFeedback('Could not load older messages. Try again.');}
    finally{adding.current=false;revision.current++;}
  };

  useEffect(()=>{
    const handle=search.trim().replace(/^@/,'').toLowerCase();
    setMatches([]);
    if(!/^[a-z0-9._]{1,30}$/.test(handle))return;
    const abort=new AbortController();
    const timer=setTimeout(async()=>{
      const {QA_IDS}=await import('@/lib/discovery');
      const {data}=await supabase.from('profiles').select('username,is_verified').not('id','in',QA_IDS)
        .ilike('username',handle.replaceAll('_','\\_')+'%').order('username').limit(8).abortSignal(abort.signal);
      if(!abort.signal.aborted)setMatches(data||[]);
    },220);
    return ()=>{clearTimeout(timer);abort.abort()};
  },[search]);

  async function send(event:FormEvent){
    event.preventDefault();
    const body=draft.trim();
    if(!body||sending.current||!user)return;
    sending.current=true;revision.current++;setBusy(true);setFeedback('');
    try{
      const {data,error}=await supabase.from('world_messages').insert({body}).select(fields).single();
      if(error){
        setFeedback(error.message.includes('BLOCKED_TEXT')?'Please remove abusive language. आपका मैसेज नहीं भेजा गया।':
          error.message.includes('SLOW_DOWN')?'Wait two seconds between messages.':
          error.message.includes('TEXT_REQUIRED')?'Write a text message.':'Message not sent. Check your connection.');
        return;
      }
      follow.current=true;setJump(false);
      merge([data as unknown as Row]);setDraft('');
    }catch{setFeedback('Could not confirm delivery. Check the chat before retrying.')}
    finally{sending.current=false;revision.current++;setBusy(false);}
  }
  async function share(){
    const url=location.origin+'/world';
    try{
      if(navigator.share){await navigator.share({title:'Photogram World Chat',url});return;}
      await navigator.clipboard.writeText(url);setFeedback('World Chat link copied.');
    }catch(err){if((err as Error).name!=='AbortError')window.prompt('Copy World Chat link',url);}
  }

  return <section id={embedded ? "world-chat" : undefined} aria-labelledby="world-chat-heading" className={`pg-chat pg-world relative flex w-full min-w-0 flex-col overflow-hidden border-x border-neutral-200 bg-white text-neutral-900 ${embedded ? 'pg-world-embedded scroll-mt-20 rounded-3xl border shadow-sm' : 'md:border'}`}>
    <header className="pg-chat-header shrink-0 border-b border-neutral-200 p-4">
      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
        <Globe2 className="size-5 shrink-0 text-neutral-700" aria-hidden/>
        <div className="min-w-max flex-1"><Heading id="world-chat-heading" className="text-xl font-semibold">World Chat</Heading><span className="text-xs text-teal-800">{status}</span></div>
        {embedded && <Link href="/world" className="inline-flex min-h-11 shrink-0 items-center whitespace-nowrap px-1 text-sm font-semibold text-emerald-800 underline underline-offset-4">Full chat</Link>}
        <button type="button" onClick={share} aria-label="Share World Chat" className="inline-flex size-11 shrink-0 items-center justify-center gap-2 rounded-full bg-neutral-100 text-sm sm:w-auto sm:px-4"><Share2 size={16} aria-hidden="true"/><span className="hidden sm:inline">Share</span></button>
      </div>
      <p className="my-2 text-xs leading-5 text-neutral-600">Visible to all signed-in members · Text only · Each message expires after 24 hours. Keep it respectful.</p>
      <label className="flex items-center gap-2 rounded-xl bg-neutral-100 px-3"><Search size={16}/><input type="search" aria-label="Find by username" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Find @username" maxLength={31} className="w-full bg-transparent py-2 text-base outline-none"/></label>
      {search && <div className="max-h-32 overflow-y-auto">{matches.map(person=><Link className="block p-2 text-teal-800" key={person.username} href={'/profile/'+encodeURIComponent(person.username)}>@{person.username} {person.is_verified === true && <VerifiedBadge small />}</Link>)}</div>}
    </header>
    <div ref={scroll} role="log" aria-label="World messages" tabIndex={0} className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-y-contain p-4 [overflow-anchor:none] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-700" onScroll={e=>{
      const b=e.currentTarget;follow.current=b.scrollHeight-b.scrollTop-b.clientHeight<72;if(follow.current)setJump(false);
    }}>
      {more&&rows.length>0&&<button onClick={older} className="mx-auto block text-sm text-teal-800">Earlier messages</button>}
      {!rows.length&&<p className="py-10 text-center text-neutral-600">{loading?'Loading messages…':status.startsWith('Unable')?status:'No messages in the last 24 hours. Start the conversation.'}</p>}
      {rows.map(row=><article key={row.id} className={'w-fit max-w-[85%] rounded-2xl px-4 py-2 '+(row.user_id===user?.id?'ml-auto bg-neutral-50':'bg-neutral-100')}>
        <div className="flex flex-wrap items-baseline gap-3">{row.profiles&&<Link className="break-all text-sm font-semibold text-teal-800" href={'/profile/'+encodeURIComponent(row.profiles.username)}>@{row.profiles.username} {row.profiles.is_verified === true && <VerifiedBadge small />}</Link>}
        <time dateTime={row.created_at} className="text-[11px] text-neutral-600">{new Date(row.created_at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</time></div>
        <p dir="auto" className="mt-1 whitespace-pre-wrap [overflow-wrap:anywhere]">{row.body}</p>
      </article>)}
    </div>
    {jump&&<button className="mx-auto flex shrink-0 items-center rounded-full bg-teal-800 px-3 py-1 text-sm text-white" onClick={()=>{if(scroll.current)scroll.current.scrollTop=scroll.current.scrollHeight;follow.current=true;setJump(false)}}><ArrowDown size={14}/>Latest</button>}
    {status.startsWith('Unable')&&rows.length>0&&<p role="status" className="shrink-0 px-4 py-1 text-sm text-amber-800">{status}</p>}
    {feedback&&<p role="status" className="shrink-0 px-4 py-1 text-sm text-amber-800">{feedback}</p>}
    <form onSubmit={send} className="flex shrink-0 items-center gap-3 border-t border-neutral-200 p-3">
      <input className="min-w-0 flex-1 rounded-full bg-neutral-100 px-4 py-3 text-base" aria-label="World message" placeholder="Message everyone…" value={draft} disabled={busy} maxLength={500} onChange={e=>{setDraft(e.target.value);setFeedback('')}}/>
      <button type="submit" disabled={busy||!draft.trim()} aria-label="Send to World Chat" className="pg-chat-send rounded-full p-3 disabled:opacity-40"><Send size={19}/></button>
    </form>
  </section>
}
