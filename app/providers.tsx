'use client';

import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

const AppProviders = dynamic(() => import('./AppProviders'));

export default function Providers({ children }: { children: ReactNode }) {
  // Keep the demo outside Auth, Posts, service-worker registration and app chrome.
  if (usePathname() === '/demo') return <>{children}</>;
  return <AppProviders>{children}</AppProviders>;
}
