import type { ReactNode } from 'react';
import { memberPage } from '@/lib/pageMetadata';

export const metadata = memberPage("Profiles", "Photogram member profiles.");

export default function MemberLayout({ children }: { children: ReactNode }) { return children; }
