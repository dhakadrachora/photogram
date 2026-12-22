import type { ReactNode } from 'react';
import { notFound } from 'next/navigation';
import { friendBattlesEnabled } from '@/lib/friendBattles';
import { publicPage } from '@/lib/pageMetadata';

export const metadata = publicPage('/battle', 'Photo Battles & Live Voting', 'Challenge a friend in Photogram’s 1v1 photo battles, vote in timed rounds, explore winners and unlock a Mystery Box with 100 or more votes.');

export default function BattleLayout({ children }: { children: ReactNode }) {
  if (!friendBattlesEnabled) notFound();
  return children;
}
