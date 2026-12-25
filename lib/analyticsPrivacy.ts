import type { BeforeSendEvent } from '@vercel/analytics/next';

const PUBLIC_OR_APP_PATHS = new Set([
  '/', '/about', '/announcements', '/battle', '/direct', '/explore', '/help',
  '/instagram-alternative', '/invite', '/kota-photo', '/login', '/privacy',
  '/photo-challenge-ideas', '/profile', '/report', '/settings', '/terms', '/world',
]);

// Only count navigation between known app sections. The provider receives no
// query strings, hash fragments, usernames, match identifiers or account IDs.
// Do not count password recovery and unknown/auth callback routes at all.
export function anonymizePageview(event: BeforeSendEvent): BeforeSendEvent | null {
  if (event.type !== 'pageview') return null;
  try {
    const url = new URL(event.url);
    if (url.origin !== 'https://photogramweb.online') return null;
    const path = url.pathname.replace(/\/+$/, '') || '/';
    const safePath = path.startsWith('/profile/') ? '/profile'
      : path.startsWith('/settings/') ? '/settings' : path;
    if (!PUBLIC_OR_APP_PATHS.has(safePath)) return null;
    return { type: 'pageview', url: `${url.origin}${safePath}` };
  } catch {
    return null;
  }
}
