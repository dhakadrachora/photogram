'use client';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowUpRight, Camera, Clock3, Swords, Trophy, UserRoundSearch } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { isUploadedDp } from '@/lib/profilePhoto';
import LiveBattlesFeed from './LiveBattlesFeed';

export default function MemberHome() {
  const {user}=useAuth();
  const ready=isUploadedDp(user?.avatar_url,user?.id);
  return <div className="pg-page-frame pb-8 pt-5 md:py-8 space-y-5">
    <header className="pg-home-hero pg-battle-hero relative overflow-hidden rounded-3xl p-5 sm:p-8">
      <div className="pg-hero-duration inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold"><Clock3 size={15} aria-hidden="true"/> 24-hour Battles</div>
      <h1 className="mt-5 text-3xl font-extrabold tracking-tight sm:text-4xl">Battle Arena</h1>
      <p className="mt-2 max-w-md text-sm text-neutral-300">Challenge a friend using your real DP. Vote for your favourite.</p>
      <div className="mt-6 flex flex-wrap gap-2">
        <Link href="/battle" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 font-bold text-neutral-950"><Swords size={18}/> Explore Battles <ArrowUpRight size={16}/></Link>
        <Link href="/battle#battle-leaderboard" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/30 px-4 font-semibold text-white"><Trophy size={18}/> Leaderboard</Link>
      </div>
    </header>
    <section className="pg-battle-panel flex flex-wrap items-center gap-3 rounded-2xl border border-neutral-200 bg-white p-4 sm:gap-4">
      <Image width={64} height={64} alt="" src={user?.avatar_url || '/avatar-default.svg'} className="size-16 rounded-full object-cover bg-neutral-100"/>
      <div className="min-w-0 flex-1"><h2 className="font-bold text-neutral-900">{ready?'Your Battle DP':'Add your real profile photo'}</h2><p className="mt-1 text-sm text-neutral-600">{ready?'Your DP is your Battle entry.':'Upload one real photo of yourself before challenging someone.'}</p></div>
      <Link href="/profile" className="pg-secondary-action shrink-0"><Camera size={16}/> {ready?'My DP':'Upload DP'}</Link>
    </section>
    <LiveBattlesFeed />
    <section className="pg-battle-panel rounded-2xl border border-neutral-200 bg-white p-4"><h2 className="font-semibold">Find a challenger</h2><p className="my-2 text-sm text-neutral-600">Find friends and follow each other to start a 1v1 Battle.</p><Link href="/explore" className="pg-primary-action inline-flex gap-2"><UserRoundSearch size={18}/> Find people</Link></section>
  </div>;
}
