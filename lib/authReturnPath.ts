const origin = 'https://photogram.invalid';
const unsafe = /[\\\u0000-\u0020\u007f]/u;

/** Limit post-login navigation to ordinary, local page routes. */
export function safeAuthReturnPath(value: string | null | undefined): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || unsafe.test(value)) return '/';
  try {
    const url = new URL(value, origin);
    if (url.origin !== origin || url.username || url.password || /%2f/i.test(url.pathname)) return '/';
    const path = decodeURIComponent(url.pathname);
    if (path.startsWith('//') || unsafe.test(path) || /^\/(?:login|auth|api|_next)(?:\/|$)/i.test(path)) return '/';
    return url.pathname + url.search + url.hash;
  } catch { return '/'; }
}
