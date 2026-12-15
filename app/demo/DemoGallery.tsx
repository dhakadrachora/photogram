'use client';

import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Heart, MessageCircle, Grid3X3, Search, X } from 'lucide-react';
import { demoProfiles, type DemoGroup } from './data';

type Person = (typeof demoProfiles)[number];
type SamplePost = Person['posts'][number];
const PAGE_SIZE = 12;
const badge = 'inline-flex shrink-0 items-center rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-950';
const button = 'rounded-lg border border-neutral-300 px-4 py-2 text-sm font-semibold hover:bg-neutral-50 focus-visible:outline-2 focus-visible:outline-sky-600';
function Avatar({person, large=false}:{person:Person;large?:boolean}) {
  const hue=person.hue;
  return <svg viewBox="0 0 100 100" role="img" aria-label="Illustrated fictional avatar" className={large?'h-[82px] w-[82px] shrink-0 rounded-full md:h-36 md:w-36':'h-11 w-11 shrink-0 rounded-full'}><circle cx="50" cy="50" r="50" fill={`hsl(${hue} 45% 88%)`}/><path d="M9 100c1-22 16-36 41-36s40 14 41 36" fill={`hsl(${hue} 48% 38%)`}/><ellipse cx="50" cy="43" rx="23" ry="28" fill="#e5b795"/>{person.group==='women'?<path d="M25 71C11 37 18 12 50 12c31 0 40 25 25 59L69 37 36 28 30 71Z" fill="#49352e"/>:<path d="M26 43C18 17 37 10 55 12c21 1 31 15 20 29L65 28 35 30Z" fill="#49352e"/>}<circle cx="41" cy="44" r="2.2" fill="#4a352e"/><circle cx="59" cy="44" r="2.2" fill="#4a352e"/><path d="M44 56q6 5 12 0" stroke="#9a6250" strokeWidth="2" fill="none" strokeLinecap="round"/></svg>;
}
function Artwork({post}:{post:SamplePost}){
 const h=post.hue;
 return <svg viewBox="0 0 300 300" role="img" aria-label="Sample illustration" className="block aspect-square w-full"><rect width="300" height="300" fill={`hsl(${h} 45% 86%)`}/><circle cx="212" cy="76" r="36" fill="#fff3ce"/><path d="M0 201 77 110 158 194 227 124 300 211V300H0Z" fill={`hsl(${h} 35% 54%)`}/><path d="M0 245Q66 169 149 224T300 215V300H0Z" fill={`hsl(${h} 42% 30%)`}/><path d="M0 270Q120 233 300 268V300H0Z" fill={`hsl(${h} 32% 69%)`}/></svg>;
}
function toggle<T>(items:ReadonlySet<T>, value:T){const n=new Set(items);if(n.has(value))n.delete(value);else n.add(value);return n;}

export default function DemoGallery(){
 const {user}=useAuth();
 const [view,setView]=useState<'posts'|'people'>('posts');
 const [group,setGroup]=useState<DemoGroup|'all'>('all');
 const [search,setSearch]=useState('');
 const [page,setPage]=useState(0);
 const [selected,setSelected]=useState<number|null>(null);
 const [opened,setOpened]=useState<string|null>(null);
 const [relations,setRelations]=useState<'followers'|'following'|null>(null);
 const [likes,setLikes]=useState<ReadonlySet<string>>(new Set());
 const [follows,setFollows]=useState<ReadonlySet<number>>(new Set());
 const heading=useRef<HTMLHeadingElement>(null);
 const profile=selected===null?undefined:demoProfiles[selected];
 useEffect(()=>{heading.current?.focus({preventScroll:true});},[selected]);
 function openProfile(id:number){setSelected(id);setOpened(null);setRelations(null);window.scrollTo({top:0});}
 function back(){setSelected(null);setOpened(null);setRelations(null);}
 const q=search.trim().toLowerCase().replace(/^@/,'');
 const filtered=demoProfiles.filter(p=>(group==='all'||p.group===group)&&(!q||[p.name,p.handle,p.interest].some(s=>s.toLowerCase().includes(q))));
 const posts=filtered.flatMap(person=>person.posts.map(post=>({person,post})));
 const followers=profile?demoProfiles.filter(p=>p.follows.includes(profile.id)):[];
 const total=view==='posts'?posts.length:filtered.length;
 const personRow=(p:Person)=><button key={p.id} type="button" className="flex w-full items-center gap-3 rounded-lg p-3 text-left hover:bg-neutral-50" onClick={()=>openProfile(p.id)}><Avatar person={p}/><span className="min-w-0 flex-1"><strong className="block truncate text-sm">{p.handle}</strong><span className="block truncate text-sm text-neutral-600">{p.name}</span></span><span className={badge}>Demo</span></button>;
 function postCard(person:Person,post:SamplePost){
  return <article key={post.id} className="overflow-hidden border-b border-neutral-200 bg-white sm:rounded-xl sm:border">
   <div className="flex items-center gap-3 p-3"><button type="button" className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={()=>openProfile(person.id)}><Avatar person={person}/><span className="min-w-0"><strong className="block truncate text-sm">{person.handle}</strong><span className="text-xs text-neutral-600">{person.name}</span></span></button><span className={badge}>Demo Post</span></div>
   <Artwork post={post}/>
   <div className="space-y-2 p-3"><div className="flex items-center gap-4"><button type="button" aria-label="Toggle sample like" aria-pressed={likes.has(post.id)} onClick={()=>setLikes(prev=>toggle(prev,post.id))}><Heart size={25} className={likes.has(post.id)?'fill-rose-600 text-rose-600':'text-neutral-900'}/></button><MessageCircle size={24} aria-hidden="true"/><span className="text-xs text-neutral-600">Sample interactions</span></div><p className="text-sm font-semibold">{post.likesFrom.length+Number(likes.has(post.id))} demo likes</p><p className="text-sm"><strong>{person.handle}</strong> {post.caption}</p><p className="text-xs font-semibold text-neutral-600">Demo comments</p>{post.comments.map(c=><p key={c.who} className="text-sm"><button type="button" className="font-semibold" onClick={()=>openProfile(c.who)}>{demoProfiles[c.who].handle}</button> {c.body}</p>)}</div>
  </article>;
 }
 return <section aria-label="Fictional demo community" className="mx-auto min-h-dvh max-w-4xl bg-white pb-16 text-neutral-900">
  <header className="flex items-center justify-between gap-2 border-b border-neutral-200 px-4 py-3"><button type="button" onClick={back} aria-label="Back to demo feed" className="p-1"><ArrowLeft size={22}/></button><h1 ref={heading} tabIndex={-1} className="min-w-0 truncate font-semibold">{profile?profile.handle:'Demo community'}</h1><Link href={user?'/explore':'/login?mode=signup'} className="shrink-0 text-sm font-semibold text-sky-700">{user?'Real community':'Sign up'}</Link></header>
  <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs leading-5 text-amber-950"><strong>Demo · Fictional profiles.</strong> 100 sample profiles, 200 sample posts. Illustrations and interactions are simulated; they do not affect real accounts.</div>
  {profile?<><div className="pg-profile"><div className="pg-profile-head"><Avatar person={profile} large/><div className="pg-profile-details"><div className="pg-profile-controls"><span>{profile.handle}</span><span className={badge}>Demo Profile</span></div><div className="pg-profile-stats"><div><strong>{profile.posts.length}</strong><span>Posts</span></div><button type="button" onClick={()=>setRelations('followers')}><strong>{followers.length}</strong><span>Demo followers</span></button><button type="button" onClick={()=>setRelations('following')}><strong>{profile.follows.length}</strong><span>Demo following</span></button></div><button type="button" aria-pressed={follows.has(profile.id)} className={follows.has(profile.id)?button:'rounded-lg bg-sky-700 px-4 py-2 text-sm font-semibold text-white'} onClick={()=>setFollows(prev=>toggle(prev,profile.id))}>{follows.has(profile.id)?'Unfollow demo':'Follow demo'}</button></div><div className="pg-profile-bio"><strong>{profile.name}</strong><p>{profile.interest}</p><p className="text-xs text-neutral-600">Fictional sample creator</p></div></div>
  {relations&&<section className="my-4 rounded-xl border border-neutral-200"><div className="flex items-center justify-between border-b p-3"><h2 className="font-semibold">Demo {relations}</h2><button type="button" aria-label="Close list" onClick={()=>setRelations(null)}><X size={20}/></button></div>{(relations==='followers'?followers:profile.follows.map(id=>demoProfiles[id])).map(personRow)}</section>}
  <div className="flex justify-center border-t border-neutral-200 py-3"><Grid3X3 size={21} aria-label="Demo photo grid"/></div><div className="pg-photo-grid grid grid-cols-3">{profile.posts.map(post=><button key={post.id} type="button" aria-label={'Open sample post '+post.title} onClick={()=>setOpened(post.id)} className="relative overflow-hidden bg-neutral-100"><Artwork post={post}/><span className="absolute bottom-1 left-1 rounded bg-white px-1 text-[10px] font-bold">Demo</span></button>)}</div>
  {opened&&<section className="mx-auto mt-4 max-w-[520px]"><div className="flex justify-end"><button type="button" className={button} onClick={()=>setOpened(null)}>Close post</button></div>{profile.posts.filter(p=>p.id===opened).map(p=>postCard(profile,p))}</section>}</div></>:<div className="px-3 pt-4 sm:px-6"><div className="flex gap-2 border-b border-neutral-200"><button type="button" aria-pressed={view==='posts'} className={'flex-1 py-3 text-sm font-semibold '+(view==='posts'?'border-b-2 border-neutral-900':'text-neutral-500')} onClick={()=>{setView('posts');setPage(0);}}>Demo Posts (200)</button><button type="button" aria-pressed={view==='people'} className={'flex-1 py-3 text-sm font-semibold '+(view==='people'?'border-b-2 border-neutral-900':'text-neutral-500')} onClick={()=>{setView('people');setPage(0);}}>Demo Profiles (100)</button></div><label className="my-4 flex items-center gap-2 rounded-lg bg-neutral-100 px-3"><Search size={18} className="text-neutral-500"/><input type="search" value={search} onChange={e=>{setSearch(e.target.value);setPage(0);}} placeholder="Search demo profiles" className="w-full bg-transparent py-3 text-base outline-none"/></label><div className="mb-4 flex flex-wrap gap-2">{([['all','All'],['men','Men'],['women','Women']] as const).map(([v,label])=><button key={v} type="button" aria-pressed={group===v} className={button+(group===v?' bg-neutral-100':'')} onClick={()=>{setGroup(v);setPage(0);}}>{label}</button>)}</div><p role="status" className="mb-3 text-xs text-neutral-600">{total} sample {view==='posts'?'posts':'profiles'}</p>
  {view==='posts'?<div className="mx-auto max-w-[540px] space-y-4">{posts.slice(page*PAGE_SIZE,(page+1)*PAGE_SIZE).map(({person,post})=>postCard(person,post))}</div>:<div className="grid gap-1 sm:grid-cols-2">{filtered.slice(page*PAGE_SIZE,(page+1)*PAGE_SIZE).map(personRow)}</div>}
  <div className="my-5 flex justify-between gap-2">{page>0&&<button type="button" className={button} onClick={()=>{setPage(p=>p-1);window.scrollTo({top:0});}}>Previous</button>}{(page+1)*PAGE_SIZE<total&&<button type="button" className={button} onClick={()=>{setPage(p=>p+1);window.scrollTo({top:0});}}>Next</button>}</div></div>}
 </section>;
}
