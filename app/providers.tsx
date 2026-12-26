'use client';

import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

const AppProviders = dynamic(() => import('./AppProviders'));

export default function Providers({ children }: { children: ReactNode }) {
  // Dedicated public pages never boot member Auth/Posts or member chrome.
  const path=usePathname()||'';
  if (path==='/demo'||/^\/public\/(creator|result)\/[^/]+$/.test(path)) return <>{children}</>;
  return <AppProviders>{children}</AppProviders>;
}
