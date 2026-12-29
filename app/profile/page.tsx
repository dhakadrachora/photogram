'use client';
import dynamic from 'next/dynamic';
import { safeProfileWebsite } from '@/lib/safeProfileWebsite';

import { ProfileCompletionCard } from '@/components/profile/ProfileCompletion';
import { VerifiedBadge } from '@/components/common/VerifiedBadge';
import BattleVoterBadge from '@/components/battle/BattleVoterBadge';
import React, { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useProfileStats } from '@/hooks/useProfileStats';
const EditProfileModal = dynamic(() => import('@/components/modals/EditProfileModal').then(m => m.EditProfileModal), { loading: () => <p role="status" className="p-4">Opening editor…</p> });
const ProfileQrModal = dynamic(() => import('@/components/profile/ProfileModals').then(m => m.ProfileQrModal), { loading: () => <p role="status" className="p-4">Opening QR code…</p> });
const FollowingListModal = dynamic(() => import('@/components/profile/ProfileModals').then(m => m.FollowingListModal), { loading: () => <p role="status" className="p-4">Opening people list…</p> });
import { FeatureErrorBoundary } from '@/components/common/FeatureErrorBoundary';
import Link from 'next/link';
import {
  Settings,
  Link as LinkIcon,
  Check,
  Camera,
  Share2,
  ChevronDown,
  QrCode,
} from 'lucide-react';
import Image from 'next/image';
import { isUploadedDp } from '@/lib/profilePhoto';

export default function ProfilePage() {
  const { user } = useAuth();
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [peopleMode, setPeopleMode] = useState<'followers' | 'following' | null>(null);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const { liveFollowersCount, liveFollowingCount, followersKnown, followingKnown, refreshStats } = useProfileStats(user?.id);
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

  return (
    <div className="pg-page-frame pg-profile">
      {user && <section className="pg-owner-card" aria-label="My profile">
        <div className="pg-owner-banner">
          <span>My profile</span>
          <Link href="/settings" aria-label="Settings" className="pg-icon-action"><Settings size={19} /></Link>
        </div>
        <div className="pg-owner-body">
          <div className="pg-owner-identity">
            <button type="button" onClick={() => setIsEditModalOpen(true)} aria-label="Change profile photo" className="pg-owner-photo">
              <Image src={user.avatar_url || '/avatar-default.svg'} alt="" width={84} height={84} priority className="h-full w-full rounded-full object-cover"/>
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
            <div><strong>{isUploadedDp(user.avatar_url,user.id) ? "Ready" : "Add DP"}</strong><span>Battle DP</span></div>
            <button type="button" onClick={() => setPeopleMode('followers')}><strong>{followersKnown ? liveFollowersCount.toLocaleString() : '—'}</strong><span>Followers</span></button>
            <button type="button" onClick={() => setPeopleMode('following')}><strong>{followingKnown ? liveFollowingCount.toLocaleString() : '—'}</strong><span>Following</span></button>
          </div>
          <div className="pg-owner-actions">
            <button type="button" className="pg-primary-action col-span-full justify-center" onClick={() => setIsEditModalOpen(true)}><Camera size={16} /> Upload / change DP</button>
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
        </div>
      </section>}

      {user && <ProfileCompletionCard key={user.id} profile={user} followers={liveFollowersCount} onEdit={() => setIsEditModalOpen(true)} />}

      <section className="mt-4 rounded-2xl border border-neutral-200 p-4"><h2 className="font-bold">My Battle DP</h2><p className="mt-2 text-sm text-neutral-600">Use one real photo of yourself. No AI-generated faces, stock photos or someone else’s image.</p><Link href="/battle" className="pg-primary-action mt-3">Go to Battles</Link></section>
      {/* QR Profile Code Modal */}
      <FeatureErrorBoundary name="Profile QR">
        {isQrModalOpen && <ProfileQrModal
          isOpen={isQrModalOpen}
          onClose={() => setIsQrModalOpen(false)}
          user={user}
          copiedLink={copiedLink}
          onCopyLink={handleShareProfile}
        />}
      </FeatureErrorBoundary>

      {/* Edit Profile Modal */}
      {isEditModalOpen && <EditProfileModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
      />}

      {/* Following Modal */}
      <FeatureErrorBoundary name="Following List">
        {peopleMode && <FollowingListModal
          key={`${user?.id ?? ''}:${peopleMode ?? 'closed'}`}
          isOpen={peopleMode !== null}
          mode={peopleMode ?? 'following'}
          onClose={() => setPeopleMode(null)}
          userId={user?.id}
          onUnfollowed={refreshStats}
        />}
      </FeatureErrorBoundary>
    </div>
  );
}
