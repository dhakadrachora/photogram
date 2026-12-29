import type { ReactNode } from 'react';
import { memberPage } from '@/lib/pageMetadata';

export const metadata = memberPage("Log in", "Continue with Google to access Photogram.");

export default function MemberLayout({ children }: { children: ReactNode }) { return children; }
