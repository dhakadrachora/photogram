'use client';

import dynamic from 'next/dynamic';
import React, { Suspense, useState, useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useRouteWarmup } from '@/hooks/useRouteWarmup';
import { useAuth } from '@/context/AuthContext';
import { DesktopSidebar } from './DesktopSidebar';
import { MobileTopNav } from './MobileTopNav';
import { MobileBottomNav } from './MobileBottomNav';
const NotificationsModal = dynamic(() => import('@/components/modals/NotificationsModal').then(m => m.NotificationsModal));
const SearchDrawer = dynamic(() => import('@/components/modals/SearchDrawer').then(m => m.SearchDrawer));
import { GoogleSignIn } from '@/components/auth/GoogleSignIn';
import { takeGoogleReturn } from '@/lib/googleSignInReturn';
import PhotogramMark from './PhotogramMark';
import { SignInOpening } from '@/components/auth/SignInIntro';
const AnnouncementAlerts = dynamic(() => import('./AnnouncementAlerts'), { loading: () => null });
import { FeatureErrorBoundary } from '@/components/common/FeatureErrorBoundary';

interface AppLayoutProps {
  children: React.ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  const pathname = usePathname() || '';
  const router = useRouter();
  const { user, isLoading, sessionError, retrySession, logout } = useAuth();

  const isAuthPage = pathname.startsWith('/login') || pathname.startsWith('/accounts');
  // Only legal/help/report information stays accessible without an account.
  // Every member route, including root and shared battle links, uses one Google gate.
  const isPublicPage = isAuthPage ||
    pathname === '/help' || pathname === '/report' ||
    pathname.startsWith('/about') || pathname.startsWith('/privacy') || pathname.startsWith('/terms');
  const [unread,setUnread] = useState(0);
  const [pendingBattles,setPendingBattles] = useState(0);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [backgroundReady, setBackgroundReady] = useState(false);
  const viewerId = user?.id;
  useRouteWarmup(viewerId, !isLoading && !isAuthPage && !sessionError);
  // Give session and the active page a head start over background traffic.
  // Explicitly opening notifications bypasses this delay.
  useEffect(() => {
    setBackgroundReady(false);
    if (!viewerId || isLoading) return;
    const timer = window.setTimeout(() => setBackgroundReady(true), 1500);
    return () => window.clearTimeout(timer);
  }, [viewerId, isLoading]);


  useEffect(() => {
    // Fetch code only, in parallel with session restoration. No account data is cached.
    if (pathname === '/' && isLoading && document.documentElement.dataset.pgReturning === '1') {
      void import('@/components/feed/MemberHome').catch(() => {});
    }
  }, [pathname, isLoading]);

  useEffect(() => {
    setIsNotificationsOpen(false);
    setIsSearchOpen(false);
  }, [pathname]);

  // Restore a shared deep link only after the OAuth callback has established
  // a real session and loaded the member profile.
  useEffect(() => {
    if (!user || isLoading || pathname !== '/') return;
    const destination = takeGoogleReturn();
    if (destination && destination !== '/') router.replace(destination);
  }, [user, isLoading, pathname, router]);

  if (!user && sessionError && !isLoading && (!isPublicPage || pathname === '/battle')) {
    return (
      <main className="grid min-h-dvh place-items-center bg-white px-6 text-center text-neutral-900">
        <div className="max-w-sm space-y-4" role="alert">
          <h1 className="text-xl font-semibold">Could not load your profile</h1>
          <p className="text-sm text-neutral-600">Photogram could not restore your account profile. Check your connection, then retry or sign in again. Your account is not deleted by signing out.</p>
          <button type="button" onClick={retrySession} className="rounded-lg bg-sky-700 px-5 py-2 text-sm font-semibold text-white">Try again</button>
          <button type="button" onClick={() => void logout()} className="block w-full rounded-lg border border-neutral-300 px-5 py-2 text-sm font-semibold text-neutral-800">Sign out and log in again</button>
        </div>
      </main>
    );
  }

  // Public legal/help pages and the legacy login URL are still available.
  if (isAuthPage || (!user && isPublicPage)) {
    return <div className="pg-public-surface min-h-dvh bg-white text-neutral-900">{children}</div>;
  }

  // Never flash the old marketing homepage while a session is loading.
  if (isLoading) {
    if (pathname === '/') return <SignInOpening />;
    return <div className="pg-loading-screen" role="status" aria-label="Opening Photogram"><PhotogramMark size={60} /><span className="pg-loading-spinner" aria-hidden="true" /><span>Opening Photogram…</span></div>;
  }
  if (!user) return <GoogleSignIn key={pathname} />;

  return (
    <div className="pg-shell bg-white text-neutral-900 font-sans antialiased">
      {/* Desktop Left Sidebar */}
      <DesktopSidebar
        unread={unread + pendingBattles} onOpenNotifications={() => setIsNotificationsOpen(true)}
        onOpenSearch={() => setIsSearchOpen(true)}
      />

      {/* Mobile Top Navigation */}
      <MobileTopNav unread={unread + pendingBattles} onOpenNotifications={() => setIsNotificationsOpen(true)} />

      {/* Main Content Area */}
      <main className="pg-main md:pl-18 xl:pl-60" id="pg-main">
        {backgroundReady && pathname === '/' && <AnnouncementAlerts showPushPrompt />}
        <FeatureErrorBoundary key={pathname} name="Page Content">
          <Suspense fallback={<p className="pg-page-frame py-6 text-sm text-neutral-600" role="status">Opening page…</p>}>{children}</Suspense>
        </FeatureErrorBoundary>
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <MobileBottomNav />

      {/* Global Modals & Drawers */}
      <FeatureErrorBoundary name="Notifications">
        <Suspense fallback={isNotificationsOpen ? <PanelLoading label="Notifications" onClose={() => setIsNotificationsOpen(false)} /> : null}>
        {(backgroundReady || isNotificationsOpen) && <NotificationsModal onUnread={setUnread} onBattlePending={setPendingBattles}
          isOpen={isNotificationsOpen}
          onClose={() => setIsNotificationsOpen(false)}
        />}
        </Suspense>
      </FeatureErrorBoundary>

      <FeatureErrorBoundary name="Search">
        <Suspense fallback={isSearchOpen ? <PanelLoading label="Search" onClose={() => setIsSearchOpen(false)} /> : null}>
        {isSearchOpen && <SearchDrawer
          isOpen={isSearchOpen}
          onClose={() => setIsSearchOpen(false)}
        />}
        </Suspense>
      </FeatureErrorBoundary>
    </div>
  );
}

// Keep the signed-in shell visible while an on-demand modal bundle arrives.
function PanelLoading({label,onClose}:{label:string;onClose:()=>void}) {
  return <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/25 p-4 pt-20" role="status" aria-label={`Opening ${label}`}>
    <div className="w-full max-w-sm rounded-xl border border-neutral-200 bg-white p-4 shadow-lg text-neutral-900 flex items-center justify-between gap-2">
      <span>Opening {label}…</span><button type="button" className="rounded-lg border border-neutral-300 px-3 py-2 text-sm" onClick={onClose}>Cancel</button>
    </div>
  </div>;
}

export default AppLayout;
