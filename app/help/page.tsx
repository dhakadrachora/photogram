import { PublicFaq } from '@/components/layout/PublicFaq';
import PublicPageSchema from '@/components/layout/PublicPageSchema';
import { publicPage } from '@/lib/pageMetadata';
import Link from 'next/link';

const title = "Help with Photos, Accounts and Messages";
const description = "Learn how to post a photo, find saved posts, message friends and recover access to your Photogram account.";

export const metadata = publicPage('/help', title, description);

export default function HelpPage() {
  return (
    <main className="mx-auto max-w-xl space-y-6 px-5 py-10 pb-28">
      <PublicPageSchema path="/help" title={title} description={description} type="WebPage" />
      <Link href="/" className="text-sky-700">Back to Photogram</Link>
      <h1 className="text-3xl font-semibold">Photogram help</h1>
      <p>Use this guide to share a photo, find saved posts, message a friend or recover your account. The steps work in the Photogram web app. Some options only appear after you sign in, so use the email and username associated with your own account.</p>
      <section><h2 className="font-semibold">Share a photo</h2>
        <p>Choose Post, select a photo and check the preview before sharing. Use your own images or photos you have permission to share. If a caption explains who or what is in the photo, check that it does not reveal someone’s address, phone number or account details. Once the image is posted, use the post menu to manage it.</p>
      </section>
      <section id="photo-checklist" className="space-y-2">
        <h2 className="font-semibold">A practical checklist before posting a photo</h2>
        <ol className="list-decimal space-y-2 pl-5">
          <li>Keep the original image on your device. If the upload exceeds 2 MB, export a separate smaller JPEG, then check its file size and details such as faces or signs before uploading.</li>
          <li>Review the background for house numbers, school badges, identity cards or other details that could expose private information. Crop or cover those details before sharing.</li>
          <li>Use a caption that adds context: describe the place, subject, technique or story, without disclosing someone’s location without permission. A clear description is more useful than unrelated hashtags.</li>
          <li>Choose a photo that you own or are licensed to publish. Giving the photographer credit alone does not necessarily grant permission. If you are unsure, share your own image instead.</li>
        </ol>
        <p>Review your profile after publishing. If you make a mistake, use the post menu to remove the photo and prepare a corrected version. Read our <Link href="/terms" className="text-sky-700 underline">community rules</Link> for more on safe sharing.</p>
      </section>
      <section><h2 className="font-semibold">Find a saved post</h2>
        <p>Tap the bookmark below a photo. Open Saved in your feed and choose Check older posts if you saved it a while ago. If you cannot find it, first check that you are signed in to the same account. If the original poster removed the photo, saving it does not make a separate copy in your account.</p>
      </section>
      <section><h2 className="font-semibold">Message a friend</h2>
        <p>Search for their username, open their profile and select Message. If their messaging key is missing, ask them to open Photogram first. Do not share passwords or verification codes. World Chat is visible to signed-in members, so treat it differently from a direct conversation.</p>
      </section>
      <section><h2 className="font-semibold">Are videos accepted?</h2>
        <p>No. Photogram accepts photos up to 2 MB. If your image is too large, resize it or export a smaller JPEG and check that it still looks sharp before uploading.</p>
      </section>
      <section><h2 className="font-semibold">How do I reset my password?</h2>
        <p>Open <Link href="/login?mode=forgot" className="text-sky-700 underline">Forgot password</Link> and enter the email on your account. Follow the newest reset link. If it is expired, request a new link and check your spam folder.</p>
        <p>Never forward a password reset link. If you did not request one, ignore it. If you signed up through Google, try Continue with Google using the same account.</p>
      </section>
      <section id="battles" className="space-y-2 rounded-2xl border border-neutral-200 p-4"><h2 className="font-semibold">How do Friend Battles work?</h2><ol className="list-decimal space-y-2 pl-5"><li>Follow a friend and have them follow you back.</li><li>Open Friend Battles, choose that friend and a duration (1, 6 or 24 hours), then review the public visibility notice before sending an invitation.</li><li>After both players agree, signed-in members can see their names and profile photos. To vote, confirm your email or phone, or wait until your account is at least one hour old. You get one vote on a new Battle, can switch it until time runs out, and can’t vote for your own photo. Totals appear after you vote or the round ends. Equal votes result in a draw.</li><li>Past match information may remain visible after voting ends. Older matches retain their original rules. Report abusive behavior via the safety guide.</li></ol><Link href="/battle" className="font-medium text-sky-700 underline">Open Friend Battles</Link></section>
      <section id="safety" className="space-y-2 rounded-2xl border border-neutral-200 bg-neutral-50 p-4">
        <h2 className="font-semibold">Safety and privacy</h2>
        <p>Never share your password, one-time code, reset link, payment details, or someone else’s private information. If you think your account has been accessed by someone else, change your password in Settings or use password recovery.</p>
        <p>If someone shares a threat or tries to scam you, stop interacting and keep the relevant post or profile link if it is safe to do so. You can remove photos you posted from their post menu.</p>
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
      <nav className="mt-8 flex flex-wrap gap-x-5 gap-y-3 border-t border-neutral-200 pt-5 text-sm text-sky-700" aria-label="Photogram information"><Link href="/">Home</Link><Link href="/about">About</Link><Link href="/instagram-alternative">Instagram alternative</Link><Link href="/help">Help</Link><Link href="/privacy">Privacy policy</Link><Link href="/terms">Community rules</Link><Link href="/report">Contact &amp; report</Link></nav>
    </main>
  );
}
