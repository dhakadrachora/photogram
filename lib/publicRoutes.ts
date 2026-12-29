// Only information pages and explicitly opted-in share cards bypass member auth.
export const indexableInformationPaths = [
  '/', '/battle-guide', '/about', '/help', '/privacy', '/terms', '/invite', '/photo-challenge-ideas',
] as const;
export function isPublicInformationPath(path: string) {
  return path !== '/' && (indexableInformationPaths.some(p => p === path) || path === '/report');
}
export function isOptInSharePath(path: string) {
  return /^\/public\/(creator|result)\/[^/]+$/.test(path);
}
