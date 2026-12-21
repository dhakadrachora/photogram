'use client';

import React from 'react';
import Link from 'next/link';
import { Moon, Sun, Bookmark, Settings, LogOut } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { useAuth } from '@/context/AuthContext';

interface SidebarMoreMenuProps {
  isOpen: boolean;
  panelRef: React.RefObject<HTMLDivElement | null>;
  onClose: (restoreFocus?: boolean) => void;
}

export function SidebarMoreMenu({ isOpen, panelRef, onClose }: SidebarMoreMenuProps) {
  const { theme, toggleTheme } = useTheme();
  const { logout } = useAuth();

  if (!isOpen) return null;

  return (
    <div
      ref={panelRef}
      id="desktop-more-panel"
      role="group"
      aria-label="More options"
      className="fixed bottom-4 left-20 xl:left-62 z-50 w-64 max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl border border-neutral-200 bg-white p-2 text-neutral-800 shadow-2xl animate-in fade-in"
      onBlur={event => {
        if (event.relatedTarget && !(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) && !(event.relatedTarget instanceof HTMLElement && event.relatedTarget.getAttribute('aria-controls') === 'desktop-more-panel')) onClose();
      }}
    >
      <Link
        href="/profile"
        onClick={() => onClose()}
        className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium text-neutral-800 hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-emerald-700 transition-colors"
      >
        <Bookmark className="w-4 h-4" />
        <span>Saved</span>
      </Link>

      <button
        onClick={() => {
          toggleTheme();
          onClose(true);
        }}
        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium text-neutral-800 hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-emerald-700 transition-colors text-left"
      >
        {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-blue-500" />}
        <span>Switch appearance ({theme === 'dark' ? 'Light' : 'Dark'})</span>
      </button>

      <Link
        href="/settings"
        onClick={() => onClose()}
        className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium text-neutral-800 hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-emerald-700 transition-colors"
      >
        <Settings className="w-4 h-4" />
        <span>Settings</span>
      </Link>

      <div className="h-[1px] bg-neutral-200 my-1" />

      <button
        onClick={() => {
          logout();
          onClose();
        }}
        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium text-red-700 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-red-700 transition-colors text-left"
      >
        <LogOut className="w-4 h-4" />
        <span>Log out</span>
      </button>
    </div>
  );
}

export default SidebarMoreMenu;
