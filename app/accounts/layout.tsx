import type { ReactNode } from 'react';
import { memberPage } from '@/lib/pageMetadata';

export const metadata = memberPage("Account recovery", "Recover access to your Photogram account.");

export default function MemberLayout({ children }: { children: ReactNode }) { return children; }
