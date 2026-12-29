/** Accept direct Instagram Reel share URLs only. Strip tracking parameters before storage. */
export function normalizeInstagramReel(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 2048) return null;
  const match = value.trim().match(/^https:\/\/(?:www\.)?instagram\.com\/reel\/([A-Za-z0-9_-]{5,64})\/?(?:[?#][^\s]*)?$/);
  return match ? `https://www.instagram.com/reel/${match[1]}/` : null;
}
