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
    <div className="min-h-screen bg-black text-white px-4 py-12 max-w-3xl mx-auto select-none">
      <PublicPageSchema path="/terms" title={title} description={description} type="WebPage" />
      <Link href="/" className="inline-flex items-center gap-1.5 text-xs text-neutral-400 hover:text-white mb-8">
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Photogram</span>
      </Link>

      <div className="flex items-center gap-3 mb-6">
        <div className="w-12 h-12 rounded-2xl bg-[#0095f6]/10 border border-[#0095f6]/30 flex items-center justify-center text-[#0095f6]">
          <FileText className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">Terms of Service</h1>
          <p className="text-xs text-neutral-400">Last updated: December 2026</p>
        </div>
      </div>

      <div className="space-y-4 text-xs text-neutral-300 leading-relaxed">
        <div className="p-4 rounded-2xl bg-neutral-950 border border-neutral-800 space-y-2">
          <h2 className="font-bold text-white text-sm">1. Community Guidelines</h2>
          <p>
            Share photos you own or have permission to publish. These rules also apply to profiles, captions,
            comments, World Chat and direct messages. Do not post harassment, hate speech, threats, sexual
            content involving minors, non-consensual intimate images or private information about others.
            Do not impersonate others, send unwanted sexual messages, share graphic violence or upload explicit images. Copyright infringement, scams, spam, fake engagement and automated abuse are prohibited. Never ask someone for a login code or password reset link.
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-neutral-950 border border-neutral-800 space-y-2">
          <h2 className="font-bold text-white text-sm">2. Account Responsibility</h2>
          <p>
            You are responsible for keeping your login credentials safe. Each user must have a unique
            username and provide valid authentication details. Access only your own account. Do not collect private account data or bypass access limits.
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-neutral-950 border border-neutral-800 space-y-2">
          <h2 className="font-bold text-white text-sm">3. Content Ownership</h2>
          <p>
            You retain all rights and ownership to the photos and visual media you upload to Photogram.
            You can remove posts you own with the post controls.
          </p>
        </div>
      </div>
      <section className="mt-4 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 text-sm leading-relaxed">
        <h2 className="font-semibold">4. Safety and enforcement</h2>
        <p className="mt-2">Photogram may remove content or restrict accounts for rule violations. If you encounter threats, scams, or privacy violations, stop engaging and keep the profile or post link where it is safe to do so.</p>
        <Link href="/help#safety" className="mt-2 inline-block text-sky-700 underline">Read the safety guide</Link>
      </section>
      <nav className="mt-6 flex gap-4 text-sm" aria-label="Photogram information">
        <Link href="/privacy" className="text-sky-400 underline">Privacy Policy</Link>
        <Link href="/help" className="text-sky-400 underline">Photogram Help</Link>
      </nav>
    </div>
  );
}
