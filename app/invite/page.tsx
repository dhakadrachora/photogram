import Link from 'next/link';
import PublicPageSchema from '@/components/layout/PublicPageSchema';
import { publicPage } from '@/lib/pageMetadata';
import InviteActions from './InviteActions';

const title='Invite Friends to Photogram';
const description='Invite your friends to Photogram, a free 1v1 profile-photo Battle app. Share a link, create an account and challenge friends in Battles.';
export const metadata=publicPage('/invite',title,description);

export default function InvitePage(){
  return <main className="mx-auto max-w-2xl space-y-6 px-5 py-10 text-neutral-700 sm:px-8">
    <PublicPageSchema path="/invite" title={title} description={description}/>
    <Link href="/" className="font-semibold text-sky-700">← Photogram</Link>
    <header className="rounded-3xl border border-sky-200 bg-sky-50 p-6">
      <p className="text-xs font-bold uppercase tracking-widest text-sky-800">Invite friends</p>
      <h1 className="mt-3 text-3xl font-bold leading-tight text-neutral-900">Challenge friends. Win Battles.</h1>
      <p className="mt-3 leading-relaxed">Photogram is an independent profile-photo Battle community. Invite people you already know, follow each other and challenge each other in a 24-hour DP Battle. A standard account is free and the web app works in your browser.</p>
      <Link href="/login" className="mt-5 inline-flex rounded-xl bg-sky-700 px-5 py-3 font-semibold text-white">Continue with Google</Link>
    </header>
    <InviteActions/>
    <section lang="hi" className="rounded-xl border border-neutral-200 p-5"><h2 className="text-lg font-semibold text-neutral-900">अपने दोस्तों को Photogram पर बुलाएँ</h2><p className="mt-2 leading-relaxed">अपनी असली प्रोफाइल फोटो लगाएँ, दोस्तों को फॉलो करें और उनसे बात करें। ऐप डाउनलोड करना जरूरी नहीं है। </p><Link href="/photo-challenge-ideas#challenge-picker" className="mt-3 inline-block py-2 font-semibold underline">हिंदी में WhatsApp फोटो चैलेंज बनाएँ</Link></section>
    <section className="space-y-3"><h2 className="text-xl font-semibold text-neutral-900">How do friends join?</h2><ol className="list-decimal space-y-2 pl-6"><li>Send the invitation to someone you know.</li><li>They open Photogram, sign in with Google and choose their own username.</li><li>Search for each other by username after signing in, then follow each other and start a Battle. The 24-hour timer starts when the invitation is accepted.</li></ol><p>Only invite people who want to hear from you. Do not send repeated unsolicited messages. Never share a password or verification code.</p></section>
    <nav className="flex flex-wrap gap-4 border-t border-neutral-200 pt-5 text-sm text-sky-700"><Link href="/battle-guide">Battle rules</Link><Link href="/photo-challenge-ideas">Photo challenge ideas with friends</Link><Link href="/about">About</Link><Link href="/help">Help</Link><Link href="/privacy">Privacy</Link></nav>
  </main>
}
