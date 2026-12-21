'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import {
  LayoutGrid,
  Search,
  Compass, Globe2,
  MessageCircle,
  Bell,
  Aperture,
  Menu, Swords,
} from 'lucide-react';
import { friendBattlesEnabled } from '@/lib/friendBattles';
import { useAuth } from '@/context/AuthContext';
import { SidebarBrand } from './SidebarBrand';
import { SidebarItem } from './SidebarItem';
import { SidebarMoreMenu } from './SidebarMoreMenu';

interface DesktopSidebarProps {
  onOpenCreate: () => void;
  unread: number;
  onOpenNotifications: () => void;
  onOpenSearch: () => void;
}

export function DesktopSidebar({
  onOpenCreate,
  unread, onOpenNotifications,
  onOpenSearch,
}: DesktopSidebarProps) {
  const pathname = usePathname() || '';
  const { user } = useAuth();
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const moreButton = useRef<HTMLButtonElement>(null);
  const morePanel = useRef<HTMLDivElement>(null);
  const closeMore = useCallback((restoreFocus = false) => {
    setShowMoreMenu(false);
    if (restoreFocus) moreButton.current?.focus();
  }, []);

  useEffect(() => {
    if (!showMoreMenu) return;
    morePanel.current?.querySelector<HTMLElement>('a, button')?.focus();
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !morePanel.current?.contains(event.target) && !moreButton.current?.contains(event.target)) closeMore();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      closeMore(true);
    };
    const resize = () => {
      if (moreButton.current && !moreButton.current.getClientRects().length) closeMore();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    window.addEventListener('resize', resize);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
      window.removeEventListener('resize', resize);
    };
  }, [closeMore, showMoreMenu]);

  return (
    <aside className="pg-studio-sidebar hidden md:flex flex-col fixed top-0 left-0 h-dvh w-18 xl:w-60 border-r border-neutral-200 bg-white px-3 py-3 z-40 select-none">
      <div className="shrink-0 [&>a]:py-2"><SidebarBrand /></div>
      <div className="mt-1.5 min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain [scrollbar-width:thin]">
        <nav aria-label="Main navigation" className="space-y-0 [&_.pg-nav-row]:min-h-11! [&_.pg-nav-row]:py-2 [&_.pg-nav-row]:px-2 xl:[&_.pg-nav-row]:px-3">
          <SidebarItem label="Home" href="/" icon={LayoutGrid} isActive={pathname === '/'} />
          <SidebarItem label="Search" action={onOpenSearch} icon={Search} />
          {friendBattlesEnabled && <SidebarItem label="Friend Battles" href="/battle" icon={Swords} isActive={pathname === '/battle'} />}
          <SidebarItem label="World Chat" href="/world" icon={Globe2} isActive={pathname === '/world'} />
          <SidebarItem label="Explore" href="/explore" icon={Compass} isActive={pathname === '/explore'} />
          <SidebarItem
            label="Messages"
            href="/direct"
            icon={MessageCircle}
            isActive={pathname.startsWith('/direct')}
          />
          <SidebarItem label="Notifications" badge={unread} action={onOpenNotifications} icon={Bell} />
          <SidebarItem label="Post" action={onOpenCreate} icon={Aperture} />
          <SidebarItem label="Profile" href="/profile" isProfile isActive={pathname === '/profile'} user={user} />
        </nav>
      </div>

      <div className="mt-1.5 shrink-0">
        <button
          type="button"
          ref={moreButton}
          onClick={() => setShowMoreMenu((prev) => !prev)}
          aria-label="More" aria-expanded={showMoreMenu} aria-controls={showMoreMenu ? 'desktop-more-panel' : undefined}
          className="pg-nav-row pg-nav-idle w-full flex items-center gap-3 px-3 py-2 rounded-xl cursor-pointer"
        >
          <Menu className="w-6 h-6 stroke-[1.8]" />
          <span className="hidden xl:inline text-sm font-normal tracking-tight">More</span>
        </button>
        <SidebarMoreMenu isOpen={showMoreMenu} panelRef={morePanel} onClose={closeMore} />
      </div>
    </aside>
  );
}

export default DesktopSidebar;
