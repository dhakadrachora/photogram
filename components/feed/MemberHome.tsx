'use client';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowUpRight, Camera, CheckCircle2, Clock3, Swords, Trophy, UserRoundSearch } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { isUploadedDp } from '@/lib/profilePhoto';
import LiveBattlesFeed from './LiveBattlesFeed';

export default function MemberHome() {
  const {user}=useAuth();
  const ready=isUploadedDp(user?.avatar_url,user?.id);
  return <div className="pg-page-frame pg-premium-home pb-8 pt-5 md:py-8 space-y-5">
    <header className="pg-battle-hero pg-premium-hero relative isolate overflow-hidden rounded-3xl p-5 sm:p-8">
      <div className="pg-premium-hero-copy">
        <span className="pg-premium-eyebrow"><Clock3 size={15} aria-hidden="true"/> 24-hour Battles</span>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">Battle Arena</h1>
        <p className="mt-3 max-w-md text-sm sm:text-base">One real photo. One friend. One day to win the vote. Make your next DP a challenge.</p>
        <div className="mt-6 flex flex-wrap gap-2">
          <Link href="/battle" className="pg-premium-cta"><Swords size={18} aria-hidden="true"/> Explore Battles <ArrowUpRight size={16} aria-hidden="true"/></Link>
          <Link href="/battle#battle-leaderboard" className="pg-premium-ghost"><Trophy size={18} aria-hidden="true"/> Leaderboard</Link>
        </div>
      </div>
      <div className="pg-premium-emblem" aria-hidden="true"><span className="pg-premium-emblem-orbit"/><span className="pg-premium-emblem-inner"><Swords strokeWidth={1.4}/></span><span className="pg-premium-emblem-caption">THE ARENA <span>01 / 01</span></span></div>
    </header>
    <div className="pg-premium-steps" aria-label="How Battles work">
      <span><Camera size={17} aria-hidden="true"/> <b>01</b> Add your DP</span><span><Swords size={17} aria-hidden="true"/> <b>02</b> Challenge a friend</span><span><Trophy size={17} aria-hidden="true"/> <b>03</b> Vote &amp; win</span>
    </div>
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="pg-premium-card pg-battle-panel rounded-2xl border bg-white p-4 sm:p-5">
        <div className="flex items-start gap-3 sm:gap-4">
          <div className="pg-premium-avatar shrink-0"><Image width={64} height={64} alt="" src={user?.avatar_url || '/avatar-default.svg'} className="size-16 rounded-full object-cover bg-neutral-100"/></div>
          <div className="min-w-0 flex-1"><span className="pg-premium-label">YOUR PROFILE</span><h2 className="mt-1 font-bold text-neutral-900">{ready?'Your Battle DP':'Add your real profile photo'}</h2><p className="mt-1 text-sm text-neutral-600">{ready?'Your DP is your Battle entry.':'Upload one real photo of yourself before challenging someone.'}</p></div>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-neutral-100 pt-3">
          {ready?<span className="pg-premium-ready"><CheckCircle2 size={15} aria-hidden="true"/> Ready to challenge</span>:<span className="text-xs text-neutral-600">Photo required</span>}
          <Link href="/profile" className="pg-secondary-action shrink-0"><Camera size={16} aria-hidden="true"/> {ready?'My DP':'Upload DP'}</Link>
        </div>
      </section>
      <section className="pg-premium-card pg-battle-panel rounded-2xl border bg-white p-4 sm:p-5">
        <div className="flex items-start gap-3 sm:gap-4"><span className="pg-premium-icon" aria-hidden="true"><UserRoundSearch size={26}/></span><div className="min-w-0 flex-1"><span className="pg-premium-label">MAKE A MATCH</span><h2 className="mt-1 font-bold text-neutral-900">Find a challenger</h2><p className="mt-1 text-sm text-neutral-600">Find friends and follow each other to start a 1v1 Battle.</p></div></div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-neutral-100 pt-3"><Link href="/battle-guide#video-guide" prefetch={false} className="pg-text-action text-sm">▶ How Battles work · हिंदी वीडियो</Link><Link href="/photo-challenge-ideas#challenge-picker" prefetch={false} className="pg-secondary-action inline-flex min-h-11 items-center">Invite a friend</Link><Link href="/explore" className="pg-primary-action inline-flex gap-2"><UserRoundSearch size={17} aria-hidden="true"/> Find people</Link></div>
      </section>
    </div>
    <LiveBattlesFeed />
  </div>;
}
