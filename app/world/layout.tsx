import type { ReactNode } from 'react';
import { memberPage } from '@/lib/pageMetadata';

export const metadata = memberPage("World Chat", "Group chat for signed-in Photogram members.");

export default function MemberLayout({ children }: { children: ReactNode }) { return children; }
