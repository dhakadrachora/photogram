'use client';

import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { Post, Comment, Profile } from '@/lib/types';
import { useAuth } from '@/context/AuthContext';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';

type FollowTarget = Pick<Profile, 'id' | 'username'>;

interface PostsContextType {
  posts: Post[];
  savedPosts: Post[];
  isLoadingPosts: boolean;
  postsError: boolean;
  hasMorePosts: boolean;
  loadMorePosts: () => void;
  isFollowing: (profile: FollowTarget) => boolean;
  toggleFollow: (profile: FollowTarget) => Promise<boolean>;
  toggleLike: (postId: string) => Promise<boolean>;
  addComment: (postId: string, text: string) => Promise<boolean>;
  toggleSave: (postId: string) => Promise<boolean>;
  createPost: (newPost: Omit<Post, 'id' | 'likes_count' | 'comments_count' | 'created_at'>) => Promise<void>;
  updatePost: (postId: string, data: { caption?: string; location?: string }) => Promise<{ success: boolean; error?: string }>;
  deletePost: (postId: string) => Promise<boolean>;
  refreshPosts: () => void;
}

const PostsContext = createContext<PostsContextType>({
  posts: [],
  savedPosts: [],
  isLoadingPosts: true,
  postsError: false,
  hasMorePosts: false,
  loadMorePosts: () => {},
  isFollowing: () => false,
  toggleFollow: async () => false,
  toggleLike: async () => false,
  addComment: async () => false,
  toggleSave: async () => false,
  createPost: async () => {},
  updatePost: async () => ({ success: true }),
  deletePost: async () => false,
  refreshPosts: () => {},
});

export function PostsProvider({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  const viewerId = user?.id;
  const pendingReactions = useRef(new Set<string>());
  const fetchVersion = useRef(0);
  const activeFetch = useRef<AbortController | null>(null);
  const lastFeedFetch = useRef(0);
  const [posts, setPosts] = useState<Post[]>([]);
  const [isLoadingPosts, setIsLoadingPosts] = useState<boolean>(true);
  const [postsError, setPostsError] = useState(false);
  const [postLimit, setPostLimit] = useState<number>(12);
  const [hasMorePosts, setHasMorePosts] = useState<boolean>(false);
  const [following, setFollowing] = useState<Record<string, boolean>>({});
  const followsInProgress = useRef(new Set<string>());

  useEffect(() => {
    setFollowing({});
    if (!viewerId || isLoading) return;
    if (!isSupabaseConfigured()) {
      try {
        setFollowing(JSON.parse(localStorage.getItem(`photogram_following_${viewerId}`) || '{}'));
      } catch {}
      return;
    }
    let active = true;
    supabase.from('follows').select('following_id').eq('follower_id', viewerId).then(({ data, error }) => {
      if (active && !error) {
        setFollowing(Object.fromEntries((data || []).map((row) => [row.following_id, true])));
      }
    });
    return () => { active = false; };
  }, [viewerId, isLoading]);

  const isFollowing = (profile: FollowTarget) => Boolean(following[
    isSupabaseConfigured() ? profile.id : profile.username
  ]);

  const toggleFollow = async (profile: FollowTarget) => {
    if (!viewerId || viewerId === profile.id || followsInProgress.current.has(profile.id)) return false;
    const configured = isSupabaseConfigured();
    const key = configured ? profile.id : profile.username;
    const enabled = !isFollowing(profile);
    followsInProgress.current.add(profile.id);
    try {
      if (configured) {
        const match = { follower_id: viewerId, following_id: profile.id };
        const { error } = enabled
          ? await supabase.from('follows').upsert(match, { onConflict: 'follower_id,following_id', ignoreDuplicates: true })
          : await supabase.from('follows').delete().match(match);
        if (error) return false;
      }
      setFollowing((current) => ({ ...current, [key]: enabled }));
      if (!configured) {
        const cacheKey = `photogram_following_${viewerId}`;
        localStorage.setItem(cacheKey, JSON.stringify({
          ...JSON.parse(localStorage.getItem(cacheKey) || '{}'), [key]: enabled,
        }));
      }
      return true;
    } catch {
      return false;
    } finally {
      followsInProgress.current.delete(profile.id);
    }
  };

  // Fetch real posts from Supabase PostgreSQL tables
  const fetchPostsFromSupabase = useCallback(async () => {
    if (!isSupabaseConfigured()) return;
    const version = ++fetchVersion.current;
    activeFetch.current?.abort();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    activeFetch.current = controller;
    lastFeedFetch.current = Date.now();
    try {
      const { data, error } = await supabase
        .from('posts')
        .select(`
          id,
          user_id,
          caption,
          location,
          created_at,
          profiles (
            id,
            username,
            full_name,
            avatar_url,
            is_verified
          ),
          post_media!inner (
            id,
            media_url,
            media_type,
            display_order
          ),
          likes (
            user_id
          ),
          comments (
            id,
            user_id,
            text,
            created_at,
            profiles (
              username,
              avatar_url,
              is_verified
            )
          ),
          saved_posts (
            user_id
          )
        `)
        .eq('post_media.media_type', 'image')
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .limit(postLimit + 1)
        .abortSignal(controller.signal);

      if (error || !data) throw error || new Error('Feed unavailable');
      if (version === fetchVersion.current) {
        const hasMore = data.length > postLimit;
        setHasMorePosts(hasMore);
        const sliced = hasMore ? data.slice(0, postLimit) : data;
        const formattedPosts: Post[] = sliced.filter((item) => item.post_media?.some((media) => media.media_type === 'image')).map((item: any) => {
          const mediaList = item.post_media.filter((media: { media_type: string }) => media.media_type === 'image').sort(
            (a: any, b: any) => a.display_order - b.display_order
          );
          const hasLiked = viewerId
            ? (item.likes || []).some((l: any) => l.user_id === viewerId)
            : false;
          const hasSaved = viewerId
            ? (item.saved_posts || []).some((s: any) => s.user_id === viewerId)
            : false;

          return {
            id: item.id,
            user_id: item.user_id,
            user: item.profiles || {
              id: item.user_id,
              username: 'photogram_user',
              full_name: 'Photogram User',
              avatar_url: '/avatar-default.svg',
              is_verified: false,
            },
            caption: item.caption || '',
            location: item.location || '',
            media: mediaList,
            likes_count: (item.likes || []).length,
            comments_count: (item.comments || []).length,
            comments: (item.comments || []).map((comment: {
              id: string; user_id: string; text: string; created_at: string; profiles: Comment['user'] | null;
            }): Comment => ({
              id: comment.id,
              post_id: item.id,
              user_id: comment.user_id,
              user: comment.profiles || { username: 'Photogram user', avatar_url: '' },
              text: comment.text,
              created_at: comment.created_at,
            })).sort((a: Comment, b: Comment) => a.created_at.localeCompare(b.created_at)),
            has_liked: hasLiked,
            has_saved: hasSaved,
            created_at: item.created_at,
          };
        });

        setPosts(formattedPosts);
        setPostsError(false);
      }
    } catch (e) {
      if (version === fetchVersion.current) setPostsError(true);
      if (!controller.signal.aborted) console.warn('Could not fetch Supabase posts:', e);
    } finally {
      clearTimeout(timeout);
      if (version === fetchVersion.current) {
        activeFetch.current = null;
        setIsLoadingPosts(false);
      }
    }
  }, [viewerId, postLimit]);

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      try {
        const cached = localStorage.getItem('insta_posts');
        if (cached) setPosts(JSON.parse(cached));
      } catch {}
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured() || isLoading) return;
    if (!viewerId) { setPosts([]); setPostsError(false); setIsLoadingPosts(false); return; }
    void fetchPostsFromSupabase();
    let timer: number | undefined;
    const schedule = () => {
      if (document.hidden || timer !== undefined) return;
      timer = window.setTimeout(() => {
        timer = undefined;
        if (activeFetch.current) { schedule(); return; }
        void fetchPostsFromSupabase();
      }, 1800);
    };
    const refreshOnReturn = () => {
      if (Date.now() - lastFeedFetch.current >= 30000) schedule();
    };
    document.addEventListener('visibilitychange',refreshOnReturn);
    window.addEventListener('online',schedule);

    const channel = supabase.channel('public_posts_realtime');
    for (const table of ['posts', 'post_media', 'likes', 'comments']) {
      channel.on('postgres_changes', { event: '*', schema: 'public', table }, (event) => {
        if (event.eventType !== 'DELETE' && (event.new as {user_id?:string}).user_id === viewerId && table !== 'likes') return;
        schedule();
      });
    }
    channel.subscribe();
    window.addEventListener('focus', refreshOnReturn);

    const versionRef = fetchVersion;
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange',refreshOnReturn);
      window.removeEventListener('online',schedule);
      window.removeEventListener('focus', refreshOnReturn);
      ++versionRef.current;
      activeFetch.current?.abort();
      activeFetch.current = null;
      void supabase.removeChannel(channel);
    };
  }, [fetchPostsFromSupabase, isLoading, viewerId]);

  useEffect(() => {
    if (isSupabaseConfigured() || posts.length === 0) return;
    try {
      localStorage.setItem('insta_posts', JSON.stringify(posts));
    } catch {}
  }, [posts]);

  const toggleReaction = async (postId: string, kind: 'like' | 'save') => {
    const target = posts.find((post) => post.id === postId);
    if (!user || !target) return false;

    const key = `${kind}:${postId}`;
    if (pendingReactions.current.has(key)) return true;
    pendingReactions.current.add(key);

    const field = kind === 'like' ? 'has_liked' : 'has_saved';
    const enabled = !target[field];
    const table = kind === 'like' ? 'likes' : 'saved_posts';
    try {
      if (isSupabaseConfigured()) {
        const match = { post_id: postId, user_id: user.id };
        const { error } = enabled
          ? await supabase.from(table).upsert(match, { onConflict: 'post_id,user_id', ignoreDuplicates: true })
          : await supabase.from(table).delete().match(match);
        if (error) return false;
        setPosts(current => current.map(post => post.id !== postId || post[field] === enabled ? post : {
          ...post, [field]: enabled,
          likes_count: kind === 'like' ? Math.max(0,post.likes_count + (enabled ? 1 : -1)) : post.likes_count
        }));
      } else {
        setPosts((current) => current.map((post) => post.id === postId ? {
          ...post,
          [field]: enabled,
          likes_count: kind === 'like'
            ? Math.max(0, post.likes_count + (enabled ? 1 : -1))
            : post.likes_count,
        } : post));
      }
      return true;
    } catch {
      return false;
    } finally {
      pendingReactions.current.delete(key);
    }
  };

  const addComment = async (postId: string, text: string) => {
    const message = text.trim();
    const target = posts.find((post) => post.id === postId);
    if (!user || !target || !message || message.length > 2200) return false;

    const comment: Comment = {
      id: crypto.randomUUID(),
      post_id: postId,
      user_id: user.id,
      user,
      text: message,
      created_at: new Date().toISOString(),
    };
    try {
      if (isSupabaseConfigured()) {
        const { error } = await supabase.from('comments').insert({
          id: comment.id, post_id: postId, user_id: user.id, text: message,
        });
        if (error) return false;
        await fetchPostsFromSupabase();
      } else {
        setPosts((current) => current.map((post) => post.id === postId ? {
          ...post, comments: [...(post.comments || []), comment], comments_count: post.comments_count + 1,
        } : post));
      }
      return true;
    } catch {
      return false;
    }
  };

  const createPost = async (newPostData: Omit<Post, 'id' | 'likes_count' | 'comments_count' | 'created_at'>) => {
    if (!user) throw new Error('Sign in to publish a post.');
    if (!newPostData.media.length || newPostData.media.some((media) => media.media_type !== 'image')) {
      throw new Error('Add photos to publish.');
    }

    if (isSupabaseConfigured()) {
      const { data, error } = await supabase.from('posts').insert({
        user_id: user.id,
        caption: newPostData.caption || '',
        location: newPostData.location || '',
      }).select('id, created_at').single();
      if (error) throw new Error(error.message);

      const { error: mediaError } = await supabase.from('post_media').insert(
        newPostData.media.map((media, index) => ({
          post_id: data.id,
          media_url: media.media_url,
          media_type: media.media_type,
          display_order: index,
        }))
      );
      if (mediaError) {
        await supabase.from('posts').delete().eq('id', data.id).eq('user_id', user.id);
        throw new Error(mediaError.message);
      }
      await fetchPostsFromSupabase();
      return;
    }

    setPosts((current) => [{
      ...newPostData,
      id: crypto.randomUUID(),
      likes_count: 0,
      comments_count: 0,
      comments: [],
      has_liked: false,
      has_saved: false,
      created_at: new Date().toISOString(),
    }, ...current]);
  };

  const updatePost = async (postId: string, data: { caption?: string; location?: string }) => {
    if (!user || !posts.some((post) => post.id === postId && post.user_id === user.id)) {
      return { success: false, error: 'Only the author can edit this post.' };
    }
    if (isSupabaseConfigured()) {
      const { data: updated, error } = await supabase.from('posts').update(data)
        .eq('id', postId).eq('user_id', user.id).select('id').maybeSingle();
      if (error || !updated) return { success: false, error: error?.message || 'Post could not be updated.' };
    }
    setPosts((current) => current.map((post) => post.id === postId ? { ...post, ...data } : post));
    return { success: true };
  };

  const deletePost = async (postId: string) => {
    if (!user || !posts.some((post) => post.id === postId && post.user_id === user.id)) return false;
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase.from('posts').delete()
        .eq('id', postId).eq('user_id', user.id).select('id').maybeSingle();
      if (error || !data) return false;
    }
    setPosts((current) => {
      const remaining = current.filter((post) => post.id !== postId);
      if (!isSupabaseConfigured() && !remaining.length) localStorage.removeItem('insta_posts');
      return remaining;
    });
    return true;
  };

  const savedPosts = posts.filter((p) => p.has_saved);

  const loadMorePosts = useCallback(() => {
    setIsLoadingPosts(true);
    setPostLimit((prev) => prev + 20);
  }, []);

  return (
    <PostsContext.Provider
      value={{
        posts,
        savedPosts,
        isLoadingPosts,
        postsError,
        hasMorePosts,
        loadMorePosts,
        isFollowing,
        toggleFollow,
        toggleLike: (id) => toggleReaction(id, 'like'),
        addComment,
        toggleSave: (id) => toggleReaction(id, 'save'),
        createPost,
        updatePost,
        deletePost,
        refreshPosts: fetchPostsFromSupabase,
      }}
    >
      {children}
    </PostsContext.Provider>
  );
}

export const usePosts = () => useContext(PostsContext);
