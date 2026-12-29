'use client';
import {isUploadedDp} from '@/lib/profilePhoto';

import { useEffect, useState } from 'react';
import { Check, Circle, CheckCircle2, ChevronDown, CircleUserRound } from 'lucide-react';
import type { Profile } from '@/lib/types';
import { supabase } from '@/lib/supabase';

function requirements(profile: Profile, followers: number) {
  return [
    { label: 'Choose a username', done: /^[a-z0-9._]{3,30}$/.test(profile.username || '') && !/^user_[a-f0-9]{20}$/.test(profile.username || '') },
    { label: 'Add your name', done: (profile.full_name || '').trim().length >= 2 && (profile.full_name || '').trim().toLowerCase() !== 'photogram user' },
    { label: 'Add a profile photo', done: isUploadedDp(profile.avatar_url,profile.id) },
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
  const basics = items.slice(0, 4);
  const count = basics.filter(item => item.done).length;
  const complete = count === basics.length && followers >= 100;
  const [status, setStatus] = useState<'checking' | 'ready' | 'claimed' | 'unavailable'>('checking');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  useEffect(() => {
    let active = true;
    setStatus('checking');
    setMessage('');
    if (!complete) return;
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
  if (complete && status === 'claimed') return <div className="pg-badge-confirmed"><CompleteMark /></div>;

  return (
    <section className="pg-completion" aria-labelledby="pg-completion-title">
      <div className="pg-completion-heading">
        <span className="pg-completion-icon"><CircleUserRound size={21} aria-hidden="true" /></span>
        <div className="min-w-0">
          <h2 id="pg-completion-title">{count < 4 ? 'Complete your profile' : 'Your profile is complete'}</h2>
          <p>{count < 4 ? `${count} of 4 profile details added` : followers < 100 ? `${followers.toLocaleString()} of 100 followers for the badge` : 'You reached the badge goal'}</p>
        </div>
        {count < 4 && <button type="button" onClick={onEdit} className="pg-secondary-action">Finish setup</button>}
        {complete && status === 'ready' && <button type="button" onClick={claim} disabled={busy} className="pg-primary-action">{busy ? 'Claiming…' : 'Claim badge'}</button>}
      </div>
      <div role="progressbar" aria-label={count < 4 ? 'Profile setup' : 'Badge follower goal'} aria-valuenow={count < 4 ? count : Math.min(followers,100)} aria-valuemin={0} aria-valuemax={count < 4 ? 4 : 100} className="pg-completion-progress"><div style={{width: (count < 4 ? count * 25 : Math.min(followers,100))+'%'}} /></div>
      <details className="pg-completion-details">
        <summary><ChevronDown size={16} /> {count < 4 ? 'View checklist' : 'About the badge'}</summary>
        {count < 4 && <ul>{basics.map(item => <li key={item.label}>{item.done ? <Check size={16} aria-label="Done" /> : <Circle size={16} aria-label="Not done" />}{item.label}</li>)}</ul>}
        <p>Complete the four steps and reach 100 followers to unlock the free Profile Complete badge. It does not verify your identity or grant admin access.</p>
      </details>
      {complete && status !== 'ready' && <p role="status">{status === 'checking' ? 'Checking badge availability…' : 'Badge claim is unavailable right now. Your profile is still complete.'}</p>}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
