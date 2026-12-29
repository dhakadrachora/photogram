'use client';

import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { Post, Profile } from '@/lib/types';
import { usePathname } from 'next/navigation';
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
  const path = usePathname() || '';
  const needsFollowing = path === '/profile' || path.startsWith('/profile/');
  const [following, setFollowing] = useState<Record<string, boolean>>({});
  const followsInProgress = useRef(new Set<string>());

  useEffect(() => { setFollowing({}); }, [viewerId]);
  useEffect(() => {
    if (!viewerId || isLoading || !needsFollowing) return;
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
  }, [viewerId, isLoading, needsFollowing]);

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

  const disabled = async () => false;
  const value: PostsContextType = {
    posts: [], savedPosts: [], isLoadingPosts: false, postsError: false, hasMorePosts: false,
    loadMorePosts: () => {}, refreshPosts: () => {}, isFollowing, toggleFollow,
    toggleLike: disabled, addComment: disabled, toggleSave: disabled, deletePost: disabled,
    createPost: async () => { throw new Error('Photo posts are no longer available. Upload your DP instead.'); },
    updatePost: async () => ({success:false,error:'Photo posts are no longer available.'}),
  };
  return <PostsContext.Provider value={value}>{children}</PostsContext.Provider>;
}
export const usePosts = () => useContext(PostsContext);
