import Link from 'next/link';
import BattleRules from '@/components/battle/BattleRules';
import { Clock3, Gift, Swords, Trophy } from 'lucide-react';

export default function PublicBattleIntro({returnTo = '/battle'}: {returnTo?: string}) {
  return <main className="mx-auto max-w-3xl space-y-5 px-4 py-8 sm:px-8 sm:py-14">
    <nav className="flex items-center justify-between gap-3 text-sm font-semibold"><Link href="/">Photogram</Link><Link href="/help#battles" className="underline underline-offset-4">Battle guide</Link></nav>
    <header className="pg-battle-hero rounded-3xl p-6 sm:p-9">
      <Swords size={30} aria-hidden="true" />
      <h1 className="mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">Photo Battles</h1>
      <p className="mt-3 max-w-xl text-base leading-relaxed">Challenge a mutual friend to a 1v1 profile photo Battle. Let the Photogram community vote and see who wins.</p>
      <Link href={'/login?next=' + encodeURIComponent(returnTo)} className="pg-battle-hero-link mt-6">Sign in to join Battles</Link>
    </header>
    <section className="grid gap-3 sm:grid-cols-2" aria-label="How Battles work">
      <article className="pg-battle-panel rounded-2xl border p-5"><Clock3 className="mb-3 text-indigo-700" aria-hidden="true" /><h2 className="font-bold text-lg">Live countdowns</h2><p className="mt-2 text-sm leading-relaxed text-neutral-700">Choose a 1, 6 or 24 hour round. Voting begins when both friends agree and closes when the timer expires.</p></article>
      <article className="pg-battle-panel rounded-2xl border p-5"><Swords className="mb-3 text-indigo-700" aria-hidden="true" /><h2 className="font-bold text-lg">Fair community voting</h2><p className="mt-2 text-sm leading-relaxed text-neutral-700">Eligible signed-in members get one vote and can switch sides before the deadline. Players cannot vote for their own side.</p></article>
      <article className="pg-battle-panel rounded-2xl border p-5"><Trophy className="mb-3 text-amber-700" aria-hidden="true" /><h2 className="font-bold text-lg">Battle winners</h2><p className="mt-2 text-sm leading-relaxed text-neutral-700">Once voting closes, the participant with more votes wins. Equal scores are a draw. Members can view results in Past. Only public winners with 100 or more votes on their own side appear on the leaderboard.</p></article>
      <article className="pg-battle-reward rounded-2xl border border-violet-200 p-5"><Gift className="mb-3 text-violet-700" aria-hidden="true" /><h2 className="font-bold text-lg">Mystery Box</h2><p className="mt-2 text-sm leading-relaxed text-violet-950">Win an eligible public Battle by receiving at least 100 votes on your own side to unlock a Mystery Box. The Photogram team provides the gift manually.</p></article>
    </section>
    <BattleRules />
    <p className="text-sm text-neutral-600">Live matches, votes and member profiles require sign-in. <Link className="underline" href="/privacy">Privacy policy</Link> · <Link className="underline" href="/terms">Terms</Link></p>
  </main>;
}
