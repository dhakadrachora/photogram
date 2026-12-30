'use client';

import { useState } from 'react';
import { challengeInvitation, themes } from './themes';

const hindiThemes = [
  'सूरज ढलने से आधा घंटा पहले अपनी फोटो लें। देखते हैं कौन प्राकृतिक रोशनी का बेहतर इस्तेमाल करता है।',
  'त्योहार के लिए एक रंग चुनें। उसी रंग का कुर्ता, दुपट्टा या जैकेट पहनकर सादी दीवार के सामने फोटो लें। रंग का सबसे अच्छा इस्तेमाल कौन करता है?',
  'ब्लैक एंड व्हाइट पोर्ट्रेट लें। चेहरे के हावभाव और परछाइयों पर ध्यान दें।',
  'मिरर सेल्फी लें। फ्रेम में किसी और का चेहरा, पता या निजी कागज़ न दिखे। सबसे अच्छी फ्रेमिंग चुनें।',
  'पुरानी शर्ट या स्कार्फ को नए अंदाज़ में पहनें। बिना कुछ खरीदे कमर तक की फोटो लें। कौन सबसे अलग लुक बना पाता है?',
  'बगीचे या आँगन में अपनी फोटो लें। कौन आसपास की हरियाली को बेहतर तरीके से दिखाता है?',
  'खिड़की के पास बिना फ्लैश के फोटो लें। देखें किसके चेहरे पर रोशनी सबसे अच्छी पड़ती है।',
  'एक जैसा पोज़ तय करें और अलग-अलग जगह फोटो लें। घर का पता न दिखाएँ। सबसे दिलचस्प जगह कौन चुनता है?',
];

export default function ChallengePicker() {
  const [themeIndex, setThemeIndex] = useState(0);
  const [notice, setNotice] = useState('');
  const [hindi, setHindi] = useState(false);
  const draft = hindi ? [
    'चलो Photogram पर एक फोटो बैटल खेलें!',
    hindiThemes[themeIndex],
    'अपनी असली फोटो DP पर लगाकर एक-दूसरे को फॉलो करते हैं। चैलेंज स्वीकार होते ही 24 घंटे की वोटिंग शुरू होगी।',
    'https://photogramweb.online/battle',
  ].join('\n') : challengeInvitation(themeIndex);

  const invitation = draft.replace('https://photogramweb.online/battle', 'https://photogramweb.online/invite?utm_source=challenge&utm_medium=share&utm_campaign=portrait&utm_content=theme' + (themeIndex + 1) + (hindi ? '_hi' : '_en'));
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
    <p className="text-sm leading-relaxed">Choose a theme for a 24-hour Battle, then send the invitation to a friend. This prepares a message only; it does not create a Battle or cast any votes.</p>
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="space-y-1 text-sm font-semibold">Theme
        <select className="block w-full rounded-xl border border-neutral-300 bg-white p-3 text-neutral-900" value={themeIndex} onChange={e=>{setThemeIndex(Number(e.target.value));setNotice('');}}>
          {themes.map((item,i)=><option value={i} key={item.name}>{item.name}</option>)}
        </select>
      </label>
      <div className="space-y-1 text-sm font-semibold">Voting duration
        <p className="rounded-xl border border-neutral-200 bg-white p-3 text-neutral-900">24 hours after acceptance</p>
      </div>
    </div>
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-semibold" lang="hi">
      <input type="checkbox" className="h-5 w-5 accent-neutral-900" checked={hindi} onChange={e=>{setHindi(e.target.checked);setNotice('');}} />
      हिंदी में निमंत्रण बनाएँ
    </label>
    <textarea lang={hindi ? 'hi' : 'en'} aria-label="Challenge invitation" readOnly value={invitation} onFocus={e=>e.currentTarget.select()} rows={8} className="w-full rounded-xl border border-neutral-300 bg-white p-3 text-sm text-neutral-800" />
    <div className="flex flex-wrap gap-2">
      <button type="button" onClick={copy} className="rounded-xl border border-neutral-400 bg-white px-4 py-3 font-semibold text-neutral-900">Copy invitation</button>
      <a href={'https://wa.me/?text='+encodeURIComponent(invitation)} target="_blank" rel="noopener noreferrer" className="pg-challenge-share rounded-xl bg-emerald-700 px-4 py-3 font-semibold text-white">Share on WhatsApp</a>
    </div>
    <p role="status" className="text-sm text-neutral-700">{notice}</p>
  </section>;
}
