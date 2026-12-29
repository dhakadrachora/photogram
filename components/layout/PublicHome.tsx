import Link from 'next/link';
import { PublicFaq } from '@/components/layout/PublicFaq';
import { Swords,Trophy,Camera,Users } from 'lucide-react';
import PhotogramMark from './PhotogramMark';
export default function PublicHome(){
 return <main className="mx-auto max-w-3xl px-5 py-12 sm:px-8 sm:py-20">
  <div className="flex items-center gap-2 font-bold"><PhotogramMark size={32}/>Photogram</div>
  <section className="mt-6 overflow-hidden rounded-3xl bg-neutral-950 p-6 text-white sm:p-10">
   <Swords size={36}/><h1 className="mt-6 max-w-xl text-4xl font-extrabold tracking-tight sm:text-5xl">Real photos. Real Battles.</h1>
   <p className="mt-4 max-w-xl text-neutral-300">Photogram is a 1v1 profile-photo Battle app. Upload your real DP, challenge a friend and let eligible members vote for their favorite.</p>
   <div className="mt-6 flex flex-wrap gap-2"><Link href="/login?mode=signup" className="rounded-xl bg-white px-5 py-3 font-bold text-neutral-950">Join Photogram</Link><Link href="/login" className="rounded-xl border border-white/40 px-5 py-3 font-semibold">Log in</Link></div>
  </section>
  <section className="mt-6 grid gap-3 sm:grid-cols-3">{[{I:Camera,title:'One real DP',body:'Upload your own photo, up to 2 MB.'},{I:Users,title:'Challenge a friend',body:'Both players consent to a 1, 6 or 24-hour Battle.'},{I:Trophy,title:'Vote & win',body:'Eligible members vote and the winner is decided at the deadline.'}].map(({I,title,body})=><article className="rounded-2xl border border-neutral-200 p-4" key={title}><I size={22}/><h2 className="mt-3 font-bold">{title}</h2><p className="mt-2 text-sm text-neutral-600">{body}</p></article>)}</section>
  <Link href="/battle" className="mt-6 inline-flex rounded-xl bg-neutral-900 px-5 py-3 font-semibold text-white">Open Battle Arena</Link>
  <PublicFaq items={[{question:'What can I upload?',answer:'One real photo of yourself as your DP (JPG, PNG or WebP, up to 2 MB). Posts, likes, comments and chat-photo uploads are no longer available.'},{question:'Can I vote without an account?',answer:'Sign in and meet the voting eligibility rules to cast one vote per Battle.'}]}/>
  <footer className="mt-8 flex flex-wrap gap-4 border-t border-neutral-200 pt-5 text-sm"><Link href="/about">About</Link><Link href="/help">Help</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Rules</Link><Link href="/report">Report</Link><Link href="/invite">Invite friends</Link></footer>
 </main>;
}
