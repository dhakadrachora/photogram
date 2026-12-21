'use client';
import Link from 'next/link';
import { Bell, Globe2, Swords } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { friendBattlesEnabled } from '@/lib/friendBattles';
import PhotogramMark from './PhotogramMark';

export function MobileTopNav({ unread, onOpenNotifications }: { unread: number; onOpenNotifications: () => void }) {
  const pathname = usePathname() || '';
  return <header className="pg-topbar pg-studio-top sticky top-0 z-30 md:hidden w-full px-4 flex items-center justify-between">
    <Link href="/" className="pg-brand flex min-w-0 items-center gap-2.5 select-none" aria-label="Photogram home">
      <PhotogramMark />
      <span className="min-w-0 truncate text-[20px] font-bold tracking-tight">Photogram</span>
    </Link>
    <div className="flex shrink-0 items-center gap-1">
      {friendBattlesEnabled && <Link href="/battle" aria-label="Friend Battles" aria-current={pathname === '/battle' ? 'page' : undefined} className="pg-studio-icon pg-top-battle"><Swords size={20}/><span>Battle</span></Link>}
      <Link href="/world" aria-label="World Chat" aria-current={pathname === '/world' ? 'page' : undefined} className="pg-studio-icon"><Globe2 size={20}/></Link>
      <button type="button" onClick={onOpenNotifications} aria-label={unread ? 'Notifications, '+unread+' unread' : 'Notifications'} className="pg-studio-icon relative">
        <Bell size={21}/>{unread > 0 && <span className="absolute -right-0.5 -top-0.5 rounded-full bg-rose-600 px-1.5 text-[10px] text-white">{unread > 99 ? '99+' : unread}</span>}
      </button>
    </div>
  </header>;
}
