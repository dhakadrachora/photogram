'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { MorePhotos } from '@/components/MorePhotos';
import { usePosts } from '@/context/PostsContext';
import { EditProfileModal } from '@/components/modals/EditProfileModal';
import { CreateModal } from '@/components/modals/CreateModal';
import { ProfileQrModal, FollowingListModal } from '@/components/profile/ProfileModals';
import { FeatureErrorBoundary } from '@/components/common/FeatureErrorBoundary';
import Link from 'next/link';
import {
  Grid3X3,
  Bookmark,
  Settings,
  Heart,
  MessageCircle,
  Link as LinkIcon,
  Check,
  Camera,
  Upload,
  UserCheck,
  UserPlus,
  QrCode,
} from 'lucide-react';
import Image from 'next/image';
import { uploadToCloudinary, validateFreeTierMedia } from '@/lib/cloudinary';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';

export default function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const { isLoadingPosts, hasMorePosts, posts, savedPosts } = usePosts();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [activeTab, setActiveTab] = useState<'posts' | 'saved'>('posts');
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isFollowingModalOpen, setIsFollowingModalOpen] = useState(false);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isUploadingDp, setIsUploadingDp] = useState(false);
  const [liveFollowersCount, setLiveFollowersCount] = useState<number>(user?.followers_count ?? 0);
  const [liveFollowingCount, setLiveFollowingCount] = useState<number>(user?.following_count ?? 0);

  useEffect(() => {
    if (!user?.id || !isSupabaseConfigured() || user.id === 'usr_me') return;

    const fetchFollowCounts = async () => {
      try {
        const { count: followers } = await supabase
          .from('follows')
          .select('*', { count: 'exact', head: true })
          .eq('following_id', user.id);

        const { count: following } = await supabase
          .from('follows')
          .select('*', { count: 'exact', head: true })
          .eq('follower_id', user.id);

        if (typeof followers === 'number') setLiveFollowersCount(followers);
        if (typeof following === 'number') setLiveFollowingCount(following);
      } catch (err) {
        console.warn('Could not fetch live follow counts:', err);
      }
    };

    fetchFollowCounts();
  }, [user?.id]);

  // Filter ONLY posts that belong to the current logged-in user
  const userPosts = posts.filter(
    (p) =>
      p.user_id === user?.id ||
      (user?.username && p.user?.username?.toLowerCase() === user?.username?.toLowerCase())
  );

  const displayedPosts = activeTab === 'saved' ? savedPosts : userPosts;

  const handleShareProfile = async () => {
    if (typeof window !== 'undefined') {
      if (!user?.username) return;
      const url = new URL('/profile/' + encodeURIComponent(user.username), window.location.origin).href;
      try {
        await navigator.clipboard.writeText(url);
      } catch {
        window.prompt('Copy your profile link', url);
        return;
      }
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  // Direct DP file change
  const handleDpChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const check = validateFreeTierMedia(file, 'allow_profile_photos');
    if (!check.valid) {
      alert(check.error || 'Select a photo.');
      e.target.value = '';
      return;
    }

    setIsUploadingDp(true);
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result as string;
      updateProfile({ avatar_url: dataUrl });

      try {
        const res = await uploadToCloudinary(file, undefined, 'allow_profile_photos');
        if (res?.secure_url) {
          updateProfile({ avatar_url: res.secure_url });
        }
      } catch (err) {}
      setIsUploadingDp(false);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="w-full max-w-4xl mx-auto px-4 py-6 md:py-10 select-none">
      {/* Hidden file input for direct DP upload */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleDpChange}
        className="hidden"
      />

      {/* Profile Header */}
      <div className="flex flex-col md:flex-row items-center md:items-start gap-6 md:gap-16 pb-8 border-b border-neutral-800">
        {/* Avatar with click-to-upload */}
        <div className="relative group shrink-0">
          <div
            onClick={() => fileInputRef.current?.click()}
            className="w-24 h-24 md:w-36 md:h-36 rounded-full p-[3px] insta-gradient-border cursor-pointer relative"
            title="Click to upload profile photo (DP)"
          >
            <div className="w-full h-full rounded-full overflow-hidden bg-black p-0.5 relative">
              {user?.avatar_url ? (
                <Image
                  src={user.avatar_url}
                  alt={user.username || 'Profile'}
                  width={144}
                  height={144}
                  className="w-full h-full object-cover rounded-full"
                />
              ) : (
                <div className="w-full h-full rounded-full bg-neutral-900 flex items-center justify-center text-neutral-400">
                  <Camera className="w-10 h-10" />
                </div>
              )}

              {/* Hover Camera Icon Overlay */}
              <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center text-white transition-opacity rounded-full">
                <Camera className="w-6 h-6 md:w-8 md:h-8 mb-1" />
                <span className="text-[10px] font-semibold">Change Photo</span>
              </div>

              {isUploadingDp && (
                <div className="absolute inset-0 bg-black/70 flex items-center justify-center rounded-full">
                  <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin" />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* User Details */}
        <div className="flex-1 flex flex-col items-center md:items-start text-center md:text-left space-y-4">
          {/* Top Row: Username & Action Buttons */}
          <div className="flex flex-wrap items-center justify-center md:justify-start gap-3">
            <span className="text-lg md:text-xl font-normal text-white">
              {user?.username || 'user'}
            </span>
            {user?.is_verified && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-blue-600/20 via-sky-500/20 to-purple-600/20 border border-blue-500/40 text-[11px] font-bold text-sky-400">
                <span className="text-[#0095f6]">●</span>
                <span>Founding Member</span>
              </span>
            )}

            <button
              onClick={() => setIsEditModalOpen(true)}
              className="text-xs font-semibold px-4 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-white rounded-lg transition-colors cursor-pointer"
            >
              Edit profile
            </button>

            <button
              onClick={() => fileInputRef.current?.click()}
              className="text-xs font-semibold px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-white rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Change DP</span>
            </button>

            <button
              onClick={handleShareProfile}
              className="text-xs font-semibold px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-white rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-green-400" /> : null}
              <span>{copiedLink ? 'Copied' : 'Share profile'}</span>
            </button>

            <button
              onClick={() => {
                if (typeof window === 'undefined') return;
                if (!user?.username) return;
                const profileUrl = new URL("/profile/" + encodeURIComponent(user.username), window.location.origin).href;
                const text = `Follow my official profile @${user?.username || 'me'} on PHOTOGRAM! 📸✨\n\n👉 Join & follow me here: ${profileUrl}`;
                window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
              }}
              className="text-xs font-semibold px-3 py-1.5 bg-[#25D366]/20 hover:bg-[#25D366]/30 text-[#25D366] border border-[#25D366]/40 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
              title="Share profile on WhatsApp"
            >
              <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L0 24l6.335-1.662c1.746.953 3.71 1.456 5.711 1.457h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/>
              </svg>
              <span>WhatsApp</span>
            </button>

            <button
              onClick={() => setIsQrModalOpen(true)}
              className="p-1.5 bg-neutral-800 hover:bg-neutral-700 text-white rounded-lg transition-colors flex items-center justify-center cursor-pointer"
              title="QR Code"
            >
              <QrCode className="w-4 h-4" />
            </button>

            <Link
              href="/settings"
              className="p-1.5 bg-neutral-800 hover:bg-neutral-700 text-white rounded-lg transition-colors flex items-center justify-center cursor-pointer"
              title="Settings"
            >
              <Settings className="w-4 h-4" />
            </Link>
          </div>

          {/* Stats Row */}
          <div className="flex items-center gap-8 text-sm">
            <div>
              <span className="font-semibold text-white">{userPosts.length}</span>{' '}
              <span className="text-neutral-400 text-xs">posts</span>
            </div>
            <div>
              <span className="font-semibold text-white">
                {liveFollowersCount.toLocaleString()}
              </span>{' '}
              <span className="text-neutral-400 text-xs">followers</span>
            </div>
            <button
              type="button"
              onClick={() => setIsFollowingModalOpen(true)}
              className="hover:opacity-80 cursor-pointer"
            >
              <span className="font-semibold text-white">
                {liveFollowingCount.toLocaleString()}
              </span>{' '}
              <span className="text-neutral-400 text-xs">following</span>
            </button>
          </div>

          {/* Bio & Links */}
          <div className="text-xs space-y-1">
            <p className="font-semibold text-white">{user?.full_name || user?.username}</p>
            {user?.bio ? (
              <p className="text-neutral-200 whitespace-pre-line leading-relaxed max-w-md">
                {user.bio}
              </p>
            ) : (
              <p className="text-neutral-500 italic text-[11px]">No bio yet. Tap Edit profile to add one.</p>
            )}
            {user?.website && (
              <a
                href={user.website}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1 text-[#0095f6] hover:underline font-medium pt-0.5"
              >
                <LinkIcon className="w-3.5 h-3.5" />
                <span>{user.website.replace('https://', '')}</span>
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Tab Navigation: POSTS and SAVED */}
      <div className="flex justify-center border-b border-neutral-800">
        <button
          onClick={() => setActiveTab('posts')}
          className={`flex items-center gap-2 py-3 px-6 md:px-8 text-xs font-semibold tracking-wider transition-colors border-t -mt-[1px] cursor-pointer ${
            activeTab === 'posts'
              ? 'border-white text-white'
              : 'border-transparent text-neutral-500 hover:text-neutral-300'
          }`}
        >
          <Grid3X3 className="w-4 h-4" />
          <span>POSTS ({userPosts.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('saved')}
          className={`flex items-center gap-2 py-3 px-6 md:px-8 text-xs font-semibold tracking-wider transition-colors border-t -mt-[1px] cursor-pointer ${
            activeTab === 'saved'
              ? 'border-white text-white'
              : 'border-transparent text-neutral-500 hover:text-neutral-300'
          }`}
        >
          <Bookmark className="w-4 h-4" />
          <span>SAVED ({savedPosts.length})</span>
        </button>
      </div>

      {displayedPosts.length > 0 ? (
        <div className="grid grid-cols-3 gap-1 md:gap-7 mt-4">
          {displayedPosts.map((post) => (
            <div
              key={post.id}
              className="relative aspect-square group bg-neutral-900 cursor-pointer overflow-hidden rounded-sm"
            >
              <Image
                src={post.media[0]?.media_url || 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=600'}
                alt="Post"
                fill
                className="object-cover transition-transform duration-300 group-hover:scale-105"
              />

              {/* Hover Overlay with Likes & Comments */}
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center gap-6 text-white font-bold text-sm transition-opacity">
                <div className="flex items-center gap-1.5">
                  <Heart className="w-5 h-5 fill-white" />
                  <span>{post.likes_count}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <MessageCircle className="w-5 h-5 fill-white" />
                  <span>{post.comments_count}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : isLoadingPosts || hasMorePosts ? null : activeTab === 'saved' ? (
        <p className="py-16 text-center text-neutral-400">No saved photos yet. Tap the bookmark on a post to save it here.</p>
      ) : (
        <div className="py-20 flex flex-col items-center justify-center text-center px-4">
          <div className="w-16 h-16 rounded-full border-2 border-white flex items-center justify-center mb-4">
            <Camera className="w-8 h-8 text-white stroke-[1.5]" />
          </div>
          <h3 className="text-2xl font-bold text-white mb-2">Share Photos</h3>
          <p className="text-xs text-neutral-400 max-w-sm mb-5 leading-relaxed">
            When you share photos, they will appear on your profile for your friends and followers.
          </p>
          <button
            onClick={() => setIsCreateModalOpen(true)}
            className="text-xs font-semibold text-[#0095f6] hover:text-[#1877f2] transition-colors cursor-pointer py-1"
          >
            Share your first photo
          </button>
        </div>
      )}

      <MorePhotos />

      {/* QR Profile Code Modal */}
      <FeatureErrorBoundary name="Profile QR">
        <ProfileQrModal
          isOpen={isQrModalOpen}
          onClose={() => setIsQrModalOpen(false)}
          user={user}
          copiedLink={copiedLink}
          onCopyLink={handleShareProfile}
        />
      </FeatureErrorBoundary>

      {/* Edit Profile Modal */}
      <EditProfileModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
      />

      {/* Create Post Modal */}
      <CreateModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
      />

      {/* Following Modal */}
      <FeatureErrorBoundary name="Following List">
        <FollowingListModal
          isOpen={isFollowingModalOpen}
          onClose={() => setIsFollowingModalOpen(false)}
          userId={user?.id}
          onUnfollowed={() => setLiveFollowingCount((c) => Math.max(0, c - 1))}
        />
      </FeatureErrorBoundary>
    </div>
  );
}
