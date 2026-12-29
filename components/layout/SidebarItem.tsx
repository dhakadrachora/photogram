'use client';

import React from 'react';
import Link, { useLinkStatus } from 'next/link';
import { useRouter } from 'next/navigation';
import { canWarmRoute } from '@/hooks/useRouteWarmup';
import Image from 'next/image';
import { LucideIcon } from 'lucide-react';
import { Profile } from '@/lib/types';

interface SidebarItemProps {
  label: string;
  href?: string;
  action?: () => void;
  icon?: LucideIcon;
  isActive?: boolean;
  badge?: number;
  hasNotification?: boolean;
  isProfile?: boolean;
  user?: Profile | null;
}

function NavigationProgress() {
  const { pending } = useLinkStatus();
  return pending ? <span className="pg-route-pending" role="status"><span className="sr-only">Opening page…</span></span> : null;
}

export function SidebarItem({
  label,
  href,
  action,
  icon: Icon,
  isActive = false,
  badge,
  hasNotification = false,
  isProfile = false,
  user,
}: SidebarItemProps) {
  const router = useRouter();
  const warm = () => { if (href && !isActive && canWarmRoute()) router.prefetch(href); };
  const content = (
    <div
      className={`pg-nav-row group flex items-center gap-3 px-3 py-3 rounded-xl transition-colors ${
        isActive
          ? 'pg-nav-selected'
          : 'pg-nav-idle'
      }`}
    >
      <div className="relative flex items-center justify-center">
        {isProfile ? (
          <div
            className={`w-6 h-6 rounded-full overflow-hidden p-[1.5px] ${
              isActive ? 'ring-2 ring-emerald-600' : ''
            }`}
          >
            <Image
              src={user?.avatar_url || '/avatar-default.svg'}
              alt={user?.username || 'Profile'}
              width={24}
              height={24}
              className="w-full h-full object-cover rounded-full"
            />
          </div>
        ) : (
          Icon && (
            <Icon
              className={`w-6 h-6 transition-transform group-hover:scale-105 ${
                isActive ? 'stroke-[2.8]' : 'stroke-[1.8]'
              }`}
            />
          )
        )}

        {/* Badge Notification */}
        {badge ? (
          <span className="pg-nav-badge absolute -top-1 -right-1 rounded-full px-1.5 text-[10px] font-bold">
            {badge > 99 ? '99+' : badge}
          </span>
        ) : null}

        {hasNotification ? (
          <span className="absolute top-0 right-0 w-2 h-2 rounded-full bg-[#ff3040] ring-2 ring-black" />
        ) : null}
      </div>

      <span className="hidden xl:inline text-sm font-medium tracking-tight">
        {label}
      </span>
    </div>
  );

  if (href) {
    return (
      <Link
        href={href}
        prefetch={href === '/' || href === '/battle' ? undefined : false}
        onMouseEnter={warm}
        onFocus={warm}
        aria-label={label}
        aria-current={isActive ? 'page' : undefined}
        data-testid={`nav-${label.toLowerCase()}`}
        className="relative block"
      >
        {content}<NavigationProgress />
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={action}
      aria-label={label}
      data-testid={`nav-${label.toLowerCase()}`}
      className="w-full text-left cursor-pointer"
    >
      {content}
    </button>
  );
}

export default SidebarItem;
