'use client';
import { Suspense,useEffect,useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import {Search,Swords} from 'lucide-react';
import { usePeopleSearch } from '@/hooks/usePeopleSearch';
import { useAuth } from '@/context/AuthContext';
import { suggestedProfiles } from '@/lib/suggestedProfiles';
import { VerifiedBadge } from '@/components/common/VerifiedBadge';

function People(){
 const {user}=useAuth();const params=useSearchParams();
 const [query,setQuery]=useState(params.get('q')||'');
 const {people,pending,failed}=usePeopleSearch(query);
 const [suggestions,setSuggestions]=useState<typeof people>([]);
 const [suggestionStatus,setSuggestionStatus]=useState<"loading"|"ready"|"error">("loading");
 const [attempt,retrySuggestions]=useState(0);
 useEffect(()=>{setQuery(params.get('q')||'')},[params]);
 useEffect(()=>{if(!user?.id)return;let active=true;const controller=new AbortController();
   setSuggestionStatus("loading");
   const timeout=window.setTimeout(()=>controller.abort(),12000);
   Promise.resolve(suggestedProfiles(user.id).limit(25).abortSignal(controller.signal)).then(({data,error})=>{
     if(!active)return;
     if(error){setSuggestionStatus("error");return;}
     setSuggestions((data||[]) as typeof people);setSuggestionStatus("ready");
   }).catch(()=>{if(active)setSuggestionStatus("error")}).finally(()=>window.clearTimeout(timeout));
   return()=>{active=false;controller.abort();window.clearTimeout(timeout)};
 },[user?.id,attempt]);
 const rows=(query.trim()?people:suggestions).filter(p=>p.id!==user?.id);
 return <div className="pg-page-frame space-y-4 py-6"><header><h1 className="text-3xl font-bold">Find people</h1><p className="mt-1 text-sm text-neutral-600">Find friends for your next Battle.</p></header>
   <label className="flex items-center gap-2 rounded-xl border border-neutral-200 bg-white p-3"><Search size={20}/><input type="search" className="w-full outline-none" placeholder="Name or @username" aria-label="Search people" value={query} onChange={e=>setQuery(e.target.value)}/></label>
   <p role="status" className="text-sm text-neutral-600">{query.trim()?(pending?'Searching…':failed?'Search unavailable. Try again.':!rows.length?'No matching people.':''):suggestionStatus==='loading'?'Loading people…':suggestionStatus==='error'?'Could not load suggestions.':rows.length?'Suggested people':'No suggestions yet.'}</p>
   {!query.trim()&&suggestionStatus==='error'&&<button type="button" className="pg-secondary-action" onClick={()=>retrySuggestions(n=>n+1)}>Retry</button>}
   <div className="grid gap-2 sm:grid-cols-2">{rows.map((p,index)=><Link prefetch={false} key={p.id} href={'/profile/'+encodeURIComponent(p.username)} className="flex items-center gap-3 rounded-xl border border-neutral-200 bg-white p-3">
      <Image width={52} height={52} loading={index<4?"eager":"lazy"} src={p.avatar_url||'/avatar-default.svg'} alt="" className="size-13 rounded-full bg-neutral-100 object-cover"/><span className="min-w-0 flex-1"><span className="flex items-center gap-1 font-bold truncate">{p.full_name||p.username}{p.is_verified&&<VerifiedBadge small/>}</span><span className="block truncate text-sm text-neutral-600">@{p.username}</span></span><Swords size={18}/>
   </Link>)}</div><Link href="/battle" className="pg-primary-action">Battle Arena</Link></div>;
}
export default function Explore(){return <Suspense fallback={<p className="p-5">Loading people…</p>}><People/></Suspense>}
