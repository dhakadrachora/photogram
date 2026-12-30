'use client';
import Link from 'next/link';
import {useEffect, useState} from 'react';
import {themes} from '../photo-challenge-ideas/themes';

const url='https://photogramweb.online/invite?utm_source=member_invite&utm_medium=share&utm_campaign=founding_members';
const message='Join me on Photogram! Share photos, follow friends and chat. Create a free account in your browser:';
function selectedTheme(search: string) {
 const params=new URLSearchParams(search);
 if(params.get('utm_source')!=='challenge')return null;
 const match=/^theme([1-8])_(hi|en)$/.exec(params.get('utm_content') || '');
 if(!match)return null;
 return {theme:themes[Number(match[1])-1], hindi:match[2]==='hi'};
}

export default function InviteActions(){
 const [chosen,setChosen]=useState<ReturnType<typeof selectedTheme>>(null);
 useEffect(()=>{setChosen(selectedTheme(window.location.search));},[]);
 const [notice,setNotice]=useState('');
 async function copy(){try{await navigator.clipboard.writeText(url);setNotice('Invitation link copied.')}catch{setNotice('Select and copy the link below.');}}
 async function share(){if(typeof navigator.share!=='function'){await copy();return;}try{await navigator.share({title:'Join Photogram',text:message,url});}catch(e){if(!(e instanceof Error && e.name==='AbortError'))await copy();}}
 return <>
 {chosen && <section className="space-y-3 rounded-2xl border border-neutral-200 bg-white p-5">
   <h2 className="text-xl font-bold text-neutral-950">{chosen.hindi ? 'आपका फोटो चैलेंज' : 'Your photo challenge'}</h2>
   <h3 className="font-semibold">{chosen.theme.name}</h3>
   <p>{chosen.theme.prompt}</p>
   <p className="text-sm" lang={chosen.hindi?'hi':'en'}>{chosen.hindi?'दोस्त का यूज़रनेम पूछें। साइन इन करके एक-दूसरे को फॉलो करें और बैटल का निमंत्रण स्वीकार करें। तभी 24 घंटे शुरू होंगे।':'Ask for your friend’s username, sign in and follow each other. The 24 hours start once the in-app Battle invitation is accepted.'}</p>
   <Link href="/battle" className="inline-flex rounded-xl bg-neutral-950 px-4 py-3 font-semibold text-white">{chosen.hindi?'बैटल खोलें':'Open Battles'}</Link>
 </section>}
 <section className="space-y-3 rounded-xl border border-neutral-200 p-4"><h2 className="font-semibold text-neutral-900">Send an invitation</h2>
 <div className="flex flex-wrap gap-2">
 <a className="rounded-lg bg-emerald-700 px-4 py-3 text-sm font-semibold text-white" href={'https://wa.me/?text='+encodeURIComponent(message+' '+url)} target="_blank" rel="noopener noreferrer">WhatsApp</a>
 <button type="button" className="rounded-lg bg-sky-700 px-4 py-3 text-sm font-semibold text-white" onClick={share}>Share link</button>
 <button type="button" className="rounded-lg border border-neutral-300 px-4 py-3 text-sm font-semibold text-neutral-900" onClick={copy}>Copy link</button></div>
 <input aria-label="Invitation link" className="w-full rounded-lg border border-neutral-200 bg-white p-2 text-sm text-neutral-700" value={url} readOnly onFocus={e=>e.currentTarget.select()}/>
 <p role="status" className="text-sm text-neutral-600">{notice}</p></section></>;
}
