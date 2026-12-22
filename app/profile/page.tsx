'use client';
import { safeProfileWebsite } from '@/lib/safeProfileWebsite';

import { ProfileCompletionCard } from '@/components/profile/ProfileCompletion';
import { VerifiedBadge } from '@/components/common/VerifiedBadge';
import BattleVoterBadge from '@/components/battle/BattleVoterBadge';
import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { ProfilePostDialog } from '@/components/profile/ProfilePostDialog';
import { MorePhotos } from '@/components/MorePhotos';
import { useProfileStats } from '@/hooks/useProfileStats';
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
  Share2,
  ChevronDown,
  QrCode,
} from 'lucide-react';
import Image from 'next/image';
import { uploadToCloudinary, validateFreeTierMedia } from '@/lib/cloudinary';

export default function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const { isLoadingPosts, hasMorePosts, posts, savedPosts, postsError } = usePosts();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const selectedPost = posts.find((post) => post.id === selectedPostId);
  const [activeTab, setActiveTab] = useState<'posts' | 'saved'>('posts');
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [peopleMode, setPeopleMode] = useState<'followers' | 'following' | null>(null);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isUploadingDp, setIsUploadingDp] = useState(false);
  const [dpFeedback, setDpFeedback] = useState<{ error: boolean; message: string } | null>(null);
  const { liveFollowersCount, liveFollowingCount, followersKnown, followingKnown, photoCount, refreshStats } = useProfileStats(user?.id);

  // Filter ONLY posts that belong to the current logged-in user
  const userPosts = posts.filter(
    (p) =>
      Boolean(user?.id && p.user_id === user.id)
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
    if (!file || isUploadingDp) return;
    setDpFeedback(null);
    const check = validateFreeTierMedia(file, 'allow_profile_photos');
    if (!check.valid) {
      setDpFeedback({ error: true, message: check.error || 'Select a photo.' });
      e.target.value = '';
      return;
    }

    setIsUploadingDp(true);
    try {
      const photo = await uploadToCloudinary(file, undefined, 'allow_profile_photos');
      const result = await updateProfile({ avatar_url: photo.secure_url });
      if (!result.success) throw new Error(result.error || 'Profile update failed.');
      setDpFeedback({ error: false, message: 'Profile photo updated.' });
    } catch (err) {
      setDpFeedback({ error: true, message: err instanceof Error ? err.message : 'Upload failed. Please retry.' });
    } finally {
      setIsUploadingDp(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="pg-page-frame pg-profile">
      {/* Hidden file input for direct DP upload */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleDpChange}
        className="hidden"
      />

      {user && <section className="pg-owner-card" aria-label="My profile">
        <div className="pg-owner-banner">
          <span>My profile</span>
          <Link href="/settings" aria-label="Settings" className="pg-icon-action"><Settings size={19} /></Link>
        </div>
        <div className="pg-owner-body">
          <div className="pg-owner-identity">
            <button type="button" onClick={() => fileInputRef.current?.click()} aria-label="Change profile photo" disabled={isUploadingDp} className="pg-owner-photo">
              <Image src={user.avatar_url || '/avatar-default.svg'} alt="" width={84} height={84} className="h-full w-full rounded-full object-cover"/>
              <span className="pg-photo-edit"><Camera size={13} /></span>
            </button>
            <div className="min-w-0">
              <h1 className="flex items-center gap-2 text-[24px] font-bold leading-tight tracking-tight"><span className="min-w-0 [overflow-wrap:anywhere]">{user.full_name || 'Your profile'}</span>{user.is_verified === true && <VerifiedBadge />}</h1>
              {/^user_[a-f0-9]{20}$/.test(user.username || '') ? <button type="button" onClick={() => setIsEditModalOpen(true)} className="pg-handle-action">Choose a username</button> : <p className="pg-handle">@{user.username}</p>}
              <BattleVoterBadge profileId={user.id} viewerId={user.id} />
            </div>
          </div>
          {user.bio && <p className="mt-3 whitespace-pre-line text-sm [overflow-wrap:anywhere]">{user.bio}</p>}
          {user.website && safeProfileWebsite(user.website) && <a href={safeProfileWebsite(user.website) || undefined} target="_blank" rel="noopener noreferrer" className="pg-handle-action mt-1 flex w-fit max-w-full items-center gap-2 [overflow-wrap:anywhere]"><LinkIcon className="shrink-0" size={14} /><span className="min-w-0">{user.website.replace(/^https?:\/\//,'')}</span></a>}
          <div className="pg-owner-stats">
            <div><strong>{(photoCount ?? userPosts.length).toLocaleString()}</strong><span>Posts</span></div>
            <button type="button" onClick={() => setPeopleMode('followers')}><strong>{followersKnown ? liveFollowersCount.toLocaleString() : '—'}</strong><span>Followers</span></button>
            <button type="button" onClick={() => setPeopleMode('following')}><strong>{followingKnown ? liveFollowingCount.toLocaleString() : '—'}</strong><span>Following</span></button>
          </div>
          <div className="pg-owner-actions">
            <button type="button" className="pg-primary-action col-span-full justify-center" onClick={() => setIsCreateModalOpen(true)}><Camera size={16} /> New photo post</button>
            <button type="button" className="pg-primary-action" onClick={() => setIsEditModalOpen(true)}>Edit profile</button>
            <button type="button" className="pg-secondary-action" onClick={handleShareProfile}>{copiedLink ? <Check size={16} /> : <Share2 size={16} />} {copiedLink ? 'Link copied' : 'Share'}</button>
            <details className="pg-owner-more">
              <summary aria-label="More profile actions" className="pg-secondary-action"><ChevronDown size={18} /></summary>
              <div className="pg-owner-menu">
                <Link href="/invite">Invite friends</Link>
                <button type="button" onClick={() => setIsQrModalOpen(true)}><QrCode size={16} /> Show profile QR</button>
                <a href={`https://api.whatsapp.com/send?text=${encodeURIComponent(`See my Photogram profile: https://photogramweb.online/profile/${encodeURIComponent(user.username)}`)}`} target="_blank" rel="noopener noreferrer">
              <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L0 24l6.335-1.662c1.746.953 3.71 1.456 5.711 1.457h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/>
              </svg>
                  Share on WhatsApp
                </a>
              </div>
            </details>
          </div>
          <p role={dpFeedback?.error ? 'alert' : 'status'} className={isUploadingDp || dpFeedback ? `mt-2 text-sm ${dpFeedback?.error ? 'text-red-700' : 'text-emerald-800'}` : 'sr-only'}>
            {isUploadingDp ? 'Uploading profile photo…' : dpFeedback?.message || (copiedLink ? 'Profile link copied' : '')}
          </p>
        </div>
      </section>}

      {user && <ProfileCompletionCard key={user.id} profile={user} followers={liveFollowersCount} onEdit={() => setIsEditModalOpen(true)} />}

      {/* Tab Navigation: POSTS and SAVED */}
      <div className="pg-gallery-tabs" aria-label="Gallery views">
        <button
          onClick={() => setActiveTab('posts')} aria-pressed={activeTab === 'posts'}
          className={`flex items-center gap-2 py-3 px-6 md:px-8 text-xs font-semibold tracking-wider transition-colors border-t -mt-[1px] cursor-pointer ${
            activeTab === 'posts'
              ? 'border-neutral-900 text-neutral-900'
              : 'border-transparent text-neutral-500 hover:text-neutral-300'
          }`}
        >
          <Grid3X3 className="w-4 h-4" />
          <span>Photos ({photoCount ?? userPosts.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('saved')} aria-pressed={activeTab === 'saved'}
          className={`flex items-center gap-2 py-3 px-6 md:px-8 text-xs font-semibold tracking-wider transition-colors border-t -mt-[1px] cursor-pointer ${
            activeTab === 'saved'
              ? 'border-neutral-900 text-neutral-900'
              : 'border-transparent text-neutral-500 hover:text-neutral-300'
          }`}
        >
          <Bookmark className="w-4 h-4" />
          <span>Saved ({savedPosts.length})</span>
        </button>
      </div>

      {displayedPosts.length > 0 ? (
        <div className="pg-photo-grid grid grid-cols-3 mt-2">
          {displayedPosts.map((post) => (
            <button
              type="button"
              key={post.id}
              onClick={() => setSelectedPostId(post.id)}
              aria-label={post.caption ? `Open post: ${post.caption.slice(0, 80)}` : 'Open photo post'}
              className="relative aspect-square group bg-neutral-900 cursor-pointer overflow-hidden rounded-sm touch-manipulation focus-visible:outline-2 focus-visible:outline-[#0095f6]"
            >
              <Image
                src={post.media?.[0]?.media_url || '/avatar-default.svg'}
                alt="Post"
                fill
                sizes="(max-width: 768px) 33vw, 290px"
                className="object-cover transition-transform duration-300 group-hover:scale-105"
              />

              {/* Hover Overlay with Likes & Comments */}
              <div className="pg-media-overlay absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center gap-2 text-white font-bold text-xs transition-opacity">
                <div className="flex items-center gap-1.5">
                  <Heart className="w-5 h-5 fill-white" />
                  <span>{post.likes_count}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <MessageCircle className="w-5 h-5 fill-white" />
                  <span>{post.comments_count}</span>
                </div>
              </div>
            </button>
          ))}
        </div>
      ) : isLoadingPosts || hasMorePosts || postsError ? null : activeTab === 'saved' ? (
        <p className="py-16 text-center text-neutral-400">No saved photos yet. Tap the bookmark on a post to save it here.</p>
      ) : (
        <div className="pg-empty-gallery py-12 flex flex-col items-center justify-center text-center px-4">
          <div className="w-16 h-16 rounded-full border-2 border-neutral-900 flex items-center justify-center mb-4">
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

      {selectedPost && <ProfilePostDialog post={selectedPost} onClose={() => setSelectedPostId(null)} />}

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
      {isEditModalOpen && <EditProfileModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
      />}

      {/* Create Post Modal */}
      {isCreateModalOpen && <CreateModal
        isOpen={isCreateModalOpen}
        onClose={() => { setIsCreateModalOpen(false); refreshStats(); }}
      />}

      {/* Following Modal */}
      <FeatureErrorBoundary name="Following List">
        <FollowingListModal
          key={`${user?.id ?? ''}:${peopleMode ?? 'closed'}`}
          isOpen={peopleMode !== null}
          mode={peopleMode ?? 'following'}
          onClose={() => setPeopleMode(null)}
          userId={user?.id}
          onUnfollowed={refreshStats}
        />
      </FeatureErrorBoundary>
    </div>
  );
}
