'use client';
import Link from 'next/link';
import { Bell, Globe2 } from 'lucide-react';
import PhotogramMark from './PhotogramMark';

export function MobileTopNav({ unread, onOpenNotifications }: { unread: number; onOpenNotifications: () => void }) {
  return <header className="pg-topbar pg-studio-top sticky top-0 z-30 md:hidden w-full px-4 flex items-center justify-between">
    <Link href="/" className="pg-brand flex min-w-0 items-center gap-2.5 select-none" aria-label="Photogram home">
      <PhotogramMark />
      <span className="min-w-0"><span className="block text-[21px] font-bold leading-tight tracking-[-0.06em]">photogram<span className="text-[#34816d]">.</span></span><span className="block text-[9px] font-semibold tracking-[0.19em] uppercase text-[#596c63]">Life in frames</span></span>
    </Link>
    <div className="flex items-center gap-1.5">
      <Link href="/world" aria-label="World Chat" className="pg-studio-icon"><Globe2 size={21}/></Link>
      <button type="button" onClick={onOpenNotifications} aria-label={unread ? 'Notifications, '+unread+' unread' : 'Notifications'} className="pg-studio-icon relative">
        <Bell size={21}/>{unread > 0 && <span className="absolute -right-0.5 -top-0.5 rounded-full bg-rose-600 px-1.5 text-[10px] text-white">{unread > 99 ? '99+' : unread}</span>}
      </button>
    </div>
  </header>;
}
