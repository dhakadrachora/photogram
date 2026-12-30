import Link from 'next/link';
import PublicPageSchema from '@/components/layout/PublicPageSchema';
import { PublicFaq } from '@/components/layout/PublicFaq';
import BattleRules from '@/components/battle/BattleRules';
import { publicPage } from '@/lib/pageMetadata';
import { battlePrizes } from '@/lib/friendBattles';

const title = 'Photo Battle Online: How to Play 1v1 and Vote';
const description = 'Start a free online photo battle with a friend. See who can vote, when the 24-hour timer starts and how the 100-vote leaderboard margin works. Hindi video included.';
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
      <h1 className="text-3xl font-extrabold tracking-tight text-neutral-950 sm:text-4xl">How to play a 1v1 photo battle online</h1>
      <p className="mt-4 leading-relaxed">A photo duel on Photogram puts two friends’ profile pictures side by side. You both agree to play, then eligible members have 24 hours to vote. You can play free in your browser with a Google account.</p>
      <Link href="/battle" className="mt-6 inline-flex min-h-12 items-center rounded-xl bg-neutral-950 px-5 font-semibold text-white">Open Battle Arena</Link><a href="#video-guide" lang="hi" className="mt-3 block py-2 font-semibold underline">हिंदी वीडियो देखें</a>
    </header>
    <section id="video-guide" lang="hi" aria-labelledby="video-guide-title" className="scroll-mt-6 overflow-hidden rounded-3xl border border-neutral-200 bg-white p-4 shadow-sm sm:p-6">
      <div className="grid items-center gap-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,260px)]">
        <div className="space-y-3">
          <p className="text-xs font-bold uppercase tracking-widest text-violet-700">Hindi video guide · 1:36</p>
          <h2 id="video-guide-title" className="text-2xl font-extrabold tracking-tight text-neutral-950">फोटो बैटल कैसे खेलें और रिवॉर्ड कैसे पाएं?</h2>
          <p className="leading-relaxed">इस वीडियो में Google से साइन इन करना, दोस्त को चुनौती देना, वोटिंग, जीत का अंतर और रिवॉर्ड क्लेम करने का तरीका समझें।</p>
          <div className="rounded-xl bg-violet-50 p-3 text-sm leading-relaxed text-violet-950">100+, 500+ और 1,000+ वैध वोट के जीत के अंतर पर प्रमोशन टियर हैं। टीम क्लेम की समीक्षा करती है; views या likes की गारंटी नहीं है।</div>
          <Link href="/battle" prefetch={false} className="inline-flex min-h-11 items-center rounded-xl bg-neutral-950 px-4 text-sm font-semibold text-white">बैटल शुरू करें</Link>
        </div>
        <div className="mx-auto w-full max-w-[320px] overflow-hidden rounded-2xl bg-neutral-950 shadow-md sm:max-w-[260px]">
          <video className="aspect-[9/16] h-auto w-full bg-neutral-950" width={720} height={1280} controls playsInline preload="none" poster="/battle-guide-hi-v1.webp" aria-label="Photogram बैटल और रिवॉर्ड की हिंदी वीडियो गाइड">
            <source src="/battle-guide-hi-v1.mp4" type="video/mp4" />
            <track kind="captions" src="/battle-guide-hi-v1.vtt" srcLang="hi" label="हिंदी" />
            आपका ब्राउज़र वीडियो नहीं चला सकता। <a href="/battle-guide-hi-v1.mp4">वीडियो डाउनलोड करें</a>।
          </video>
        </div>
      </div>
    </section>
    <section className="space-y-3">
      <h2 className="text-2xl font-bold text-neutral-950">How to start a Battle</h2>
      <ol className="list-decimal space-y-2 pl-6 leading-relaxed">
        <li>Open Photogram and continue with your Google account.</li>
        <li>Set your username and upload one real photo of yourself (JPG, PNG or WebP, up to 2 MB).</li>
        <li>Find and follow a friend. They must follow you back.</li>
        <li>Send a Battle invitation and wait for your friend to accept.</li>
        <li>Share the Battle link with friends. You cannot vote for your own photo. After 24 hours, check Past for the final result.</li>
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
    <section className="space-y-3 leading-relaxed">
      <h2 className="text-2xl font-bold text-neutral-950">Does winning 100 votes put you on the leaderboard?</h2>
      <p>It depends on the difference between the final scores. You need to win a public Battle by at least 100 valid votes. Here are three examples:</p>
      <ul className="space-y-2 rounded-2xl bg-neutral-50 p-5">
        <li><strong>100 to 30:</strong> You win by 70. That falls short of the leaderboard.</li>
        <li><strong>142 to 42:</strong> You win by exactly 100. That meets the margin requirement.</li>
        <li><strong>120 to 120:</strong> The Battle ends in a draw.</li>
      </ul>
      <p lang="hi">लीडरबोर्ड के लिए जीत का अंतर कम से कम 100 वोट होना चाहिए। अगर दोस्त को 42 वोट मिले हैं, तो आपको कम से कम 142 वोट चाहिए।</p>
      <Link className="inline-block py-2 font-semibold underline" href="/photo-challenge-ideas#challenge-picker">Create a WhatsApp challenge in Hindi or English</Link>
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
