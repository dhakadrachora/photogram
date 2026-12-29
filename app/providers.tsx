'use client';

import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import PhotogramMark from '@/components/layout/PhotogramMark';
import type { ReactNode } from 'react';

const AppProviders = dynamic(() => import('./AppProviders'), {
  loading: () => <div className="pg-loading-screen" role="status" aria-label="Opening Photogram"><PhotogramMark size={60}/><span className="pg-loading-spinner" aria-hidden="true"/><span>Opening Photogram…</span></div>,
});

export default function Providers({ children }: { children: ReactNode }) {
  // Dedicated public pages never boot member Auth/Posts or member chrome.
  const path=usePathname()||'';
  if (path==='/demo'||/^\/public\/(creator|result)\/[^/]+$/.test(path)) return <>{children}</>;
  return <AppProviders>{children}</AppProviders>;
}
