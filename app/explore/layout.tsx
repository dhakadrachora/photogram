import type { ReactNode } from 'react';
import { memberPage } from '@/lib/pageMetadata';

export const metadata = memberPage("Explore", "Discover photos and creators after signing in.");

export default function MemberLayout({ children }: { children: ReactNode }) { return children; }
