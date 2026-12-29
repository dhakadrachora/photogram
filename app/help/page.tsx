import { PublicFaq } from '@/components/layout/PublicFaq';
import PublicPageSchema from '@/components/layout/PublicPageSchema';
import { publicPage } from '@/lib/pageMetadata';
import Link from 'next/link';
import BattleRules from '@/components/battle/BattleRules';

const title = "Help with Photos, Accounts and Messages";
const description = "Learn how to upload a real DP, enter Battles, message friends and recover access.";

export const metadata = publicPage('/help', title, description);

export default function HelpPage() {
  return (
    <main className="mx-auto max-w-xl space-y-6 px-5 py-10 pb-28">
      <PublicPageSchema path="/help" title={title} description={description} type="WebPage" />
      <Link href="/" className="text-sky-700">Back to Photogram</Link>
      <h1 className="text-3xl font-semibold">Photogram help</h1>
      <p>Open your Profile and select Upload / change DP. Choose a real photo of yourself (JPG, PNG or WebP, up to 2 MB), confirm that it is yours and save. This is your only upload and your Battle entry. Posts, likes and comments are no longer available. The steps work in the Photogram web app. Some options only appear after you sign in, so continue with the same Google account you used before.</p>
      <section><h2 className="font-semibold">Message a friend</h2>
        <p>Search for their username, open their profile and select Message. If their messaging key is missing, ask them to open Photogram first. Do not share passwords or verification codes. World Chat is visible to signed-in members, so treat it differently from a direct conversation.</p>
      </section>
      <section><h2 className="font-semibold">Are videos accepted?</h2>
        <p>No. Photogram accepts photos up to 2 MB. If your image is too large, resize it or export a smaller JPEG and check that it still looks sharp before uploading.</p>
      </section>
      <section><h2 className="font-semibold">How do I sign in?</h2>
        <p>Choose <Link href="/login" className="text-sky-700 underline">Continue with Google</Link> using the same Google account each time. If you cannot access a legacy account, contact us through the <Link href="/report" className="text-sky-700 underline">report page</Link>. Recover a lost Google account through Google directly.</p>
      </section>
      <section className="space-y-2"><h2 className="font-semibold">How do I delete my account?</h2>
        <p>Open Account Privacy in Settings or visit the <Link href="/report#account-deletion" className="text-sky-700 underline">account deletion request page</Link>. You do not need to sign in to email the request. The team must verify ownership before processing it.</p>
      </section>
      <BattleRules sectionId="battles" initiallyOpen />
      <Link href="/battle-guide" className="block font-medium text-sky-700 underline">Read the 24-hour Battle guide</Link>
      <Link href="/battle" className="block font-medium text-sky-700 underline">Open Friend Battles</Link>
      <Link href="/photo-challenge-ideas" className="block font-medium text-sky-700 underline">Ideas and invitation maker for photo challenges</Link>
      <section id="safety" className="space-y-2 rounded-2xl border border-neutral-200 bg-neutral-50 p-4">
        <h2 className="font-semibold">Safety and privacy</h2>
        <p>Never share your password, one-time code, reset link, payment details, or someone else’s private information. If you think your account has been accessed by someone else, secure your Google account and contact Photogram support.</p>
        <p>If someone shares a threat or tries to scam you, stop interacting and keep the relevant Battle or profile link if it is safe to do so. You can update your DP in Profile and report an old image via the contact page.</p>
        <Link href="/report" className="mr-4 font-medium text-sky-700 underline">Report a concern</Link>
        <Link href="/terms" className="font-medium text-sky-700 underline">Read the Community Rules</Link>
      </section>
      <Link className="block text-sky-700" href="/settings">Account settings</Link>
      <nav className="flex gap-4 text-sm" aria-label="Photogram information">
        <Link href="/about" className="text-sky-700 underline">About Photogram</Link>
        <Link href="/privacy" className="text-sky-700 underline">Privacy Policy</Link>
        <Link href="/terms" className="text-sky-700 underline">Community Rules</Link>
      </nav>
      <PublicFaq items={[{"question":"Can I upload videos?","answer":"No. Photogram accepts photos up to 2 MB, not videos."},{"question":"Is World Chat private?","answer":"No. World Chat is visible to signed-in members. Do not share private information there."}]} />
      <nav className="mt-8 flex flex-wrap gap-x-5 gap-y-3 border-t border-neutral-200 pt-5 text-sm text-sky-700" aria-label="Photogram information"><Link href="/">Home</Link><Link href="/about">About</Link><Link href="/help">Help</Link><Link href="/privacy">Privacy policy</Link><Link href="/terms">Community rules</Link><Link href="/report">Contact &amp; report</Link></nav>
    </main>
  );
}
