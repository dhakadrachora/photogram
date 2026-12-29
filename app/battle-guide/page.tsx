import Link from 'next/link';
import PublicPageSchema from '@/components/layout/PublicPageSchema';
import { PublicFaq } from '@/components/layout/PublicFaq';
import BattleRules from '@/components/battle/BattleRules';
import { publicPage } from '@/lib/pageMetadata';
import { battlePrizes } from '@/lib/friendBattles';

const title = '24-Hour Photo Battles: How to Play, Vote and Win';
const description = 'Learn how a 24-hour 1v1 DP photo Battle works on Photogram. Find the real profile photo rules, voting eligibility, results and prize tiers.';
export const metadata = publicPage('/battle-guide', title, description);

const questions = [
  { question: 'What is a DP photo Battle?', answer: 'A Photogram DP Battle is a 1v1 contest between two friends using their real profile photos. Both players must accept, and eligible signed-in members vote for the photo they prefer.' },
  { question: 'How long does a Battle last?', answer: 'Every new Battle lasts exactly 24 hours from the moment the other player accepts. A pending invitation does not start the voting timer.' },
  { question: 'Can I vote more than once?', answer: 'No. Each eligible account has one vote per Battle. You can change your vote before the deadline, but you cannot vote for your own photo.' },
  { question: 'What happens if both players receive the same number of votes?', answer: 'The match is a draw, even if neither player receives a vote. Finished Battles appear in Past.' },
  { question: 'Is Photogram free and do I need an app?', answer: 'A standard Photogram web account is free. Sign in with Google in a supported browser; an app-store download is not required. Internet charges may apply.' },
  { question: 'Are Battle prizes guaranteed Instagram views or likes?', answer: 'No. Eligible winners may submit a Reel they own to request a promotion reward. The team reviews claims and fulfils rewards manually through genuine promotion. Exact views and likes are not guaranteed.' },
] as const;

export default function BattleGuide() {
  return <main className="mx-auto max-w-3xl space-y-8 px-5 py-10 text-neutral-700 sm:px-8 sm:py-14">
    <PublicPageSchema path="/battle-guide" title={title} description={description} />
    <nav className="flex flex-wrap items-center justify-between gap-3 text-sm font-semibold"><Link href="/">← Photogram</Link><Link href="/login" className="underline underline-offset-4">Continue with Google</Link></nav>
    <header className="rounded-3xl border border-neutral-200 bg-neutral-50 p-6 sm:p-9">
      <h1 className="text-3xl font-extrabold tracking-tight text-neutral-950 sm:text-4xl">24-hour DP photo Battles</h1>
      <p className="mt-4 leading-relaxed">Photogram is a Made in India web app for real profile-photo contests. Challenge a friend to a 1v1 Battle, let eligible members vote for 24 hours and see the final result. A standard account is free with Google sign-in.</p>
      <Link href="/battle" className="mt-6 inline-flex min-h-12 items-center rounded-xl bg-neutral-950 px-5 font-semibold text-white">Open Battle Arena</Link>
    </header>
    <section className="space-y-3">
      <h2 className="text-2xl font-bold text-neutral-950">How to start a Battle</h2>
      <ol className="list-decimal space-y-2 pl-6 leading-relaxed">
        <li>Open Photogram and continue with your Google account.</li>
        <li>Set your username and upload one real photo of yourself (JPG, PNG or WebP, up to 2 MB).</li>
        <li>Find and follow a friend. They must follow you back.</li>
        <li>Send a Battle invitation and wait for your friend to accept.</li>
        <li>Vote honestly and share the Battle link with friends. After 24 hours, check Past for the final result.</li>
      </ol>
      <p>Need a theme? Try the <Link href="/photo-challenge-ideas" className="font-semibold underline">eight portrait challenge ideas</Link> or <Link href="/invite" className="font-semibold underline">invite a friend</Link>.</p>
    </section>
    <section className="space-y-3">
      <h2 className="text-2xl font-bold text-neutral-950">Winning margins and promotion rewards</h2>
      <p>The winning margin is your valid vote total minus your opponent’s. Only the highest eligible tier applies to a completed public Fair Battle.</p>
      <div className="overflow-hidden rounded-2xl border border-neutral-200">
        <table className="w-full text-left text-sm"><thead className="bg-neutral-100 text-neutral-950"><tr><th scope="col" className="p-3">Winning margin</th><th scope="col" className="p-3">Promotion target</th></tr></thead><tbody>
          {battlePrizes.map(prize => <tr key={prize.margin} className="border-t border-neutral-200"><th scope="row" className="p-3 font-semibold tabular-nums">{prize.margin.toLocaleString('en-US')}+ votes</th><td className="p-3">{prize.views} Instagram Reels views{prize.likes ? ' + '+prize.likes+' likes' : ''}</td></tr>)}
        </tbody></table>
      </div>
      <p className="text-sm leading-relaxed">Rewards are reviewed manually and are promotion targets, not guaranteed engagement. Fake accounts, bought votes and vote manipulation are prohibited. See the rules below before claiming.</p>
    </section>
    <BattleRules initiallyOpen />
    <PublicFaq items={questions} />
    <section lang="hi" className="space-y-2 rounded-2xl border border-neutral-200 p-5">
      <h2 className="text-lg font-semibold text-neutral-950">Photogram पर फोटो बैटल कैसे खेलें?</h2>
      <p>Google से साइन इन करें, अपनी असली प्रोफाइल फोटो लगाएँ और दोस्त को चुनौती दें। दोस्त की सहमति के बाद बैटल 24 घंटे चलती है। योग्य खाते एक वोट दे सकते हैं। सबसे अधिक वैध वोट वाला खिलाड़ी जीतता है। बराबर वोट होने पर मुकाबला ड्रॉ होता है।</p>
    </section>
    <footer className="flex flex-wrap gap-x-5 gap-y-3 border-t border-neutral-200 pt-5 text-sm font-semibold"><Link href="/" className="underline">Home</Link><Link href="/about" className="underline">About</Link><Link href="/help" className="underline">Help</Link><Link href="/terms" className="underline">Community rules</Link><Link href="/privacy" className="underline">Privacy</Link><Link href="/report" className="underline">Contact &amp; report</Link></footer>
  </main>;
}
