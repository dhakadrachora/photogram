'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { friendBattlesEnabled } from '@/lib/friendBattles';

type Connection = { saveData?: boolean; effectiveType?: string };
export function canWarmRoute() {
  const connection = (navigator as Navigator & { connection?: Connection }).connection;
  return navigator.onLine && !document.hidden && !connection?.saveData
    && !['slow-2g', '2g', '3g'].includes(connection?.effectiveType || '');
}

// Prefetch route code, not member data. Do it only after the authenticated
// shell is ready, on a healthy connection, with one route at a time.
export function useRouteWarmup(viewerId?: string, ready = false) {
  const router = useRouter();
  useEffect(() => {
    if (!viewerId || !ready || !canWarmRoute()) return;
    const routes = ['/profile', '/explore', '/world', '/direct', '/settings'];
    if (friendBattlesEnabled) routes.unshift('/battle');
    let timer: number;
    let idle: number | undefined;
    let stopped = false;
    const run = () => {
      if (stopped || !canWarmRoute()) return;
      const next = routes.shift();
      if (!next) return;
      if (next !== location.pathname) router.prefetch(next);
      timer = window.setTimeout(schedule, 1500);
    };
    const schedule = () => {
      if (stopped) return;
      if (typeof window.requestIdleCallback === 'function') idle = window.requestIdleCallback(run);
      else timer = window.setTimeout(run, 350);
    };
    timer = window.setTimeout(schedule, 4500);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      if (idle !== undefined) window.cancelIdleCallback?.(idle);
    };
  }, [viewerId, ready, router]);
}
