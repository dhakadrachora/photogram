import type { ReactNode } from 'react';
import { memberPage } from '@/lib/pageMetadata';

export const metadata = memberPage("Log in", "Sign in or create a Photogram account.");

export default function MemberLayout({ children }: { children: ReactNode }) { return children; }
