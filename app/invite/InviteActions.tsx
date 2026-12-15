'use client';
import {useState} from 'react';

const url='https://photogramweb.online/invite?utm_source=member_invite&utm_medium=share&utm_campaign=founding_members';
const message='Join me on Photogram! Share photos, follow friends and chat. Create a free account in your browser:';
export default function InviteActions(){
 const [notice,setNotice]=useState('');
 async function copy(){try{await navigator.clipboard.writeText(url);setNotice('Invitation link copied.')}catch{setNotice('Select and copy the link below.');}}
 async function share(){if(typeof navigator.share!=='function'){await copy();return;}try{await navigator.share({title:'Join Photogram',text:message,url});}catch(e){if(!(e instanceof Error && e.name==='AbortError'))await copy();}}
 return <section className="space-y-3 rounded-xl border border-neutral-200 p-4"><h2 className="font-semibold text-neutral-900">Send an invitation</h2>
 <div className="flex flex-wrap gap-2">
 <a className="rounded-lg bg-emerald-700 px-4 py-3 text-sm font-semibold text-white" href={'https://wa.me/?text='+encodeURIComponent(message+' '+url)} target="_blank" rel="noopener noreferrer">WhatsApp</a>
 <button type="button" className="rounded-lg bg-sky-700 px-4 py-3 text-sm font-semibold text-white" onClick={share}>Share link</button>
 <button type="button" className="rounded-lg border border-neutral-300 px-4 py-3 text-sm font-semibold text-neutral-900" onClick={copy}>Copy link</button></div>
 <input aria-label="Invitation link" className="w-full rounded-lg border border-neutral-200 bg-white p-2 text-sm text-neutral-700" value={url} readOnly onFocus={e=>e.currentTarget.select()}/>
 <p role="status" className="text-sm text-neutral-600">{notice}</p></section>
}
