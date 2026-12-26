import Link from 'next/link';
import BattleRules from '@/components/battle/BattleRules';
import { Clock3, Gift, Swords, Trophy } from 'lucide-react';

export default function PublicBattleIntro({returnTo = '/battle'}: {returnTo?: string}) {
  const signupHref = '/login?mode=signup&next=' + encodeURIComponent(returnTo);
  const loginHref = '/login?next=' + encodeURIComponent(returnTo);
  const questions = [
    ['When can I see the score?', 'In a new round, vote to see the totals or wait for voting to close.'],
    ['Can I vote twice?', 'Each eligible account has one vote per match. Switching sides before the deadline moves your vote. You cannot vote for yourself.'],
    ['What happens when the timer ends?', 'Voting closes. Open Past to see the final score once the result is confirmed. A tie has no winner.'],
  ];
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: questions.map(([name, text]) => ({'@type':'Question', name, acceptedAnswer:{'@type':'Answer', text}})),
    '@id': 'https://photogramweb.online/battle#page',
    url: 'https://photogramweb.online/battle',
    name: 'Online Photo Contest Voting: 1v1 Battles | Photogram',
    description: 'Play a free online photo contest with a mutual friend. Choose a timed 1v1 Battle, let eligible members vote and see the winner when voting closes.',
    isPartOf: { '@id': 'https://photogramweb.online/#website' },
    publisher: { '@id': 'https://photogramweb.online/#organization' },
  };
  return <main className="mx-auto max-w-3xl space-y-5 px-4 py-8 sm:px-8 sm:py-14">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
    <nav className="flex items-center justify-between gap-3 text-sm font-semibold"><Link href="/">Photogram</Link><Link href="/help#battles" className="underline underline-offset-4">Battle guide</Link></nav>
    <header className="pg-battle-hero rounded-3xl p-6 sm:p-9">
      <Swords size={30} aria-hidden="true" />
      <h1 className="mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">Online Photo Contest: 1v1 Battles with Friends</h1>
      <p className="mt-3 max-w-xl text-base leading-relaxed">Play a free 1v1 photo battle online with someone you follow who follows you back. Both friends agree to use their profile photos, then eligible signed-in Photogram members vote to decide the winner.</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href={signupHref} className="pg-battle-hero-link">Create free account</Link>
        <Link href={loginHref} className="pg-battle-hero-link">Sign in to join Battles</Link>
      </div>
      <p className="mt-3 text-sm leading-relaxed">Play in your browser on mobile or desktop. No app-store download needed.</p>
      {returnTo.startsWith('/battle?match=') && <p className="mt-3 rounded-xl border border-white/30 bg-white/10 p-3 text-sm font-semibold">You’ve opened a shared Battle link. Sign in to return to that exact match, see both consenting players’ profiles and vote if eligible.</p>}
    </header>
    <section className="grid gap-3 sm:grid-cols-2" aria-label="How Battles work">
      <article className="pg-battle-panel rounded-2xl border p-5"><Clock3 className="mb-3 text-indigo-700" aria-hidden="true" /><h2 className="font-bold text-lg">Live countdowns</h2><p className="mt-2 text-sm leading-relaxed text-neutral-700">Choose a 1, 6 or 24 hour round. Voting begins when both friends agree and closes when the timer expires.</p></article>
      <article className="pg-battle-panel rounded-2xl border p-5"><Swords className="mb-3 text-indigo-700" aria-hidden="true" /><h2 className="font-bold text-lg">Fair community voting</h2><p className="mt-2 text-sm leading-relaxed text-neutral-700">Eligible signed-in members get one vote and can switch sides before the deadline. Players cannot vote for their own side.</p></article>
      <article className="pg-battle-panel rounded-2xl border p-5"><Trophy className="mb-3 text-amber-700" aria-hidden="true" /><h2 className="font-bold text-lg">Battle winners</h2><p className="mt-2 text-sm leading-relaxed text-neutral-700">Once voting closes, the participant with more votes wins. Equal scores are a draw. Members can view results in Past. Only public winners with 100 or more votes on their own side appear on the leaderboard.</p></article>
      <article className="pg-battle-reward rounded-2xl border border-violet-200 p-5"><Gift className="mb-3 text-violet-700" aria-hidden="true" /><h2 className="font-bold text-lg">Mystery Box</h2><p className="mt-2 text-sm leading-relaxed text-violet-950">Win an eligible public Battle by receiving at least 100 votes on your own side to unlock a Mystery Box. The Photogram team provides the gift manually.</p></article>
    </section>
    <section className="pg-battle-panel space-y-3 rounded-2xl border p-5" aria-labelledby="start-battle">
      <h2 id="start-battle" className="text-lg font-bold">How to start a photo challenge with a friend</h2>
      <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed text-neutral-700">
        <li><Link href={signupHref} className="font-semibold underline">Create your free Photogram account</Link> or sign in to an existing one.</li>
        <li>Add a profile photo and follow a friend who follows you back. <Link href="/invite" className="font-semibold underline">Invite a friend to Photogram</Link> if they have not joined yet.</li>
        <li>Open Battles, choose your friend and choose a 1, 6 or 24 hour round. Send the invitation; voting starts only after your friend accepts.</li>
        <li>Eligible signed-in members can vote once and change their vote before the deadline. The participant with the most valid votes wins; equal totals are a draw.</li>
      </ol>
      <p className="text-sm leading-relaxed text-neutral-700">A photo Battle compares the profile photos of two consenting members, not an unrestricted photo contest for anonymous uploads. See the rules below before inviting your friend.</p>
      <Link href={signupHref} className="inline-flex min-h-11 items-center rounded-xl border border-neutral-700 px-4 py-2 text-sm font-semibold text-neutral-900 underline underline-offset-4">Start your first photo Battle</Link>
    </section>
    <section lang="hi" className="pg-battle-panel rounded-2xl border p-5">
      <h2 className="text-lg font-bold">दोस्तों के साथ ऑनलाइन फोटो बैटल</h2>
      <p className="mt-2 text-sm leading-relaxed text-neutral-700">Photogram पर मुफ्त खाता बनाकर अपने दोस्त को 1v1 फोटो बैटल का निमंत्रण दें। दोनों की सहमति के बाद योग्य सदस्य वोट कर सकते हैं। समय पूरा होने पर सबसे ज़्यादा वैध वोट वाला खिलाड़ी जीतता है।</p>
      <Link href={signupHref} className="mt-3 inline-block text-sm font-semibold underline">फोटो बैटल शुरू करें</Link>
    </section>
    <section className="pg-battle-panel rounded-2xl border p-5"><h2 className="text-lg font-bold">Need a theme for your photo competition?</h2><p className="mt-2 text-sm leading-relaxed text-neutral-700">Choose from eight portrait challenges and prepare an invitation to share with a friend before you start a round.</p><Link href="/photo-challenge-ideas" className="mt-3 inline-block font-semibold underline">Photo challenge ideas with friends</Link></section>
    <section className="pg-battle-panel space-y-4 rounded-2xl border p-5">
      <h2 className="text-lg font-bold">Battle questions</h2>
      {questions.map(([q,a]) => <div key={q}><h3 className="font-semibold">{q}</h3><p className="mt-1 text-sm leading-relaxed">{a}</p></div>)}
    </section>
    <BattleRules />
    <section className="pg-battle-panel rounded-2xl border p-5" aria-labelledby="shared-battle-question"><h2 id="shared-battle-question" className="text-lg font-bold">How do shared photo contest links work?</h2><p className="mt-2 text-sm leading-relaxed text-neutral-700">Tap Share link on a live Battle to open your phone’s share menu or copy the link. You can also choose WhatsApp. Friends sign in to open the exact match and can tap either player’s photo or name to visit their member profile. Private invitations never become public through sharing, and the preview does not expose member photos or names.</p></section>
    <p className="text-sm text-neutral-600">Live matches, votes and member profiles require sign-in. <Link className="underline" href="/privacy">Privacy policy</Link> · <Link className="underline" href="/terms">Terms</Link> · <Link className="underline" href="/about">About Photogram</Link></p>
  </main>;
}
