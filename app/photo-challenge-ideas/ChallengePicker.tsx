'use client';

import { useState } from 'react';
import { challengeInvitation, themes } from './themes';

export default function ChallengePicker() {
  const [themeIndex, setThemeIndex] = useState(0);
  const [duration, setDuration] = useState<'1' | '6' | '24'>('6');
  const [notice, setNotice] = useState('');
  const invitation = challengeInvitation(themeIndex, duration);

  async function copy() {
    try {
      await navigator.clipboard.writeText(invitation);
      setNotice('Challenge invitation copied.');
    } catch {
      setNotice('Select and copy the invitation below.');
    }
  }
  return <section className="space-y-4 rounded-3xl border border-neutral-200 bg-neutral-50 p-5 sm:p-7" aria-labelledby="challenge-picker">
    <h2 id="challenge-picker" className="text-xl font-bold text-neutral-900">Make a challenge invitation</h2>
    <p className="text-sm leading-relaxed">Choose a theme and a round length, then send the invitation to a friend. This prepares a message only; it does not create a Battle or cast any votes.</p>
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="space-y-1 text-sm font-semibold">Theme
        <select className="block w-full rounded-xl border border-neutral-300 bg-white p-3 text-neutral-900" value={themeIndex} onChange={e=>{setThemeIndex(Number(e.target.value));setNotice('');}}>
          {themes.map((item,i)=><option value={i} key={item.name}>{item.name}</option>)}
        </select>
      </label>
      <label className="space-y-1 text-sm font-semibold">Voting duration
        <select className="block w-full rounded-xl border border-neutral-300 bg-white p-3 text-neutral-900" value={duration} onChange={e=>{setDuration(e.target.value as '1' | '6' | '24');setNotice('');}}>
          <option value="1">1 hour</option><option value="6">6 hours</option><option value="24">24 hours</option>
        </select>
      </label>
    </div>
    <textarea aria-label="Challenge invitation" readOnly value={invitation} onFocus={e=>e.currentTarget.select()} rows={8} className="w-full rounded-xl border border-neutral-300 bg-white p-3 text-sm text-neutral-800" />
    <div className="flex flex-wrap gap-2">
      <button type="button" onClick={copy} className="rounded-xl border border-neutral-400 bg-white px-4 py-3 font-semibold text-neutral-900">Copy invitation</button>
      <a href={'https://wa.me/?text='+encodeURIComponent(invitation)} target="_blank" rel="noopener noreferrer" className="pg-challenge-share rounded-xl bg-emerald-700 px-4 py-3 font-semibold text-white">Share on WhatsApp</a>
    </div>
    <p role="status" className="text-sm text-neutral-700">{notice}</p>
  </section>;
}
