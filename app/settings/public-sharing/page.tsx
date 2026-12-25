'use client';
import Link from 'next/link';
import {useEffect,useState} from 'react';
import {useAuth} from '@/context/AuthContext';
import {supabase} from '@/lib/supabase';
type Creator={slug:string;alias:string;note:string};
const isCreator=(v:unknown):v is Creator=>Boolean(v&&typeof v==='object'&&'slug' in v&&typeof v.slug==='string'&&/^[0-9a-f]{32}$/.test(v.slug)&&'alias' in v&&typeof v.alias==='string'&&'note' in v&&typeof v.note==='string');
const action='min-h-11 rounded-xl border border-neutral-300 px-4 py-2 text-sm font-semibold focus-visible:outline-2 disabled:opacity-50';
export default function PublicSharingSettings(){
 const {user}=useAuth();const [current,setCurrent]=useState<Creator|null>(null),[alias,setAlias]=useState(''),[note,setNote]=useState(''),[agreed,setAgreed]=useState(false),[ready,setReady]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 useEffect(()=>{const controller=new AbortController();setReady(false);setCurrent(null);setAlias('');setNote('');setAgreed(false);setMessage('');
  if(!user?.id)return;
  void(async()=>{try{const {data,error}=await supabase.rpc('photogram_public_creator_mine').abortSignal(controller.signal);if(controller.signal.aborted)return;if(error||data!==null&&!isCreator(data)){setMessage('Public sharing is unavailable. Your member profile remains private.');return;}if(isCreator(data)){setCurrent(data);setAlias(data.alias);setNote(data.note);}setReady(true);}catch{if(!controller.signal.aborted)setMessage('Could not load sharing settings.');}})();
  return()=>controller.abort();
 },[user?.id]);
 async function change(publish:boolean){
  if(!ready||busy||!user?.id||publish&&!agreed)return;
  setBusy(true);setMessage('');
  try{const {data,error}=await supabase.rpc('photogram_public_creator_set',{p_alias:publish?alias:null,p_note:publish?note:null,p_publish:publish});
   if(error||publish&&!isCreator(data))throw Error('Unavailable');
   setCurrent(isCreator(data)?data:null);setAgreed(false);
   if(!publish){setAlias('');setNote('');setMessage('Public creator link removed. Search/social copies may take time to disappear.');}
   else setMessage('Public creator link published. Previously published links are withdrawn.');
  }catch{setMessage('Could not confirm public sharing status. Reopen settings before retrying; the last request may have changed the page.');}finally{setBusy(false);}
 }
 return <section className="mx-auto max-w-xl space-y-5 px-4 py-6 pb-28"><Link href="/settings" className="text-sm underline">← Account settings</Link><h1 className="text-2xl font-bold">Optional public creator page</h1><p className="text-sm leading-relaxed">Your ordinary member profile stays separate. Publish only an alias and your own creative note, never your real name, contact information, location or another person's information. Anyone may view a public link, including people you have blocked in the member app. Search engines and social services may cache it even after you withdraw it.</p>
 {current&&<div className="rounded-xl border border-neutral-300 p-4"><p className="font-semibold">Your public page is active</p><Link className="break-all text-sm underline" prefetch={false} href={'/public/creator/'+current.slug}>Open public creator card</Link><button className={action+' ml-2'} disabled={busy} type="button" onClick={()=>void change(false)}>Withdraw public page</button></div>}
 <form onSubmit={e=>{e.preventDefault();void change(true);}} className="space-y-4 rounded-xl border border-neutral-200 p-4">
 <label className="block text-sm font-medium">Public alias (3–32 characters)<input value={alias} maxLength={32} minLength={3} required disabled={!ready||busy} onChange={e=>{setAlias(e.target.value);setAgreed(false);}} className="mt-1 block min-h-11 w-full rounded-lg border px-3" placeholder="e.g. CloudSketcher" autoComplete="off"/></label>
 <label className="block text-sm font-medium">Your original creative note (80–300 characters)<textarea value={note} minLength={80} maxLength={300} required disabled={!ready||busy} rows={4} onChange={e=>{setNote(e.target.value);setAgreed(false);}} className="mt-1 block w-full rounded-lg border p-3" placeholder="Describe the kinds of photos or art you like making. No links or private details."/><span className="text-xs">{note.length}/300</span></label>
 <div className="rounded-lg bg-neutral-50 p-3 break-words"><p className="text-xs font-semibold">Public preview (text only)</p><p className="font-semibold">{alias||'Your alias'}</p><p className="whitespace-pre-wrap text-sm">{note||'Your creative note'}</p></div>
 <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={agreed} disabled={!ready||busy} onChange={e=>setAgreed(e.target.checked)} className="mt-1 size-5 shrink-0"/>I am 18 or older, this is my own public alias and original note, and I explicitly agree to make this text public and discoverable by web search. I understand caches and copies may remain after withdrawal.</label>
 <button type="submit" disabled={!ready||busy||!agreed||alias.trim().length<3||note.trim().length<80} className={action+' bg-neutral-900 text-white'}>{busy?'Saving…':current?'Publish updated public card':'Publish public creator card'}</button></form>
 {message&&<p role="status" className="text-sm">{message}</p>}
 <p className="text-sm">To share an anonymous completed Battle, open its result in Past. Both participants must separately opt in. No private photos, profiles, comments or reward information are published.</p>
 </section>;
}
