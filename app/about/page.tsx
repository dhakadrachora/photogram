import { PublicFaq } from '@/components/layout/PublicFaq';
import PublicPageSchema from '@/components/layout/PublicPageSchema';
import { publicPage } from '@/lib/pageMetadata';
import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Sparkles, Zap, Heart, ArrowLeft, Camera } from 'lucide-react';

const title = "About the App and Developer DhakadRaChora";
const description = "Photogram was created and developed by DhakadRaChora, an independent developer brand from India. Learn about its photo-sharing social web app.";

export const metadata = publicPage('/about', title, description);

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-white text-neutral-900 px-5 py-12 max-w-3xl mx-auto select-none">
      <PublicPageSchema path="/about" title={title} description={description} type="AboutPage" />
      <Link href="/" className="inline-flex items-center gap-1.5 text-xs text-neutral-600 hover:text-neutral-900 mb-8">
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Photogram</span>
      </Link>

      <div className="flex items-center gap-4 mb-6">
        <div className="w-14 h-14 rounded-2xl overflow-hidden ring-1 ring-white/20 shadow-xl">
          <Image src="/app-logo.png" alt="Photogram app icon" width={56} height={56} className="object-cover w-full h-full" />
        </div>
        <div>
          <h1 className="text-2xl font-bold font-serif italic">About Photogram</h1>
          <p className="text-xs text-neutral-400">Capture • Share • Connect</p>
          <p className="mt-1 text-xs font-semibold">Developed by DhakadRaChora</p>
          <p className="mt-1 text-xs font-semibold">🇮🇳 Made in India · <a href="https://photogramweb.online/" className="underline">photogramweb.online</a></p>
        </div>
      </div>

      <div className="space-y-6 text-sm text-neutral-700 leading-relaxed">
        <p><strong>Photogram (photogramweb.online)</strong> is an independent photo-sharing social app developed in India by DhakadRaChora. Members can post photos, follow friends, discover creators, save posts, send direct messages and vote in public Friend Battles. It runs in a supported browser and a standard account is free.</p><ul className="list-disc space-y-1 pl-5 text-sm"><li>Photo upload limit: 2 MB per image.</li><li>New Friend Battles run for 1, 6 or 24 hours after both players agree.</li><li>World Chat messages are designed to expire after 24 hours.</li></ul>

        <section className="space-y-2 text-sm"><h2 className="text-base font-semibold text-neutral-900">Who created Photogram?</h2><p>Photogram (photogramweb.online) was created and developed by DhakadRaChora, an independent developer brand from India. Photogram is a photo-sharing social app and is not affiliated with Instagram or Meta.</p><p lang="hi">Photogram को भारत के स्वतंत्र डेवलपर ब्रांड DhakadRaChora ने बनाया है। इसकी आधिकारिक वेबसाइट photogramweb.online है।</p></section>
        <section className="space-y-2 text-sm">
          <h2 className="text-base font-semibold text-neutral-900">How is Photogram different?</h2>
          <p>Photogram is a browser-first photo-sharing app. You can post a single photo or a carousel, use captions to explain what you are sharing, and bookmark posts you want to return to. The app focuses on photos rather than short videos. If you just want to see updates from people you know, the Following feed puts those posts together.</p>
        </section>
        <section className="space-y-2 text-sm">
          <h2 className="text-base font-semibold text-neutral-900">Where should new members start?</h2>
          <p>Start by creating an account and choosing a username that friends can search for. Visit Explore after signing in to find creators or enter the username of a person you know. To send a message, open their profile and choose Message. Global conversations take place in World Chat; use direct messages instead when a conversation is intended for one other person.</p>
          <p>If you want to post a photo, use Post and review the preview first. For an image larger than 2 MB, save a smaller version and make sure the important detail is still readable before posting. You can keep the original in your own photo library.</p>
        </section>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
          <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 space-y-1.5">
            <Zap className="w-5 h-5 text-amber-400" />
            <h2 className="font-bold text-neutral-900 text-xs">Browser access</h2>
            <p className="text-[11px] text-neutral-700">Access the photo feed from your browser without an app-store download.</p>
          </div>

          <div className="p-4 rounded-2xl bg-neutral-950 border border-neutral-800 space-y-1.5">
            <Sparkles className="w-5 h-5 text-[#0095f6]" />
            <h2 className="font-bold text-white text-xs">Pure Photography</h2>
            <p className="text-[11px] text-neutral-400">High-fidelity photo carousels and creator discovery.</p>
          </div>

          <div className="p-4 rounded-2xl bg-neutral-950 border border-neutral-800 space-y-1.5">
            <Heart className="w-5 h-5 text-rose-500" />
            <h2 className="font-bold text-white text-xs">Photo-first feed</h2>
            <p className="text-[11px] text-neutral-400">The main feed focuses on photo posts and captions.</p>
          </div>
        </div>
        <section className="space-y-2 text-sm">
          <h2 className="text-base font-semibold text-neutral-900">Can I use Photogram instead of Instagram?</h2>
          <p>Photogram is a separate photo-sharing community. It does not connect to an Instagram account or transfer its followers. If you are deciding whether a photo-focused browser app is right for you, read our <Link href="/instagram-alternative" className="text-sky-700 underline">Instagram alternative guide</Link> before creating your account.</p>
        </section>
        <section className="space-y-2 text-sm"><h2 className="text-base font-semibold text-neutral-900">Do members have admin privileges?</h2><p>Photogram has no member-facing admin dashboard. Members manage their own profiles and posts; a verified badge is not an admin role. Hosting, database security and service maintenance are separate from ordinary membership.</p></section>
        <nav className="flex flex-wrap gap-4" aria-label="About Photogram">
          <Link href="/help" className="text-sky-700 underline">Photo and account help</Link>
          <Link href="/privacy" className="text-sky-700 underline">Privacy Policy</Link>
          <Link href="/terms" className="text-sky-700 underline">Community Rules</Link>
          <Link href="/report" className="text-sky-700 underline">Contact &amp; report</Link>
          <Link href="/login" className="text-sky-700 underline">Log in</Link>
        </nav>
      </div>
      <PublicFaq items={[{"question":"Who created Photogram?","answer":"Photogram (photogramweb.online) was created and developed by DhakadRaChora, an independent developer brand from India. Photogram is a photo-sharing social app and is not affiliated with Instagram or Meta."},{"question":"What is the difference between World Chat and direct messages?","answer":"World Chat is visible to signed-in members and its messages are designed to expire after 24 hours. Direct messages are separate conversations."},{"question":"How large can a photo be?","answer":"The photo upload limit is 2 MB. Resize a larger image and keep your original copy."}]} />
      <nav className="mt-8 flex flex-wrap gap-x-5 gap-y-3 border-t border-neutral-200 pt-5 text-sm text-sky-700" aria-label="Photogram information"><Link href="/">Home</Link><Link href="/about">About</Link><Link href="/instagram-alternative">Instagram alternative</Link><Link href="/help">Help</Link><Link href="/privacy">Privacy policy</Link><Link href="/terms">Community rules</Link></nav>
    </div>
  );
}
