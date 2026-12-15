const approvedHosts = new Set(['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com']);
export function pushEndpoint(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 2048 || /[\\\s]/.test(value)) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port && !url.hash && approvedHosts.has(url.hostname) && url.pathname.length > 1 ? url.href : null;
  } catch { return null; }
}
export function pushKey(value: unknown, length: number): value is string {
  return typeof value === 'string' && value.length === length && /^[A-Za-z0-9_-]+$/.test(value);
}
