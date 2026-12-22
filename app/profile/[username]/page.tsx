'use client';
import { safeProfileWebsite } from '@/lib/safeProfileWebsite';

import SafetyActions from '@/components/safety/SafetyActions';
import BattleVoterBadge from '@/components/battle/BattleVoterBadge';
import { ProfileCompletionBadge } from '@/components/profile/ProfileCompletion';
import { VerifiedBadge } from '@/components/common/VerifiedBadge';
import React, { useState, useRef, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { friendBattlesEnabled } from '@/lib/friendBattles';
import { useAuth } from '@/context/AuthContext';
import { ProfilePostDialog } from '@/components/profile/ProfilePostDialog';
import { MorePhotos } from '@/components/MorePhotos';
import { useProfileStats } from '@/hooks/useProfileStats';
import { usePosts } from '@/context/PostsContext';
import { FollowingListModal } from '@/components/profile/ProfileModals';
import { EditProfileModal } from '@/components/modals/EditProfileModal';
import { CreateModal } from '@/components/modals/CreateModal';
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
  X,
  QrCode,
  Send,
  Share2,
} from 'lucide-react';
import Image from 'next/image';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { exactUsernameFilter } from '@/lib/username';
import { Profile } from '@/lib/types';
import { FormattedText } from '@/components/common/FormattedText';

export default function UserProfilePage() {
  const params = useParams();
  const router = useRouter();
  const rawUsername = params?.username as string;
  // Next already decodes route parameters. Do not decode twice.
  const targetUsername = (rawUsername || '').toLowerCase();

  const { user: currentUser } = useAuth();
  const { isLoadingPosts, hasMorePosts, posts, savedPosts, postsError, isFollowing: followsProfile, toggleFollow } = usePosts();

  const [profileData, setProfileData] = useState<Profile | null>(null);
  const isOwner = Boolean(currentUser?.id && profileData?.id && currentUser.id === profileData.id);
  const [isLoadingProfile, setIsLoadingProfile] = useState(true);
  const [profileError, setProfileError] = useState(false);
  const [profileAttempt, setProfileAttempt] = useState(0);
  const isFollowing = profileData ? followsProfile(profileData) : false;
  const [followError, setFollowError] = useState(false);
  const [peopleMode, setPeopleMode] = useState<'followers' | 'following' | null>(null);
  const latestPosts = useRef(posts);
  useEffect(() => { latestPosts.current = posts; }, [posts]);
  const [activeTab, setActiveTab] = useState<'posts' | 'saved'>('posts');

  const { liveFollowersCount, liveFollowingCount, followersKnown, followingKnown, photoCount, refreshStats } = useProfileStats(profileData?.id);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const selectedPost = posts.find((post) => post.id === selectedPostId);

  // Fetch target profile from Supabase or localStorage
  useEffect(() => {
    let isMounted = true;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 12000);
    setProfileError(false);
    setPeopleMode(null);
    setSelectedPostId(null);
    setActiveTab('posts');
    setProfileData(null);
    setIsLoadingProfile(true);

    const resolveProfile = async () => {
      // 1. If viewing own profile
      if (currentUser && currentUser.username.toLowerCase() === targetUsername) {
        if (isMounted) {
          setProfileData(currentUser);
          setIsLoadingProfile(false);
        }
        return;
      }

      // 2. Query Supabase profiles table
      if (isSupabaseConfigured()) {
        try {
          const { data, error } = await supabase
            .from('profiles')
            .select('id,username,full_name,avatar_url,bio,website,is_verified')
            .filter('username', ...exactUsernameFilter(targetUsername))
            .abortSignal(controller.signal)
            .maybeSingle();

          if (error) throw error;
          if (data && isMounted) {
            setProfileData({
              id: data.id,
              username: data.username,
              full_name: data.full_name || data.username,
              avatar_url:
                data.avatar_url ||
                '/avatar-default.svg',
              bio: data.bio || '',
              website: data.website || '',
              is_verified: !!data.is_verified,
              posts_count: 0,
              followers_count: 0,
              following_count: 0,
            });
            setIsLoadingProfile(false);
            return;
          }
          if (isMounted) setIsLoadingProfile(false);
          return;
        } catch (e) {
          if (isMounted) {
            setProfileError(true);
            setIsLoadingProfile(false);
          }
          return;
        }
      }

      // 3. Check if any post matches this username
      const matchingPost = latestPosts.current.find(
        (p) => p.user?.username?.toLowerCase() === targetUsername
      );
      if (matchingPost && isMounted) {
        setProfileData(matchingPost.user);
        setIsLoadingProfile(false);
        return;
      }

      if (isMounted) {
        setProfileData(null);
        setIsLoadingProfile(false);
      }
    };

    void resolveProfile().finally(() => window.clearTimeout(timeout));
    return () => {
      isMounted = false;
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [targetUsername, currentUser, profileAttempt]);

  const handleToggleFollow = async () => {
    if (!currentUser || !profileData) return;

    const changed = await toggleFollow(profileData);
    setFollowError(!changed);
    if (changed) refreshStats();
  };

  const handleShareProfile = async () => {
    if (typeof window === 'undefined' || !profileData) return;
    const url = new URL('/profile/' + encodeURIComponent(profileData.username), window.location.origin).href;
    try { await navigator.clipboard.writeText(url); setCopiedLink(true); setTimeout(() => setCopiedLink(false), 2000); }
    catch { window.prompt('Copy profile link', url); }
  };

  const handleWhatsAppShare = () => {
    if (typeof window === 'undefined' || !profileData) return;
    const url = window.location.href;
    const text = `Check out @${profileData.username}'s profile on PHOTOGRAM! 📸✨\n\n👉 View profile: ${url}`;
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
  };

  // Filter posts belonging to this profile
  const targetPosts = posts.filter(
    (p) =>
      Boolean(profileData?.id && p.user_id === profileData.id)
  );

  const displayedPosts = activeTab === 'saved' && isOwner ? savedPosts : targetPosts;

  if (isLoadingProfile) {
    return (
      <div className="w-full max-w-4xl mx-auto px-4 py-16 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-neutral-900 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (profileError) {
    return <div className="mx-auto max-w-sm px-4 py-12 text-center" role="status"><h2 className="text-lg font-semibold text-neutral-900">Could not load this profile</h2><p className="my-3 text-sm text-neutral-600">Check your connection and try again.</p><button type="button" className="pg-primary-action" onClick={() => {setIsLoadingProfile(true);setProfileAttempt(n => n+1);}}>Retry</button></div>;
  }

  if (!profileData) {
    return (
      <div className="w-full max-w-md mx-auto px-4 py-20 text-center select-none">
        <h2 className="text-xl font-bold text-white mb-2">Sorry, this page isn&apos;t available.</h2>
        <p className="text-xs text-neutral-400 mb-6">
          The link you followed may be broken, or the user @{targetUsername} may have been removed.
        </p>
        <Link
          href="/explore"
          className="px-5 py-2.5 bg-[#0095f6] hover:bg-sky-500 text-xs font-semibold text-white rounded-xl transition-colors"
        >
          Explore Photogram
        </Link>
      </div>
    );
  }

  return (
    <div className="pg-page-frame pg-profile">
      {!isOwner && <SafetyActions target={profileData.id} username={profileData.username} onBlocked={()=>window.location.reload()} />}
      {/* Profile Header */}
      <div className="pg-profile-head">
        {/* Avatar */}
        <div className="relative group shrink-0">
          <div className="pg-profile-avatar w-24 h-24 md:w-36 md:h-36 rounded-full p-[3px] bg-[#dbe9e2] relative">
            <div className="w-full h-full rounded-full overflow-hidden bg-black p-0.5 relative">
              <Image
                src={profileData.avatar_url}
                alt={profileData.username}
                width={144}
                height={144}
                priority
                className="w-full h-full object-cover rounded-full"
              />
            </div>
          </div>
        </div>

        {/* User Details */}
        <div className="pg-profile-details">
          {/* Top Row: Username & Action Buttons */}
          <div className="pg-profile-controls">
            <span className="inline-flex min-w-0 items-center gap-1.5 text-lg md:text-xl font-normal text-white">
              <span className="break-all">{profileData.username}</span>
              {profileData.is_verified === true && <VerifiedBadge />}
              <ProfileCompletionBadge key={profileData.id} profile={profileData} followers={liveFollowersCount} />
            </span>

            {isOwner ? (
              <>
                <button
                  onClick={() => setIsEditModalOpen(true)}
                  className="text-xs font-semibold px-4 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-white rounded-lg transition-colors cursor-pointer"
                >
                  Edit profile
                </button>
                <button
                  onClick={handleShareProfile}
                  className="text-xs font-semibold px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-white rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5 text-green-400" /> : null}
                  <span>{copiedLink ? 'Copied' : 'Share profile'}</span>
                </button>
                <Link
                  href="/settings"
                  className="p-1.5 bg-neutral-800 hover:bg-neutral-700 text-white rounded-lg transition-colors flex items-center justify-center cursor-pointer"
                  title="Settings"
                >
                  <Settings className="w-4 h-4" />
                </Link>
              </>
            ) : (
              <>
                {/* Follow Button */}
                <button
                  onClick={handleToggleFollow}
                  className={`text-xs font-semibold px-5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                    isFollowing
                      ? 'bg-neutral-800 hover:bg-neutral-700 text-white'
                      : 'bg-[#0095f6] hover:bg-sky-500 text-white'
                  }`}
                >
                  {isFollowing ? 'Following' : 'Follow'}
                </button>
                {followError && <span role="status" className="text-xs text-amber-200">Could not update follow status.</span>}

                {friendBattlesEnabled && currentUser && isFollowing && <Link
                  href={`/battle?friend=${encodeURIComponent(profileData.id)}`}
                  className="flex min-h-9 items-center rounded-lg border border-emerald-400/40 bg-emerald-950 px-3 text-xs font-semibold text-emerald-50 hover:bg-emerald-900"
                >1v1 Battle</Link>}

                {/* Direct Message Button (Seamless Flow) */}
                <Link
                  href={`/direct?user=${profileData.id}&username=${profileData.username}`}
                  className="text-xs font-semibold px-4 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-white rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5 text-white" />
                  <span>Message</span>
                </Link>

                {/* WhatsApp Share Button */}
                <button
                  onClick={handleWhatsAppShare}
                  className="text-xs font-semibold px-3 py-1.5 bg-[#25D366]/20 hover:bg-[#25D366]/30 text-[#25D366] border border-[#25D366]/40 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
                  title="Share profile on WhatsApp"
                >
                  <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L0 24l6.335-1.662c1.746.953 3.71 1.456 5.711 1.457h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/>
                  </svg>
                  <span>WhatsApp</span>
                </button>
              </>
            )}
          </div>

          {/* Stats Row */}
          <div className="pg-profile-stats">
            <span>
              <strong className="font-semibold text-white">{photoCount ?? targetPosts.length}</strong>{' '}
              <span className="text-neutral-400">posts</span>
            </span>
            <button type="button" onClick={() => setPeopleMode('followers')} className="hover:opacity-80 cursor-pointer">
              <strong className="font-semibold text-white">{followersKnown ? liveFollowersCount.toLocaleString() : '—'}</strong>{' '}
              <span className="text-neutral-400">followers</span>
            </button>
            <button type="button" onClick={() => setPeopleMode('following')} className="hover:opacity-80 cursor-pointer">
              <strong className="font-semibold text-white">{followingKnown ? liveFollowingCount.toLocaleString() : '—'}</strong>{' '}
              <span className="text-neutral-400">following</span>
            </button>
          </div>

        </div>
          {/* Bio & Links */}
          <div className="pg-profile-bio space-y-1">
            <h1 className="font-semibold text-white text-sm">{profileData.full_name}</h1>
            <BattleVoterBadge profileId={profileData.id} viewerId={currentUser?.id} />
            {profileData.bio && (
              <p className="whitespace-pre-line text-neutral-300 leading-relaxed">
                <FormattedText text={profileData.bio} />
              </p>
            )}
            {profileData.website && safeProfileWebsite(profileData.website) && (
              <a
                href={safeProfileWebsite(profileData.website) || undefined}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#0095f6] hover:underline font-semibold flex items-center gap-1"
              >
                <LinkIcon className="w-3 h-3" />
                <span>{profileData.website.replace(/^https?:\/\//, '')}</span>
              </a>
            )}
          </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center justify-center gap-12 border-b border-neutral-800 text-xs font-semibold tracking-wider text-neutral-400 uppercase">
        <button
          onClick={() => setActiveTab('posts')}
          className={`flex items-center gap-1.5 py-3.5 border-t -mt-[1px] transition-colors cursor-pointer ${
            activeTab === 'posts'
              ? 'border-neutral-900 text-neutral-900'
              : 'border-transparent text-neutral-500 hover:text-neutral-300'
          }`}
        >
          <Grid3X3 className="w-3.5 h-3.5" />
          <span>Posts</span>
        </button>

        {isOwner && (
          <button
            onClick={() => setActiveTab('saved')}
            className={`flex items-center gap-1.5 py-3.5 border-t -mt-[1px] transition-colors cursor-pointer ${
              activeTab === 'saved'
                ? 'border-neutral-900 text-neutral-900'
                : 'border-transparent text-neutral-500 hover:text-neutral-300'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>Saved</span>
          </button>
        )}
      </div>

      {/* Posts Grid */}
      <div className="pt-4">
        {displayedPosts.length === 0 && (hasMorePosts || isLoadingPosts || postsError) ? null : displayedPosts.length === 0 && activeTab === 'saved' ? (
          <p className="py-16 text-center text-neutral-400">No saved photos yet.</p>
        ) : displayedPosts.length === 0 ? (
          <div className="py-20 text-center text-neutral-400 space-y-2">
            <Camera className="w-12 h-12 mx-auto text-neutral-600 mb-2" />
            <p className="text-sm font-semibold text-white">No Posts Yet</p>
            <p className="text-xs text-neutral-500">
              {isOwner
                ? 'Share your first photo to appear here.'
                : `@${profileData.username} hasn't posted anything yet.`}
            </p>
          </div>
        ) : (
          <div className="pg-photo-grid grid grid-cols-3 mt-2">
            {displayedPosts.map((post) => {
              const firstMedia = post.media?.[0];

              return (
                <button
                  type="button"
                  key={post.id}
                  onClick={() => setSelectedPostId(post.id)}
                  aria-label={post.caption ? `Open post: ${post.caption.slice(0, 80)}` : 'Open photo post'}
                  className="relative aspect-square group cursor-pointer overflow-hidden bg-neutral-900 rounded-sm md:rounded-lg touch-manipulation focus-visible:outline-2 focus-visible:outline-[#0095f6]"
                >
                    <Image
                      src={firstMedia?.media_url || '/avatar-default.svg'}
                      alt={post.caption || 'Post'}
                      fill
                      sizes="(max-width: 768px) 33vw, 290px"
                      className="object-cover transition-transform duration-300 group-hover:scale-105"
                    />

                  {/* Hover Overlay */}
                  <div className="pg-media-overlay absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 text-white font-semibold text-xs md:text-sm z-10">
                    <div className="flex items-center gap-1.5">
                      <Heart className="w-4 h-4 fill-white text-white" />
                      <span>{post.likes_count}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <MessageCircle className="w-4 h-4 fill-white text-white" />
                      <span>{post.comments_count}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <MorePhotos />

      {selectedPost && <ProfilePostDialog post={selectedPost} onClose={() => setSelectedPostId(null)} />}

      {peopleMode && <FollowingListModal key={`${profileData.id}:${peopleMode}`} isOpen mode={peopleMode} userId={profileData.id} onClose={() => setPeopleMode(null)} onUnfollowed={refreshStats} />}

      {/* Edit Profile Modal for Owner */}
      {isOwner && isEditModalOpen && (
        <EditProfileModal
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
        />
      )}
    </div>
  );
}
