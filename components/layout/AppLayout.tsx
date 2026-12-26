'use client';

import dynamic from 'next/dynamic';
import React, { useState, useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { DesktopSidebar } from './DesktopSidebar';
import { MobileTopNav } from './MobileTopNav';
import { MobileBottomNav } from './MobileBottomNav';
const CreateModal = dynamic(() => import('@/components/modals/CreateModal').then(m => m.CreateModal), {
  loading: () => <div role="status" className="fixed inset-x-3 bottom-24 z-40 mx-auto max-w-xs rounded-xl bg-neutral-900 p-3 text-center text-sm text-white">Opening upload…</div>,
});
import { NotificationsModal } from '@/components/modals/NotificationsModal';
const SearchDrawer = dynamic(() => import('@/components/modals/SearchDrawer').then(m => m.SearchDrawer));
import PublicHome from './PublicHome';
import PhotogramMark from './PhotogramMark';
import AnnouncementAlerts from './AnnouncementAlerts';
import { FeatureErrorBoundary } from '@/components/common/FeatureErrorBoundary';

interface AppLayoutProps {
  children: React.ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  const pathname = usePathname() || '';
  const router = useRouter();
  const { user, isLoading, sessionError, retrySession, logout } = useAuth();

  const isAuthPage = pathname.startsWith('/login') || pathname.startsWith('/accounts');
  const isPublicPage =
    isAuthPage ||
    pathname === '/help' ||
    pathname === '/report' ||
    pathname === '/announcements' ||
    pathname === '/kota-photo' ||
    pathname === '/instagram-alternative' ||
    pathname === '/invite' ||
    pathname === '/photo-challenge-ideas' ||
    pathname === '/battle' ||
    pathname.startsWith('/about') ||
    pathname.startsWith('/privacy') ||
    pathname.startsWith('/terms');
  const [appLaunch, setAppLaunch] = useState(false);
  useEffect(() => {
    const installed = window.matchMedia('(display-mode: standalone), (display-mode: minimal-ui)');
    const sync = () => setAppLaunch(
      document.documentElement.getAttribute('data-pg-social-browser') === '1' ||
      new URLSearchParams(window.location.search).get('launch') === 'app' ||
      installed.matches || (navigator as Navigator & { standalone?: boolean }).standalone === true ||
      document.referrer === 'android-app://online.photogramweb.twa' ||
      document.referrer.startsWith('android-app://online.photogramweb.twa/')
    );
    sync();
    if (installed.addEventListener) installed.addEventListener('change', sync);
    else installed.addListener(sync);
    window.addEventListener('popstate', sync);
    return () => {
      if (installed.removeEventListener) installed.removeEventListener('change', sync);
      else installed.removeListener(sync);
      window.removeEventListener('popstate', sync);
    };
  }, [pathname]);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createHashtag, setCreateHashtag] = useState('');
  const openCreate = () => { setCreateHashtag(''); setIsCreateOpen(true); };
  useEffect(() => {
    const open = (event: Event) => {
      if (!user) return;
      const tag = (event as CustomEvent<{hashtag?: string}>).detail?.hashtag;
      setCreateHashtag(typeof tag === 'string' && tag === 'KotaPhoto' ? tag : '');
      setIsCreateOpen(true);
    };
    window.addEventListener('pg-create-photo', open);
    return () => window.removeEventListener('pg-create-photo', open);
  }, [user]);
  const [unread,setUnread] = useState(0);
  const [pendingBattles,setPendingBattles] = useState(0);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);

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

  // Authentication Guard: If not logged in and not on public/auth page, redirect to /login
  useEffect(() => {
    if (isLoading || sessionError || user || isPublicPage) return;
    const requireLogin = () => {
      if (pathname === '/' && !appLaunch && !/^#[a-f0-9-]{36}$/i.test(window.location.hash)) return;
      const returnTo = pathname + window.location.search + window.location.hash;
      router.replace(`/login?next=${encodeURIComponent(returnTo)}`);
    };
    requireLogin();
    if (pathname === '/') {
      window.addEventListener('hashchange', requireLogin);
      return () => window.removeEventListener('hashchange', requireLogin);
    }
  }, [user, isLoading, sessionError, isPublicPage, pathname, router, appLaunch]);

  if (!user && sessionError && !isLoading && (!isPublicPage || pathname === '/battle')) {
    return (
      <main className="grid min-h-dvh place-items-center bg-white px-6 text-center text-neutral-900">
        <div className="max-w-sm space-y-4" role="alert">
          <h1 className="text-xl font-semibold">Could not load your profile</h1>
          <p className="text-sm text-neutral-600">Photogram could not restore your account profile. Check your connection, then retry or sign in again. Your posts and account are not deleted by signing out.</p>
          <button type="button" onClick={retrySession} className="rounded-lg bg-sky-700 px-5 py-2 text-sm font-semibold text-white">Try again</button>
          <button type="button" onClick={() => void logout()} className="block w-full rounded-lg border border-neutral-300 px-5 py-2 text-sm font-semibold text-neutral-800">Sign out and log in again</button>
        </div>
      </main>
    );
  }

  // Keep the public homepage indexable. A pre-paint browser hint hides it only
  // while a returning member's real Supabase session is being restored.
  // The hint never grants authentication or access to member data.
  if (pathname === '/' && !user) {
    return isLoading || appLaunch ? (
      <div className={appLaunch ? 'pg-home-pending pg-app-launch' : 'pg-home-pending'}>
        {!appLaunch && <div className="pg-public-preview"><PublicHome /></div>}
        <div className="pg-returning-loader" role="status" aria-label="Restoring your session">
          <div className="flex flex-col items-center gap-4">
            <PhotogramMark size={64} />
            <div className="pg-loading-spinner" aria-hidden="true" />
            <span className="text-sm text-neutral-600">Opening Photogram…</span>
          </div>
        </div>
      </div>
    ) : <PublicHome />;
  }

  // Public & Auth pages render without the main app chrome when unauthenticated
  if (isAuthPage || (!user && isPublicPage)) {
    return <div className="pg-public-surface min-h-dvh bg-white text-neutral-900">{children}</div>;
  }

  // Splash loading screen while verifying persistent session
  if (isLoading || (!user && !isPublicPage)) {
    return (
      <div className="pg-loading-screen" role="status" aria-label="Opening Photogram"><PhotogramMark size={60} /><span className="pg-loading-spinner" aria-hidden="true" /><span>Opening Photogram…</span></div>
    );
  }

  return (
    <div className="pg-shell bg-white text-neutral-900 font-sans antialiased">
      {/* Desktop Left Sidebar */}
      <DesktopSidebar
        onOpenCreate={openCreate}
        unread={unread + pendingBattles} onOpenNotifications={() => setIsNotificationsOpen(true)}
        onOpenSearch={() => setIsSearchOpen(true)}
      />

      {/* Mobile Top Navigation */}
      <MobileTopNav unread={unread + pendingBattles} onOpenNotifications={() => setIsNotificationsOpen(true)} />

      {/* Main Content Area */}
      <main className="pg-main md:pl-18 xl:pl-60" id="pg-main">
        {user && pathname === '/' && <AnnouncementAlerts showPushPrompt />}
        <FeatureErrorBoundary key={pathname} name="Page Content">
          {children}
        </FeatureErrorBoundary>
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <MobileBottomNav onOpenCreate={openCreate} />

      {/* Global Modals & Drawers */}
      <FeatureErrorBoundary name="Create Post">
        {isCreateOpen && <CreateModal
          isOpen={isCreateOpen}
          initialHashtag={createHashtag}
          onClose={() => setIsCreateOpen(false)}
        />}
      </FeatureErrorBoundary>

      <FeatureErrorBoundary name="Notifications">
        <NotificationsModal onUnread={setUnread} onBattlePending={setPendingBattles}
          isOpen={isNotificationsOpen}
          onClose={() => setIsNotificationsOpen(false)}
        />
      </FeatureErrorBoundary>

      <FeatureErrorBoundary name="Search">
        {isSearchOpen && <SearchDrawer
          isOpen={isSearchOpen}
          onClose={() => setIsSearchOpen(false)}
        />}
      </FeatureErrorBoundary>
    </div>
  );
}

export default AppLayout;
