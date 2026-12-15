import { PublicFaq } from '@/components/layout/PublicFaq';
import Link from 'next/link';
import PublicPageSchema from '@/components/layout/PublicPageSchema';
import { publicPage } from '@/lib/pageMetadata';

const title = 'Instagram Alternative for Photo Sharing';
const description = 'Looking for an Instagram alternative? Compare Photogram’s photo feed, profiles, messages and browser access, and learn how to create your own account.';
export const metadata = publicPage('/instagram-alternative', title, description);

export default function InstagramAlternativePage() {
  return (
    <main className="mx-auto max-w-3xl px-5 py-10 text-base leading-7 text-neutral-700 sm:px-10 sm:py-16">
      <PublicPageSchema path="/instagram-alternative" title={title} description={description} />
      <Link href="/" className="text-sm font-semibold text-sky-700">← Photogram home</Link>
      <h1 className="mt-6 text-3xl font-bold leading-tight text-neutral-900 sm:text-4xl">Looking for an Instagram alternative? Try Photogram for photo sharing</h1>
      <p className="mt-5">Photogram is an independent, photo-first social app. You can share pictures, follow other members, save posts and send direct messages using a web browser. It may suit you if you prefer photos to short videos and want to try a separate social community without downloading an app from a store.</p>
      <p className="mt-3 text-sm">Photogram is not affiliated with Instagram or Meta. It is not an Instagram viewer, downloader or replacement login service.</p>
      <Link href="/login?mode=signup" className="mt-6 inline-block rounded-xl bg-sky-700 px-6 py-3 font-semibold text-white">Create a Photogram account</Link>
      <section className="mt-10 space-y-4">
        <h2 className="text-2xl font-bold text-neutral-900">Photogram vs Instagram: what is different?</h2>
        <p>Both services let people share photos and follow accounts. Instagram also has Stories, Reels and a large established community. Photogram focuses on a simpler photo feed, with direct messaging and a separate World Chat. It is a smaller independent service, so the friends or creators you follow on Instagram may not have an account here yet.</p>
        <div className="overflow-x-auto rounded-xl border border-neutral-200">
          <table className="w-full text-left text-sm">
            <thead className="bg-neutral-100 text-neutral-900"><tr><th className="p-3" scope="col">Feature</th><th className="p-3" scope="col">Photogram</th><th className="p-3" scope="col">Instagram</th></tr></thead>
            <tbody className="divide-y divide-neutral-200">
              {[
                ['Photo posts and profiles','Yes','Yes'],
                ['Likes, comments and saved posts','Yes','Yes'],
                ['Direct messaging','Yes','Yes'],
                ['Short video Reels','Not offered','Yes'],
                ['Stories','Not offered','Yes'],
                ['Browser access','Yes','Yes'],
                ['Account and social network','Separate Photogram account','Separate Instagram account']
              ].map(row=><tr key={row[0]}>{row.map((cell,i)=>i===0?<th className="p-3 font-medium" scope="row" key={i}>{cell}</th>:<td key={i} className="p-3">{cell}</td>)}</tr>)}
            </tbody>
          </table>
        </div>
      </section>
      <section className="mt-10 space-y-4">
        <h2 className="text-2xl font-bold text-neutral-900">How do you start sharing photos?</h2>
        <ol className="list-decimal space-y-2 pl-6">
          <li>Create a Photogram account and choose your username.</li>
          <li>Add a profile picture and a short bio so your friends can recognize you.</li>
          <li>Use Create to select a photo, preview it and write a caption. Share only images you own or have permission to post.</li>
          <li>Open Explore to find people, follow their profiles and see updates in your feed.</li>
          <li>Use direct messages for one-to-one conversations, or World Chat for conversations visible to signed-in members.</li>
        </ol>
        <p>For account recovery and posting instructions, read the <Link href="/help" className="text-sky-700 underline">Photogram help guide</Link>. Review the <Link href="/privacy" className="text-sky-700 underline">privacy policy</Link> before sharing personal details.</p>
      </section>
      <section className="mt-10 space-y-4">
        <h2 className="text-2xl font-bold text-neutral-900">Is Photogram available in India?</h2>
        <p>You can open the website from India using a supported web browser. No app-store installation is required for the web version. If you want to add it to your phone home screen, use the browser’s installation option when available.</p>
        <h2 className="text-2xl font-bold text-neutral-900">Can I use my Instagram account?</h2>
        <p>No. Photogram is separate from Instagram. Create a new account here; do not enter your Instagram password to connect accounts or expect your existing followers to appear automatically.</p>
        <h2 className="text-2xl font-bold text-neutral-900">Is Photogram free to use?</h2>
        <p>Creating a standard web account and using the basic photo-sharing features does not require a subscription. Your usual internet data charges may still apply.</p>
      </section>
      <section lang="hi" className="mt-10 rounded-2xl border border-neutral-200 bg-neutral-50 p-5">
        <h2 className="text-xl font-bold text-neutral-900">भारत में Instagram का विकल्प: Photogram</h2>
        <p className="mt-3">अगर आप फोटो शेयर करने, दोस्तों को फॉलो करने और मैसेज करने के लिए नया सोशल मीडिया ऐप खोज रहे हैं, तो Photogram आज़मा सकते हैं। यह Instagram से अलग प्लेटफॉर्म है। इस पर नया अकाउंट बनाना होगा और इसे सीधे मोबाइल के ब्राउज़र में इस्तेमाल कर सकते हैं।</p>
        <Link href="/login?mode=signup" className="mt-3 inline-block font-semibold text-sky-700 underline">नया अकाउंट बनाएँ</Link>
      </section>
      <footer className="mt-10 flex flex-wrap gap-4 border-t border-neutral-200 pt-5 text-sm text-sky-700">
        <Link href="/">Home</Link><Link href="/about">About Photogram</Link><Link href="/help">Help</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Community rules</Link><Link href="/invite">Invite friends</Link>
      </footer>
      <PublicFaq items={[{"question":"Can I use Photogram on my phone without installing an app?","answer":"Yes. Open Photogram in a supported mobile browser. The browser may also offer an option to add it to your home screen."},{"question":"What is the maximum photo size?","answer":"Photogram accepts photos up to 2 MB. Larger images should be resized before uploading."},{"question":"Does Photogram have Stories or Reels?","answer":"No. Photogram focuses on photo posts, profiles, following, saved posts and messages rather than Stories or Reels."}]} />
      <nav className="mt-8 flex flex-wrap gap-x-5 gap-y-3 border-t border-neutral-200 pt-5 text-sm text-sky-700" aria-label="Photogram information"><Link href="/">Home</Link><Link href="/about">About</Link><Link href="/instagram-alternative">Instagram alternative</Link><Link href="/help">Help</Link><Link href="/privacy">Privacy policy</Link><Link href="/terms">Community rules</Link></nav>
    </main>
  );
}
