'use client';

import { useEffect, useState } from 'react';
import { Check, Circle, CheckCircle2 } from 'lucide-react';
import type { Profile } from '@/lib/types';
import { supabase } from '@/lib/supabase';

function requirements(profile: Profile, followers: number) {
  return [
    { label: 'Choose a username', done: /^[a-z0-9._]{3,30}$/.test(profile.username || '') && !/^user_[a-f0-9]{20}$/.test(profile.username || '') },
    { label: 'Add your name', done: (profile.full_name || '').trim().length >= 2 && (profile.full_name || '').trim().toLowerCase() !== 'photogram user' },
    { label: 'Add a profile photo', done: /^https:\/\/[^\s]+$/i.test((profile.avatar_url || '').trim()) },
    { label: 'Write a bio (10+ characters)', done: (profile.bio || '').trim().length >= 10 },
    { label: 'Reach 100 followers (' + followers + '/100)', done: followers >= 100 },
  ];
}

function CompleteMark() {
  return <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-1 text-xs font-medium text-sky-800" title="Profile completed; identity not independently verified"><CheckCircle2 aria-hidden="true" size={15} /> Profile complete</span>;
}

export function ProfileCompletionBadge({ profile, followers }: { profile: Profile; followers: number }) {
  const complete = requirements(profile, followers).every(item => item.done);
  const [confirmed, setConfirmed] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    setConfirmed(null);
    if (!complete) return;
    void (async () => {
      try {
        const { data, error } = await supabase.from('profile_completion_badges').select('user_id').eq('user_id', profile.id).maybeSingle();
        if (active && !error && data?.user_id === profile.id) setConfirmed(profile.id);
      } catch { /* optional feature; no badge on failure */ }
    })();
    return () => { active = false; };
  }, [profile.id, complete]);
  return complete && confirmed === profile.id ? <CompleteMark /> : null;
}

export function ProfileCompletionCard({ profile, followers, onEdit }: { profile: Profile; followers: number; onEdit: () => void }) {
  const items = requirements(profile, followers);
  const count = items.filter(item => item.done).length;
  const complete = count === items.length;
  const [status, setStatus] = useState<'checking' | 'ready' | 'claimed' | 'unavailable'>('checking');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  useEffect(() => {
    let active = true;
    setStatus('checking');
    setMessage('');
    void (async () => {
      try {
        const { data, error } = await supabase.from('profile_completion_badges').select('user_id').eq('user_id', profile.id).maybeSingle();
        if (active) setStatus(error ? 'unavailable' : data?.user_id === profile.id ? 'claimed' : 'ready');
      } catch { if (active) setStatus('unavailable'); }
    })();
    return () => { active = false; };
  }, [profile.id, complete]);

  async function claim() {
    if (!complete || busy || status !== 'ready') return;
    setBusy(true);
    setMessage('');
    try {
      const { data, error } = await supabase.from('profile_completion_badges').insert({user_id: profile.id}).select('user_id').single();
      if (!error && data?.user_id === profile.id) { setStatus('claimed'); return; }
      if (error?.code === '23505') {
        const existing = await supabase.from('profile_completion_badges').select('user_id').eq('user_id', profile.id).maybeSingle();
        if (!existing.error && existing.data?.user_id === profile.id) { setStatus('claimed'); return; }
      }
      setMessage('Could not claim the badge. Save your profile and try again.');
    } catch { setMessage('Badge claim unavailable. Please try again.'); }
    finally { setBusy(false); }
  }
  return (
    <section className="mx-4 my-5 space-y-3 rounded-2xl border border-sky-200 bg-white p-4 text-neutral-900">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">Complete your profile</h2>{complete && status === 'claimed' ? <CompleteMark /> : <span className="text-sm font-semibold text-sky-700">{count * 20}%</span>}</div>
      <div role="progressbar" aria-label="Profile completion" aria-valuenow={count*20} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-neutral-200"><div className="h-full rounded-full bg-sky-600" style={{width: (count*20)+'%'}} /></div>
      <p className="text-xs text-neutral-600">Complete your profile and reach at least 100 followers to claim a free blue Profile Complete badge. This is not identity verification or an admin privilege.</p>
      <ul className="grid gap-2 text-sm sm:grid-cols-2">{items.map(item => <li key={item.label} className="flex items-center gap-2">{item.done ? <Check size={16} className="text-emerald-600" aria-hidden="true" /> : <Circle size={16} className="text-neutral-400" aria-hidden="true" />}{item.label}</li>)}</ul>
      {!complete && count === 4 && followers < 100 ? <p className="text-sm text-sky-800">Reach 100 followers to unlock your free badge.</p> : !complete ? <button type="button" onClick={onEdit} className="rounded-lg bg-sky-700 px-4 py-2 text-sm font-semibold text-white">Complete profile</button> : status === 'claimed' ? <p className="text-sm text-sky-800">Free badge claimed!</p> : status === 'ready' ? <button type="button" onClick={claim} disabled={busy} className="rounded-lg bg-sky-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Claiming…' : 'Claim free blue badge'}</button> : <p className="text-sm text-neutral-600">{status === 'checking' ? 'Checking badge availability…' : 'Badge claim is not available yet. Your profile progress is saved.'}</p>}
      {message && <p role="status" className="text-sm text-neutral-700">{message}</p>}
    </section>
  );
}
