import type { ReactNode } from 'react';
import { notFound } from 'next/navigation';
import { friendBattlesEnabled } from '@/lib/friendBattles';
import { publicPage } from '@/lib/pageMetadata';

export const metadata = publicPage('/battle', 'Online Photo Contest Voting: 1v1 Battles', 'Play a free online photo contest with a mutual friend. Choose a timed 1v1 Battle, let eligible members vote and see the winner when voting closes.');

export default function BattleLayout({ children }: { children: ReactNode }) {
  if (!friendBattlesEnabled) notFound();
  return children;
}
