import PublicPageSchema from '@/components/layout/PublicPageSchema';
import { publicPage } from '@/lib/pageMetadata';
import React from 'react';
import Link from 'next/link';
import { FileText, ArrowLeft } from 'lucide-react';

const title = "Community Rules and Terms of Service";
const description = "Read Photogram\u2019s community rules, photo ownership requirements and account responsibilities.";

export const metadata = publicPage('/terms', title, description);

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-white text-neutral-900 px-5 py-12 max-w-3xl mx-auto select-none">
      <PublicPageSchema path="/terms" title={title} description={description} type="WebPage" />
      <Link href="/" className="inline-flex items-center gap-1.5 text-xs text-neutral-600 hover:text-neutral-900 mb-8">
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Photogram</span>
      </Link>

      <div className="flex items-center gap-3 mb-6">
        <div className="w-12 h-12 rounded-2xl bg-[#0095f6]/10 border border-[#0095f6]/30 flex items-center justify-center text-[#0095f6]">
          <FileText className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">Terms of Service</h1>
          <p className="text-xs text-neutral-400">Last updated: 24 December 2026</p>
        </div>
      </div>

      <p className="mb-6 text-sm leading-relaxed text-neutral-700">These community rules explain what members may share, how to keep accounts secure and what happens when rules are broken. They apply to photos, captions, profiles and conversations. Use your own account, respect other members and share only content you have permission to publish.</p>
      <div className="space-y-4 text-sm text-neutral-700 leading-relaxed">
        <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 space-y-2">
          <h2 className="font-bold text-neutral-900 text-sm">1. Community Guidelines</h2>
          <p>
            Share photos you own or have permission to publish. These rules also apply to profiles, captions,
            World Chat, direct messages and Friend Battles. Do not post harassment, hate speech, threats, sexual
            content involving minors, non-consensual intimate images or private information about others.
            Do not impersonate others, send unwanted sexual messages, share graphic violence or upload explicit images. Copyright infringement, scams, spam, fake engagement and automated abuse are prohibited. Never ask someone for a login code or password reset link.
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 space-y-2">
          <h2 className="font-bold text-neutral-900 text-sm">2. Account Responsibility</h2>
          <p>
            You are responsible for keeping your login credentials safe. Each user must have a unique
            username and provide valid authentication details. Access only your own account. Do not collect private account data or bypass access limits.
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 space-y-2">
          <h2 className="font-bold text-neutral-900 text-sm">3. Content Ownership</h2>
          <p>
            You retain all rights and ownership to the photos and visual media you upload to Photogram.
            Each account may display one real profile photo (JPG, PNG or WebP, up to 2 MB). Only upload a real photo of yourself; no AI-generated faces, stock images or impersonation. Photo posts, likes, comments and chat image uploads are no longer available.
          </p>
        </div>
      </div>
      <section className="mt-4 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 text-sm leading-relaxed">
        <h2 className="font-semibold">4. Safety and enforcement</h2>
        <p className="mt-2">Photogram may remove content or restrict accounts for rule violations. If you encounter threats, scams, or privacy violations, stop engaging and keep the profile or Battle link where it is safe to do so.</p>
        <Link href="/report" className="mt-2 mr-4 inline-block text-sky-700 underline">Report a concern</Link>
        <Link href="/help#safety" className="mt-2 inline-block text-sky-700 underline">Read the safety guide</Link>
      </section>
      <section className="mt-5 space-y-2 text-sm leading-relaxed"><h2 className="font-semibold">5. Friend Battles and voting</h2><p>Only send challenges to friends who are willing to participate. Both players must agree before their names and profile photos become visible to signed-in members. New public rounds last exactly 24 hours from acceptance. Previously started Battles retain their original deadline. Members with confirmed contact details or an account at least one hour old may cast one vote per round and switch sides until voting closes. Players may not vote for themselves. Equal votes result in a draw. Finished Battles are available in Past to members who may view them. Only a public Battle winner with a winning margin of at least 100 valid votes qualifies for the Battle Leaderboard; combined votes, draws and private Battles do not qualify. Eligible public Fair Battle winners may claim their highest promotion tier: 100+ vote margin for 100K Instagram Reels views, 500+ for 500K views, or 1,000+ for 1M views plus 1K likes. These are promotion targets, not guaranteed engagement. One claim per battle; submit only a direct public Reel link you own and permit the team to review it. The Photogram team reviews and fulfils rewards manually through genuine promotion. Earlier recorded claims retain their original terms. Share links only with people who want to receive them. Get permission before reposting another player’s photo outside Photogram. Vote manipulation, harassment, threats and fake engagement are prohibited.</p></section><section className="mt-5 space-y-2 text-sm leading-relaxed"><h2 className="font-semibold">How should you handle a suspicious message?</h2><p>Do not send a password, verification code, payment or private information in response to an unexpected message. Stop interacting with the account and review the safety guide. World Chat messages are designed to expire after 24 hours, but others may have retained copies.</p></section>
      <nav className="mt-6 flex gap-4 text-sm" aria-label="Photogram information">
        <Link href="/privacy" className="text-sky-700 underline">Privacy Policy</Link>
        <Link href="/help" className="text-sky-700 underline">Photogram Help</Link>
      </nav>
      <nav className="mt-8 flex flex-wrap gap-x-5 gap-y-3 border-t border-neutral-200 pt-5 text-sm text-sky-700" aria-label="Photogram information"><Link href="/">Home</Link><Link href="/about">About</Link><Link href="/instagram-alternative">Instagram alternative</Link><Link href="/help">Help</Link><Link href="/privacy">Privacy policy</Link><Link href="/terms">Community rules</Link><Link href="/report">Contact &amp; report</Link></nav>
    </div>
  );
}
