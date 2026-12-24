import type { ReactNode } from 'react';
import { notFound } from 'next/navigation';
import { friendBattlesEnabled } from '@/lib/friendBattles';
import { publicPage } from '@/lib/pageMetadata';

export const metadata = publicPage('/battle', 'Photo Battle Online with Friends', 'Challenge a mutual friend to a free 1v1 photo battle online. Join timed photo voting and see the winner when voting closes.');

export default function BattleLayout({ children }: { children: ReactNode }) {
  if (!friendBattlesEnabled) notFound();
  return children;
}
