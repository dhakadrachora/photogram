import type { ReactNode } from 'react';
import { notFound } from 'next/navigation';
import { friendBattlesEnabled } from '@/lib/friendBattles';
import { publicPage } from '@/lib/pageMetadata';

const base = publicPage('/battle', '24-Hour DP Battles', 'Play a free online photo contest with a mutual friend. Accept a 24-hour 1v1 Battle, let eligible members vote and see the winner when voting closes.');
export const metadata = {
  ...base,
  robots: { index: false, follow: true, googleBot: { index: false, follow: true } },
  openGraph:{...base.openGraph,images:[{url:'/battle/opengraph-image',width:1200,height:630,alt:'Photogram Friend Battles'}]},
  twitter:{...base.twitter,card:'summary_large_image' as const,images:['/battle/opengraph-image']},
};


export default function BattleLayout({ children }: { children: ReactNode }) {
  if (!friendBattlesEnabled) notFound();
  return children;
}
