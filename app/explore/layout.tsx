import type { ReactNode } from 'react';
import { memberPage } from '@/lib/pageMetadata';

export const metadata = memberPage("Explore", "Find friends and DP Battle opponents after signing in.");

export default function MemberLayout({ children }: { children: ReactNode }) { return children; }
