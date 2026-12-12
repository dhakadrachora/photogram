import type { ReactNode } from 'react';
import { memberPage } from '@/lib/pageMetadata';

export const metadata = memberPage("Messages", "Direct messages for signed-in members.");

export default function MemberLayout({ children }: { children: ReactNode }) { return children; }
