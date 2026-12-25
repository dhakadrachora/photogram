import type { Post } from '@/lib/types';
export const FEED_PAGE_SIZE = 8;
export type FeedCursor = { created_at: string; id: string };
const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const timestamp=/^[0-9TtZz:.+\-]+$/;
export function feedCursorFilter(cursor: FeedCursor): string {
  if(!uuid.test(cursor.id)||!timestamp.test(cursor.created_at)||!Number.isFinite(Date.parse(cursor.created_at)))throw Error('Invalid photo page cursor');
  return 'created_at.lt.'+cursor.created_at+',and(created_at.eq.'+cursor.created_at+',id.lt.'+cursor.id+')';
}
export function splitFeedPage<T extends FeedCursor>(rows: T[]) {
  const items=rows.slice(0,FEED_PAGE_SIZE);
  return {items,hasMore:rows.length>FEED_PAGE_SIZE,cursor:items.at(-1)};
}
export function appendFeedPosts(current: Post[], next: Post[]): Post[] {
 const known=new Set(current.map(post=>post.id));
 return [...current,...next.filter(post=>{if(known.has(post.id))return false;known.add(post.id);return true;})];
}
export type ReactionKind='like'|'save';
export function withReaction(post: Post, kind: ReactionKind, desired: boolean): Post {
 const field=kind==='like'?'has_liked':'has_saved';
 if(Boolean(post[field])===desired)return post;
 return {...post,[field]:desired,likes_count:kind==='like'?Math.max(0,post.likes_count+(desired?1:-1)):post.likes_count};
}
