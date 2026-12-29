'use client';

import React, { useState, useRef } from 'react';
import Image from 'next/image';
import { X, Upload, Camera, Check } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { uploadToCloudinary, validateFreeTierMedia } from '@/lib/cloudinary';

interface EditProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function EditProfileModal({ isOpen, onClose }: EditProfileModalProps) {
  const { user, updateProfile, checkUsernameAvailability } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const saveLock = useRef(false);

  const [username, setUsername] = useState(user?.username || '');
  const [name, setName] = useState(user?.full_name || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [website, setWebsite] = useState(user?.website || '');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatar_url || '');
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [usernameError, setUsernameError] = useState<string | null>(null);

  const [confirmedReal, setConfirmedReal] = useState(false);
  const [pendingPhoto, setPendingPhoto] = useState<File | null>(null);
  React.useEffect(() => () => {
    if (avatarUrl.startsWith('blob:')) URL.revokeObjectURL(avatarUrl);
  }, [avatarUrl]);

  if (!isOpen) return null;

  // Real DP Upload from User's Device / Gallery
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const check = validateFreeTierMedia(file, 'allow_profile_photos');
    if (!check.valid) {
      setUsernameError(check.error || 'Select a photo.');
      e.target.value = '';
      return;
    }

    setUsernameError(null);
    setPendingPhoto(file);
    setConfirmedReal(false);
    setAvatarUrl(URL.createObjectURL(file));
    e.target.value = '';
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saveLock.current || saveSuccess) return;
    saveLock.current = true;
    setUsernameError(null);
    setIsSaving(true);
    try {
      const cleanUser = username.toLowerCase().trim();
      if (!cleanUser || cleanUser.length < 3) {
        setUsernameError('Username must be at least 3 characters.');
        return;
      }

      // Check if another user already owns this username
      if (cleanUser !== user?.username?.toLowerCase()) {
        const check = await checkUsernameAvailability(cleanUser, user?.id);
        if (!check.available) {
          setUsernameError(check.reason || 'This username is already taken. Please choose another.');
          return;
        }
      }

      let savedAvatar = avatarUrl;
      if (pendingPhoto) {
        if (!confirmedReal) {setUsernameError("Confirm this is a real photo of yourself.");return;}
        setIsUploading(true);
        try {
          savedAvatar = (await uploadToCloudinary(pendingPhoto, undefined, 'allow_profile_photos')).secure_url;
          setAvatarUrl(savedAvatar);
          setPendingPhoto(null);
        } catch (err) {
          setUsernameError(err instanceof Error ? err.message : 'Photo upload failed.');
          return;
        } finally {
          setIsUploading(false);
        }
      }
      const res = await updateProfile({
        username: cleanUser,
        full_name: name.trim(),
        bio,
        website,
        avatar_url: savedAvatar,
      });

      if (!res.success) {
        setUsernameError(res.error || 'Failed to update profile.');
        return;
      }

      setSaveSuccess(true);
      setTimeout(() => {
        setSaveSuccess(false);
        onClose();
      }, 600);
    } catch (error) {
      setUsernameError(error instanceof Error ? error.message : 'Could not save your profile. Try again.');
    } finally {
      saveLock.current = false;
      setIsSaving(false);
      setIsUploading(false);
    }
  };

  return (
    <div
      className="pg-mobile-overlay fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in select-none"
      onClick={isSaving ? undefined : onClose}
    >
      <div
        className="pg-mobile-sheet pg-edit-panel w-full max-w-md rounded-2xl p-4 sm:p-6 shadow-2xl relative max-h-[90dvh] overflow-y-auto"
        role="dialog" aria-modal="true" aria-labelledby="pg-edit-profile-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-4 border-b border-white/10">
          <h2 id="pg-edit-profile-title" className="font-bold text-lg">Edit profile</h2>
          <button
            onClick={isSaving ? undefined : onClose}
            type="button" aria-label="Close edit profile" disabled={isSaving}
            className="pg-secondary-action"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {saveSuccess && (
          <div className="mt-3 p-3 rounded-xl bg-green-500/20 border border-green-500/30 text-green-400 text-xs font-semibold flex items-center gap-2">
            <Check className="w-4 h-4" />
            <span>Profile updated successfully! ✨</span>
          </div>
        )}

        <form onSubmit={handleSave} className="mt-4 space-y-4">
          {/* Avatar & Photo Upload Section */}
          <div className="flex items-center gap-4 bg-neutral-900/60 p-3.5 rounded-xl border border-neutral-800">
            <div className="relative w-16 h-16 rounded-full overflow-hidden bg-neutral-800 border-2 border-neutral-700 shrink-0">
              {avatarUrl ? (
                <Image src={avatarUrl} alt="Avatar" fill className="object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-neutral-400">
                  <Camera className="w-6 h-6" />
                </div>
              )}
              {isUploading && (
                <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                </div>
              )}
            </div>

            <div className="flex-1 space-y-1">
              <p className="text-xs font-semibold text-white">Profile photo</p>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isSaving || isUploading}
                className="pg-secondary-action disabled:opacity-50"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{isUploading ? 'Uploading...' : pendingPhoto ? 'Change preview' : 'Choose photo'}</span>
              </button>
            </div>
          </div>

          <p className="text-xs text-neutral-400">Only one DP · JPG, PNG or WebP · up to 2 MB. Use a real photo of yourself, never someone else’s photo, an AI face or a stock image.</p>
          {pendingPhoto&&<label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={confirmedReal} onChange={e=>setConfirmedReal(e.target.checked)} required/><span>I confirm this is a real photo of myself.</span></label>}
          {/* Name Field */}
          <div>
            <label htmlFor="pg-name" className="block text-xs font-semibold text-neutral-400 mb-1">
              Name
            </label>
            <input
              type="text"
              id="pg-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your full name"
              className="w-full px-3 py-2 bg-neutral-900 border border-neutral-700 rounded-lg text-xs text-white outline-none focus:border-[#0095f6]"
            />
          </div>

          {/* Username Field */}
          <div>
            <label htmlFor="pg-username" className="block text-xs font-semibold text-neutral-400 mb-1">
              Username
            </label>
            <input
              type="text"
              id="pg-username"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value.toLowerCase().replace(/\s+/g, ''));
                if (usernameError) setUsernameError(null);
              }}
              placeholder="username"
              className={`w-full px-3 py-2 bg-neutral-900 border rounded-lg text-xs text-white outline-none ${
                usernameError ? 'border-red-500 focus:border-red-400' : 'border-neutral-700 focus:border-[#0095f6]'
              }`}
            />
            {usernameError && (
              <p className="text-[11px] text-red-400 font-medium mt-1">
                {usernameError}
              </p>
            )}
          </div>

          {/* Bio Field */}
          <div>
            <label htmlFor="pg-bio" className="block text-xs font-semibold text-neutral-400 mb-1">
              Bio
            </label>
            <textarea
              rows={3}
              id="pg-bio"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Write a bio..."
              className="w-full px-3 py-2 bg-neutral-900 border border-neutral-700 rounded-lg text-xs text-white outline-none focus:border-[#0095f6] resize-none"
            />
          </div>

          {/* Website Field */}
          <div>
            <label htmlFor="pg-website" className="block text-xs font-semibold text-neutral-400 mb-1">
              Website
            </label>
            <input
              type="text"
              id="pg-website"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://yourwebsite.com"
              className="w-full px-3 py-2 bg-neutral-900 border border-neutral-700 rounded-lg text-xs text-white outline-none focus:border-[#0095f6]"
            />
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={isSaving ? undefined : onClose}
              className="pg-secondary-action"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving || isUploading || saveSuccess}
              className="pg-primary-action"
            >
              {isSaving ? 'Saving...' : 'Save changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default EditProfileModal;
