import type { Post } from '@/lib/types';
// A transparent ranking of recent loaded posts, not a global trending claim.
export function recentPopularPosts(posts: Post[], now = Date.now()): Post[] {
  const score = (p: Post) => Math.max(0, Number(p.likes_count) || 0) + 2 * Math.max(0, Number(p.comments_count) || 0);
  return posts.filter(p => {
    const age = now - Date.parse(p.created_at);
    return age >= 0 && age <= 7 * 86400000 && score(p) > 0;
  }).sort((a,b) => score(b) - score(a) || Date.parse(b.created_at) - Date.parse(a.created_at));
}
