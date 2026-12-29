'use client';

import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import PhotogramMark from '@/components/layout/PhotogramMark';
import type { ReactNode } from 'react';
import { SignInOpening } from '@/components/auth/SignInIntro';
import { isPublicInformationPath, isOptInSharePath } from '@/lib/publicRoutes';

function Opening() {
  const path = usePathname();
  if (path === '/') return <SignInOpening />;
  return <div className="pg-loading-screen" role="status" aria-label="Opening Photogram"><PhotogramMark size={60}/><span className="pg-loading-spinner" aria-hidden="true"/><span>Opening Photogram…</span></div>;
}

const AppProviders = dynamic(() => import('./AppProviders'), {
  loading: Opening,
});

export default function Providers({ children }: { children: ReactNode }) {
  // Dedicated public pages never boot member Auth/Posts or member chrome.
  const path=usePathname()||'';
  if (path === '/demo' || isPublicInformationPath(path) || isOptInSharePath(path)) return <>{children}</>;
  return <AppProviders>{children}</AppProviders>;
}
