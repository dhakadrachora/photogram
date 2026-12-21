import type { Post } from '@/lib/types';
import { isDiscoverableProfile } from '@/lib/discovery';
function recent(posts: Post[], now: number) {
  return posts.filter(p => { const age = now - Date.parse(p.created_at); return age >= 0 && age <= 7 * 86400000; });
}
function extract(caption: string): string[] {
  return [...new Set((caption.match(/#(?:[a-zA-Z0-9_\u0900-\u097F])+/g) || []).map(s => s.slice(1).normalize('NFC').toLowerCase()).filter(s => s.length <= 64))];
}
export function captionHasTag(caption: string, tag: string) {
  return extract(caption || '').includes(tag.replace(/^#/, '').normalize('NFC').toLowerCase());
}
export function discoverHashtags(posts: Post[], now = Date.now()) {
  const counts = new Map<string, number>();
  for (const p of recent(posts, now)) for (const tag of extract(p.caption || '')) counts.set(tag, (counts.get(tag) || 0) + 1);
  return [...counts].map(([tag,posts]) => ({tag,posts})).sort((a,b) => b.posts - a.posts || a.tag.localeCompare(b.tag)).slice(0,8);
}
export function discoverCreators(posts: Post[], now = Date.now()) {
  const counts = new Map<string, {id: string; username: string; posts: number}>();
  for (const p of recent(posts, now)) {
    if (!p.user_id || p.user?.id !== p.user_id || !isDiscoverableProfile(p.user)) continue;
    const item = counts.get(p.user_id) || {id:p.user_id,username:p.user.username,posts:0};
    item.posts++; counts.set(p.user_id,item);
  }
  return [...counts.values()].sort((a,b) => b.posts-a.posts || a.username.localeCompare(b.username)).slice(0,5);
}
