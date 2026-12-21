import type { ReactNode } from 'react';
import { notFound } from 'next/navigation';
import { friendBattlesEnabled } from '@/lib/friendBattles';
import { memberPage } from '@/lib/pageMetadata';

export const metadata = memberPage('Friend Battles', 'Private 1v1 challenges with your Photogram friends.');

export default function BattleLayout({ children }: { children: ReactNode }) {
  if (!friendBattlesEnabled) notFound();
  return children;
}
