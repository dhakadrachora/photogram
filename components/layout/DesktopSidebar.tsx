'use client';

import React, { useState } from 'react';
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

  return (
    <aside className="pg-studio-sidebar hidden md:flex flex-col justify-between fixed top-0 left-0 h-dvh overflow-y-auto w-18 xl:w-60 border-r border-neutral-200 bg-white px-3 py-5 z-40 select-none">
      <div className="space-y-6">
        <SidebarBrand />

        <nav aria-label="Main navigation" className="space-y-1">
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

      <div className="relative">
        <SidebarMoreMenu isOpen={showMoreMenu} onClose={() => setShowMoreMenu(false)} />

        <button
          onClick={() => setShowMoreMenu((prev) => !prev)}
          aria-label="More" aria-expanded={showMoreMenu} className="pg-nav-row pg-nav-idle w-full flex items-center gap-3 px-3 py-3 rounded-xl cursor-pointer"
        >
          <Menu className="w-6 h-6 stroke-[1.8]" />
          <span className="hidden xl:inline text-sm font-normal tracking-tight">More</span>
        </button>
      </div>
    </aside>
  );
}

export default DesktopSidebar;
