import type { Post } from '@/lib/types';

// Rank only photos already returned by the viewer's normal RLS-protected feed.
// Never treat a date window, a fabricated counter, or a private media source as popularity.
export function popularPosts(posts: Post[]): Post[] {
  const count = (value: number) => Number.isSafeInteger(value) && value > 0 ? value : 0;
  const time = (post: Post) => {
    const parsed = Date.parse(post.created_at);
    return Number.isFinite(parsed) ? parsed : 0;
  };
  return posts.filter(post =>
    post.media.some(media => media.media_type === 'image' && Boolean(media.media_url)) &&
    (count(post.likes_count) > 0 || count(post.comments_count) > 0)
  ).sort((a, b) =>
    count(b.likes_count) - count(a.likes_count) ||
    time(b) - time(a) ||
    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  );
}
