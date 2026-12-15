'use client';

import { VerifiedBadge } from '@/components/common/VerifiedBadge';

import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { MoreHorizontal } from 'lucide-react';
import { Profile } from '@/lib/types';

interface PostHeaderProps {
  user: Profile;
  location?: string;
  onOpenMenu?: () => void;
}

export function PostHeader({ user, location, onOpenMenu }: PostHeaderProps) {
  return (
    <div className="flex items-center justify-between gap-2 px-4 py-2">
      <Link href={`/profile/${user.username}`} className="flex min-w-0 items-center gap-3 group">
        <div className="relative w-10 h-10 shrink-0 rounded-full p-[2px] bg-gradient-to-tr from-[#f09433] via-[#dc2743] to-[#bc1888]">
          <div className="w-full h-full rounded-full overflow-hidden bg-black p-[1.5px]">
            <Image
              src={user.avatar_url || '/avatar-default.svg'}
              alt={user.username}
              width={32}
              height={32}
              className="w-full h-full object-cover rounded-full"
            />
          </div>
        </div>

        <div className="flex min-w-0 flex-col">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-sm font-semibold text-white dark:text-white light:text-black group-hover:opacity-75">
              {user.username}
            </span>
            {user.is_verified && <VerifiedBadge small />}
          </div>
          {location && (
            <span className="text-[10px] text-neutral-400 -mt-0.5">{location}</span>
          )}
        </div>
      </Link>

      <button
        onClick={onOpenMenu}
        className="p-3 rounded-full text-neutral-600 hover:text-white dark:hover:text-white light:hover:text-black cursor-pointer"
        aria-label="More options"
      >
        <MoreHorizontal className="w-5 h-5" />
      </button>
    </div>
  );
}

export default PostHeader;
