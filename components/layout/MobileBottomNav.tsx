'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { Home, Compass, PlusSquare, MessageCircle } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

interface MobileBottomNavProps {
  onOpenCreate: () => void;
}

export function MobileBottomNav({ onOpenCreate }: MobileBottomNavProps) {
  const pathname = usePathname() || '';
  const { user } = useAuth();

  return (
    <nav className="pg-bottom-bar fixed bottom-0 left-0 right-0 z-30 md:hidden bg-white/95 backdrop-blur-md border-t border-neutral-200 px-3 flex items-center justify-around">
      {/* 1. Home */}
      <Link href="/" aria-label="Home" aria-current={pathname === '/' ? 'page' : undefined} className="p-2 text-white dark:text-white light:text-black">
        <Home
          className={`w-6 h-6 ${
            pathname === '/' ? 'stroke-[2.8]' : 'stroke-[1.8] opacity-70'
          }`}
        />
      </Link>

      {/* 2. Explore */}
      <Link href="/explore" aria-label="Explore" aria-current={(pathname === '/explore' || pathname === '/demo') ? 'page' : undefined} className="p-2 text-white dark:text-white light:text-black">
        <Compass
          className={`w-6 h-6 ${
            (pathname === '/explore' || pathname === '/demo') ? 'stroke-[2.8]' : 'stroke-[1.8] opacity-70'
          }`}
        />
      </Link>

      {/* 4. Create (+) Button */}
      <button
        onClick={onOpenCreate}
        className="p-1.5 rounded-xl text-white dark:text-white light:text-black active:scale-90 transition-transform cursor-pointer"
        aria-label="Create Photo Post"
      >
        <PlusSquare className="w-7 h-7 stroke-[1.8]" />
      </button>

      {/* 5. Messages (Direct) */}
      <Link href="/direct" aria-label="Messages" aria-current={pathname.startsWith('/direct') ? 'page' : undefined} className="p-2 text-white dark:text-white light:text-black">
        <MessageCircle
          className={`w-6 h-6 ${
            pathname.startsWith('/direct') ? 'stroke-[2.8]' : 'stroke-[1.8] opacity-70'
          }`}
        />
      </Link>

      {/* 5. Profile Avatar */}
      <Link href="/profile" aria-label="Profile" aria-current={pathname === '/profile' ? 'page' : undefined} className="p-1 text-white dark:text-white light:text-black">
        <div
          className={`relative w-7 h-7 rounded-full overflow-hidden p-[1px] ${
            pathname === '/profile' ? 'ring-2 ring-neutral-900' : ''
          }`}
        >
          <Image
            src={
              user?.avatar_url ||
              '/avatar-default.svg'
            }
            alt="Profile"
            width={28}
            height={28}
            className="w-full h-full object-cover rounded-full"
          />
        </div>
      </Link>
    </nav>
  );
}

export default MobileBottomNav;
