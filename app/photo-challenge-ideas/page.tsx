import Link from 'next/link';
import PublicPageSchema from '@/components/layout/PublicPageSchema';
import { publicPage } from '@/lib/pageMetadata';
import ChallengePicker from './ChallengePicker';
import { themes } from './themes';

const title = '8 Photo Challenge Ideas for Friends and WhatsApp';
const description = 'Try a mirror selfie, thrift flip outfit challenge or golden hour portrait with a friend. Make a Hindi or English WhatsApp invite and play a 24-hour photo battle.';
export const metadata = publicPage('/photo-challenge-ideas', title, description);

export default function PhotoChallengeIdeasPage() {
  return <main className="mx-auto max-w-3xl space-y-7 px-5 py-10 text-neutral-700 sm:px-8 sm:py-14">
    <PublicPageSchema path="/photo-challenge-ideas" title={title} description={description} />
    <nav className="flex flex-wrap items-center justify-between gap-3 text-sm font-semibold"><Link href="/">Photogram</Link><Link className="underline" href="/battle">Play Photo Battles</Link></nav>
    <header className="space-y-4 rounded-3xl border border-neutral-200 bg-neutral-50 p-6 sm:p-9">
      <h1 className="text-3xl font-extrabold tracking-tight text-neutral-900 sm:text-4xl">8 Photo Challenge Ideas for Friends and WhatsApp</h1>
      <p className="leading-relaxed">Pick a portrait theme, agree how to judge it, take one photo each and compare your shots. You can use these creative photo challenge ideas in a group chat or play a 24-hour 1v1 Battle on Photogram, where eligible signed-in members vote. No app-store download is needed.</p>
      <Link href="/login?mode=signup&amp;next=%2Fbattle" className="inline-flex rounded-xl bg-neutral-900 px-5 py-3 font-semibold text-white">Start a free photo Battle</Link>
      <a href="#challenge-picker" className="block py-2 font-semibold underline" lang="hi">WhatsApp के लिए हिंदी में चैलेंज बनाएँ</a>
    </header>
    <section aria-labelledby="theme-list" className="space-y-4">
      <h2 id="theme-list" className="text-2xl font-bold text-neutral-900">Choose your theme</h2>
      <p>Start with portraits because Photogram Battles compare the two players’ profile photos. Agree on the theme and judging criterion before the invitation; the platform does not automatically enforce themes.</p>
      <ol className="grid gap-3 sm:grid-cols-2">
        {themes.map((theme,i)=><li key={theme.name} className="space-y-2 rounded-2xl border border-neutral-200 p-5">
          <h3 className="font-bold text-neutral-900">{i+1}. {theme.name}</h3>
          <p className="text-sm leading-relaxed">{theme.prompt}</p>
          <p className="text-sm"><strong>Judge:</strong> {theme.criterion}</p>
        </li>)}
      </ol>
    </section>
    <section className="space-y-3 leading-relaxed" lang="hi">
      <h2 className="text-xl font-bold text-neutral-950">दोस्त के साथ आउटफिट फोटो चैलेंज कैसे करें?</h2>
      <p>दोनों अपनी अलमारी से एक पुराना कपड़ा चुनें। जैसे, आप सफेद शर्ट को खुली जैकेट की तरह पहन सकते हैं और आपका दोस्त पुराना स्कार्फ हेडबैंड की तरह बाँध सकता है। दोनों खिड़की की रोशनी में एक ही दूरी से फोटो लें। इससे लोगों को स्टाइल का फर्क साफ दिखेगा।</p>
      <p>नीचे Theme में “Thrift flip outfit challenge” चुनें और हिंदी का विकल्प दबाएँ। मैसेज भेजने से पहले दोस्त को अपना Photogram यूज़रनेम भी बता दें, ताकि वह आपको ढूँढ सके।</p>
    </section>
    <ChallengePicker />
    <section className="space-y-3 leading-relaxed">
      <h2 className="text-2xl font-bold text-neutral-900">How to run a photo challenge online with voting</h2>
      <ol className="list-decimal space-y-2 pl-5">
        <li>Choose a theme together. Each participant must use one real photo of themselves, not an AI image, stock portrait or another person’s photo.</li>
        <li>Sign in to free Photogram accounts with Google, add the matching profile photos and follow each other.</li>
        <li>Open <Link href="/battle" className="font-semibold underline">Photo Battles</Link> and invite your mutual friend. Each new round lasts 24 hours. Voting starts when they accept.</li>
        <li>Ask friends to judge the photos honestly. Eligible signed-in accounts get one vote; participants cannot vote for their own side. Votes can change before the deadline.</li>
        <li>When the round ends, the higher valid vote total wins. Equal totals are a draw. Check Past to see the result.</li>
      </ol>
      <p>Keep the rules fair: don&apos;t buy votes, use fake accounts or pressure people to vote. Check the <Link href="/battle-guide" className="font-semibold underline">full Battle rules</Link> and <Link href="/privacy" className="underline">privacy policy</Link> before playing.</p>
    </section>
    <section lang="hi" className="space-y-3 rounded-2xl border border-neutral-200 p-5">
      <h2 className="text-xl font-bold text-neutral-900">दोस्तों के साथ फोटो चैलेंज कैसे करें?</h2>
      <p>ऊपर से फोटो की थीम चुनें और दोस्त को निमंत्रण भेजें। दोनों Photogram पर अपना मुफ्त खाता बनाएँ, एक-दूसरे को फॉलो करें और अपनी प्रोफाइल फोटो लगाएँ। Battle शुरू करने के लिए दोनों की सहमति जरूरी है। योग्य सदस्य वोट कर सकते हैं। सबसे ज्यादा वैध वोट पाने वाला जीतता है।</p>
      <Link href="/battle" className="font-semibold underline">ऑनलाइन फोटो बैटल खेलें</Link>
    </section>
    <section className="space-y-3">
      <h2 className="text-xl font-bold text-neutral-900">What if there are more than two friends?</h2>
      <p>Agree on one theme and organise separate 1v1 Battles in pairs. Photogram does not provide a group tournament bracket or anonymous voting poll. You can use the invitation generator to send the same theme to friends and arrange pairings yourselves.</p>
      <h2 className="text-xl font-bold text-neutral-900">Can I enter a photo contest for cash or Instagram views?</h2>
      <p>This is a friendly photo challenge, not a guaranteed cash-prize or Instagram-views competition. Any eligible Battle prize is subject to Photogram’s Battle rules and manual fulfilment.</p>
    </section>
    <footer className="flex flex-wrap gap-4 border-t border-neutral-200 pt-5 text-sm font-semibold"><Link className="underline" href="/">Home</Link><Link className="underline" href="/invite">Invite friends</Link><Link className="underline" href="/battle-guide">Battle rules</Link><Link className="underline" href="/terms">Community rules</Link></footer>
  </main>;
}
