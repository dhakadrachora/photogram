'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Camera } from 'lucide-react';
import { dailyPhoto } from '@/lib/dailyPhoto';
import { useAuth } from '@/context/AuthContext';

export default function DailyPhotoChallenge({ full = false }: { full?: boolean }) {
  const { user, isLoading } = useAuth();
  const [challenge, setChallenge] = useState<ReturnType<typeof dailyPhoto> | null>(null);
  const [notice, setNotice] = useState('');
  useEffect(() => {
    const update = () => setChallenge(dailyPhoto());
    update();
    const timer = window.setInterval(update, 30000);
    window.addEventListener('focus', update);
    return () => { window.clearInterval(timer); window.removeEventListener('focus', update); };
  }, []);
  if (!challenge) return <p className="p-3 text-xs text-neutral-500" role="status">Loading today's photo prompt…</p>;
  const link = 'https://photogramweb.online/daily-photo?utm_source=member_share&utm_medium=organic_social&utm_campaign=daily_photo';
  const message = 'Join today’s Photogram photo challenge: ' + challenge.title + '. Share your own photo with #' + challenge.tag + '.';
  async function share() {
    try {
      if (navigator.share) { await navigator.share({ title: 'Photogram Daily Photo', text: message, url: link }); return; }
      await navigator.clipboard.writeText(message + ' ' + link);
      setNotice('Challenge invitation copied.');
    } catch (error) {
      if (!(error instanceof Error && error.name === 'AbortError')) setNotice('Use the WhatsApp link to share the challenge.');
    }
  }
  return <section className={full ? 'space-y-3 rounded-2xl border border-sky-200 bg-white p-5 text-neutral-900' : 'mx-3 mt-3 space-y-2 rounded-xl border border-sky-200 bg-white p-4 text-neutral-900 sm:mx-0'}>
    <div className="flex items-center gap-2"><Camera className="size-5 text-sky-700" aria-hidden="true" /><h2 className="font-semibold">Daily Photo Challenge</h2></div>
    <p className="text-xs text-neutral-500">{challenge.date} · India time · #{challenge.tag}</p>
    <h3 className="text-lg font-semibold">{challenge.title}</h3>
    <p lang="hi" className="text-sm font-medium text-neutral-800">{challenge.hi}</p>
    <p className="text-sm text-neutral-600">{challenge.tip} A new prompt arrives every day.</p>
    <div className="flex flex-wrap gap-2">
      {user ? <button type="button" onClick={() => window.dispatchEvent(new CustomEvent('pg-create-photo', {detail:{hashtag:challenge.tag}}))} className="rounded-lg bg-sky-700 px-3 py-2 text-sm font-semibold text-white">Post my photo</button>
        : !isLoading && <Link href="/login?mode=signup&next=%2Fdaily-photo" className="rounded-lg bg-sky-700 px-3 py-2 text-sm font-semibold text-white">Join free</Link>}
      <Link href={'/explore?q=' + encodeURIComponent('#' + challenge.tag)} className="rounded-lg border border-neutral-300 px-3 py-2 text-sm font-semibold">See entries</Link>
      <button type="button" onClick={share} className="rounded-lg border border-neutral-300 px-3 py-2 text-sm font-semibold">Share</button>
      <a href={'https://wa.me/?text='+encodeURIComponent(message+' '+link)} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-neutral-300 px-3 py-2 text-sm font-semibold text-emerald-700">WhatsApp</a>
    </div>
    {!full && <Link href="/daily-photo" className="inline-block text-sm text-sky-700 underline">How it works</Link>}
    <p role="status" className="text-xs text-neutral-600">{notice}</p>
  </section>;
}
