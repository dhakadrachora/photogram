'use client';

import BackgroundPushControls from '@/components/layout/BackgroundPushControls';
import { VerifiedBadge } from '@/components/common/VerifiedBadge';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  User,
  Lock,
  Shield,
  Sun,
  Moon,
  HelpCircle,
  LogOut,
  Check,
  ChevronRight,
  Eye,
  EyeOff,
  AlertCircle,
  KeyRound,
  Trash2,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';

type SettingsTab = 'profile' | 'privacy' | 'appearance' | 'security' | 'help';

export default function SettingsPage() {
  const { user, updateProfile, updatePassword, logout } = useAuth();

  const [activeTab, setActiveTab] = useState<SettingsTab>('profile');
  const [rewardOwner,setRewardOwner]=useState<string|null>(null);
  useEffect(()=>{
    setRewardOwner(null);
    if(!user?.id)return;
    const uid=user.id, controller=new AbortController();
    void(async()=>{
      try {
        const {data,error}=await supabase.rpc('photogram_push_can_broadcast').abortSignal(controller.signal);
        if(!controller.signal.aborted&&!error&&data===true)setRewardOwner(uid);
      }catch{/* No owner link until the server confirms authorization. */}
    })();
    return()=>controller.abort();
  },[user?.id]);

  // Profile Form Fields
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [username, setUsername] = useState(user?.username || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [website, setWebsite] = useState(user?.website || '');
  const [profileSuccess, setProfileSuccess] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // Password Update Fields
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [passError, setPassError] = useState<string | null>(null);
  const [passSuccess, setPassSuccess] = useState(false);
  const [alertMessage, setAlertMessage] = useState('');
  async function enableAlerts() {
    if (!('Notification' in window) || !('serviceWorker' in navigator)) { setAlertMessage('Device notifications are not supported here.'); return; }
    try {
      const permission = await Notification.requestPermission();
      if (permission === 'granted') { localStorage.removeItem('pg-announcement-permission-dismissed-v1'); setAlertMessage('Announcement alerts enabled while the app is open.'); }
      else setAlertMessage('Allow notifications in your browser or device settings.');
    } catch { setAlertMessage('Could not change notification permission.'); }
  }

  useEffect(() => {
    if (user) {
      setFullName(user.full_name || '');
      setUsername(user.username || '');
      setBio(user.bio || '');
      setWebsite(user.website || '');

    }
  }, [user]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingProfile) return;
    setProfileSuccess(false);
    setProfileError('');
    setIsSavingProfile(true);
    const result = await updateProfile({
      full_name: fullName.trim(),
      username: username.toLowerCase().trim(),
      bio,
      website,
    });
    setIsSavingProfile(false);
    if (!result.success) {
      setProfileError(result.error || 'Could not save profile changes.');
      return;
    }
    setProfileSuccess(true);
    setTimeout(() => setProfileSuccess(false), 2500);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassError(null);
    setPassSuccess(false);

    if (newPass.length < 12) {
      setPassError('Password must be at least 12 characters.');
      return;
    }
    if (newPass !== confirmPass) {
      setPassError('New passwords do not match.');
      return;
    }

    const res = await updatePassword(newPass);
    if (res.success) {
      setPassSuccess(true);
      setNewPass('');
      setConfirmPass('');
      setTimeout(() => setPassSuccess(false), 3000);
    } else {
      setPassError(res.error || 'Failed to update password.');
    }
  };

  return (
    <div className="pg-settings w-full max-w-4xl mx-auto my-4 md:my-8 px-4">
      <div className="pg-settings-card overflow-hidden flex flex-col md:flex-row min-h-[600px]">
        {/* Left Settings Sidebar */}
        <div className="pg-settings-nav w-full md:w-64 border-b md:border-b-0 md:border-r border-neutral-800 p-4 space-y-1 shrink-0 bg-neutral-950">
          <h2 className="text-lg font-bold text-white px-3 py-2 mb-2">Settings</h2>

          <button
            onClick={() => setActiveTab('profile')} aria-pressed={activeTab === 'profile'}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'profile'
                ? 'bg-neutral-800 text-white'
                : 'text-neutral-400 hover:text-white hover:bg-neutral-900'
            }`}
          >
            <User className="w-4 h-4" />
            <span>Edit Profile</span>
          </button>

          <button
            onClick={() => setActiveTab('privacy')} aria-pressed={activeTab === 'privacy'}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'privacy'
                ? 'bg-neutral-800 text-white'
                : 'text-neutral-400 hover:text-white hover:bg-neutral-900'
            }`}
          >
            <Shield className="w-4 h-4" />
            <span>Account Privacy</span>
          </button>

          <button
            onClick={() => setActiveTab('appearance')} aria-pressed={activeTab === 'appearance'}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'appearance'
                ? 'bg-neutral-800 text-white'
                : 'text-neutral-400 hover:text-white hover:bg-neutral-900'
            }`}
          >
            <Sun className="w-4 h-4" />
            <span>Appearance</span>
          </button>

          <button
            onClick={() => setActiveTab('security')} aria-pressed={activeTab === 'security'}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'security'
                ? 'bg-neutral-800 text-white'
                : 'text-neutral-400 hover:text-white hover:bg-neutral-900'
            }`}
          >
            <Lock className="w-4 h-4" />
            <span>Password & Security</span>
          </button>

          <button
            onClick={() => setActiveTab('help')} aria-pressed={activeTab === 'help'}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'help'
                ? 'bg-neutral-800 text-white'
                : 'text-neutral-400 hover:text-white hover:bg-neutral-900'
            }`}
          >
            <HelpCircle className="w-4 h-4" />
            <span>Help & About</span>
          </button>

          {user?.id&&rewardOwner===user.id&&<Link href="/settings/rewards" className="flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-sky-700 hover:bg-neutral-100">Manage Battle rewards</Link>}

          <div className="pt-6 border-t border-neutral-800 mt-4">
            <button
              onClick={() => logout()}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Log out</span>
            </button>
          </div>
        </div>

        {/* Right Settings Detail Column */}
        <div className="pg-settings-content flex-1 min-w-0 p-6 md:p-8 overflow-y-auto">
          {/* TAB 1: EDIT PROFILE */}
          {activeTab === 'profile' && (
            <div className="max-w-md space-y-6">
              <div>
                <h3 className="text-xl font-bold text-white">Edit Profile</h3>
                <p className="text-xs text-neutral-400 mt-1">Manage your public information on Photogram.</p>
              </div>

              {profileSuccess && (
                <div className="p-3 rounded-xl bg-green-500/20 border border-green-500/30 text-green-400 text-xs font-semibold flex items-center gap-2">
                  <Check className="w-4 h-4" />
                  <span>Profile updated successfully! ✨</span>
                </div>
              )}

              {/* User Avatar Summary */}
              <div className="flex items-center gap-4 p-4 rounded-xl bg-neutral-900 border border-neutral-800">
                <div className="relative w-14 h-14 rounded-full overflow-hidden bg-neutral-800 border-2 border-neutral-700">
                  <Image
                    src={user?.avatar_url || '/avatar-default.svg'}
                    alt={user?.username || 'User'}
                    fill
                    className="object-cover"
                  />
                </div>
                <div>
                  <h4 className="font-semibold text-sm text-white">{user?.username} {user?.is_verified === true && <VerifiedBadge small />}</h4>
                  <p className="text-xs text-neutral-400">{user?.full_name}</p>
                </div>
                <Link
                  href="/profile"
                  className="ml-auto text-xs font-semibold text-[#0095f6] hover:underline"
                >
                  Change DP
                </Link>
              </div>

              <form onSubmit={handleSaveProfile} className="space-y-4">
                {profileError && <p role="alert" className="text-xs text-rose-300">{profileError}</p>}
                <div>
                  <label className="block text-xs font-semibold text-neutral-300 mb-1.5">Full Name</label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full bg-neutral-900 border border-neutral-800 text-xs text-white px-3.5 py-2.5 rounded-xl outline-none focus:border-neutral-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-300 mb-1.5">Username</label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full bg-neutral-900 border border-neutral-800 text-xs text-white px-3.5 py-2.5 rounded-xl outline-none focus:border-neutral-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-300 mb-1.5">Bio</label>
                  <textarea
                    rows={3}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    className="w-full bg-neutral-900 border border-neutral-800 text-xs text-white px-3.5 py-2.5 rounded-xl outline-none focus:border-neutral-600 resize-none"
                    placeholder="Tell your visual story..."
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-300 mb-1.5">Website</label>
                  <input
                    type="url"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    className="w-full bg-neutral-900 border border-neutral-800 text-xs text-white px-3.5 py-2.5 rounded-xl outline-none focus:border-neutral-600"
                    placeholder="https://yourportfolio.com"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSavingProfile}
                  className="pg-form-submit px-5 py-2.5 bg-[#0095f6] hover:bg-[#1877f2] text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                >
                  {isSavingProfile ? 'Saving…' : 'Save changes'}
                </button>
              </form>
            </div>
          )}

          {/* TAB 2: PRIVACY */}
          {activeTab === 'privacy' && (
            <div className="max-w-md space-y-6">
              <div>
                <h3 className="text-xl font-bold text-white">Account Privacy</h3>
                <p className="text-xs text-neutral-400 mt-1">See how Photogram handles your DP, Battles and messages.</p>
              </div>
              <div className="space-y-3 rounded-2xl border border-neutral-800 bg-neutral-900 p-5">
                <p className="text-sm text-neutral-200">Your profile photo is visible to members. Use a real photo of yourself that you are comfortable sharing.</p>
                <Link href="/privacy" className="inline-block text-xs font-semibold text-sky-400 hover:underline">Read the privacy policy</Link>
              </div>
              <section className="space-y-2 rounded-xl border border-neutral-200 bg-white p-4 text-neutral-900">
                <h4 className="font-semibold">Delete your account</h4>
                <p className="text-sm text-neutral-600">Request deletion of your account and associated personal data. The team verifies account ownership before processing a request.</p>
                <Link href="/report#account-deletion" className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-rose-200 px-3 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50"><Trash2 size={16} aria-hidden="true" /> Request account deletion</Link>
              </section>
              <Link href="/settings/public-sharing" prefetch={false} className="block rounded-xl border border-neutral-200 p-4 text-sm font-semibold">Optional public creator page &amp; Battle sharing <span className="block text-xs font-normal text-neutral-600">Private until you explicitly opt in</span></Link>
                <BackgroundPushControls mode="manage" />
              <section className="space-y-3 rounded-xl border border-neutral-200 bg-white p-4 text-neutral-900">
                <h4 className="font-semibold">Foreground announcement notifications</h4><p className="text-sm text-neutral-600">Separate from background alerts: optional device alerts while Photogram is open. Manage or revoke browser notification permission in your browser settings.</p>
                <button type="button" onClick={enableAlerts} className="rounded-lg bg-sky-700 px-3 py-2 text-sm font-semibold text-white">Enable alerts</button>
                <p role="status" className="text-xs text-neutral-600">{alertMessage}</p>
                <Link href="/announcements" className="text-sm text-sky-700 underline">View official announcements</Link>
                <Link href="/settings/blocked" className="block text-sm text-sky-700 underline">Manage blocked accounts</Link>
              </section>
            </div>
          )}

          {/* TAB 3: APPEARANCE */}
          {activeTab === 'appearance' && (
            <div className="max-w-md space-y-6">
              <div>
                <h3 className="text-xl font-bold text-white">Appearance</h3>
                <p className="text-xs text-neutral-400 mt-1">Photogram uses a light appearance.</p>
              </div>

              <div className="flex items-center gap-3 rounded-2xl border border-neutral-200 bg-neutral-50 p-4">
                <Sun className="size-5 text-sky-600" />
                <span className="text-sm font-semibold text-neutral-900">Light appearance</span>
              </div>
            </div>
          )}

          {/* TAB 4: PASSWORD & SECURITY */}
          {activeTab === 'security' && (
            <div className="max-w-md space-y-6">
              <div>
                <h3 className="text-xl font-bold text-white">Password & Security</h3>
                <p className="text-xs text-neutral-400 mt-1">Update your password to keep your Photogram account safe.</p>
              </div>

              {passSuccess && (
                <div className="p-3 rounded-xl bg-green-500/20 border border-green-500/30 text-green-400 text-xs font-semibold flex items-center gap-2">
                  <Check className="w-4 h-4" />
                  <span>Password updated successfully!</span>
                </div>
              )}

              {passError && (
                <div className="p-3 rounded-xl bg-red-500/20 border border-red-500/30 text-red-400 text-xs font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4" />
                  <span>{passError}</span>
                </div>
              )}

              <form onSubmit={handleChangePassword} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-neutral-300 mb-1.5">New Password</label>
                  <input
                    type="password"
                    placeholder="At least 12 characters"
                    value={newPass}
                    onChange={(e) => setNewPass(e.target.value)}
                    className="w-full bg-neutral-900 border border-neutral-800 text-xs text-white px-3.5 py-2.5 rounded-xl outline-none focus:border-neutral-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-300 mb-1.5">Confirm New Password</label>
                  <input
                    type="password"
                    placeholder="Repeat new password"
                    value={confirmPass}
                    onChange={(e) => setConfirmPass(e.target.value)}
                    className="w-full bg-neutral-900 border border-neutral-800 text-xs text-white px-3.5 py-2.5 rounded-xl outline-none focus:border-neutral-600"
                  />
                </div>

                <button
                  type="submit"
                  className="pg-form-submit px-5 py-2.5 bg-[#0095f6] hover:bg-[#1877f2] text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                >
                  Update password
                </button>
              </form>
            </div>
          )}

          {/* TAB 5: HELP & ABOUT */}
          {activeTab === 'help' && (
            <div className="max-w-md space-y-6">
              <div>
                <h3 className="text-xl font-bold text-white">Help & About</h3>
                <p className="text-xs text-neutral-400 mt-1">Information about the Photogram web platform.</p>
              </div>

              <div className="p-5 rounded-2xl bg-neutral-900 border border-neutral-800 space-y-3.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-neutral-400">Build ID</span>
                  <span className="font-semibold text-white">Photogram {process.env.NEXT_PUBLIC_PHOTOGRAM_BUILD?.slice(-8)}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-neutral-400">Live Domain</span>
                  <span className="font-semibold text-sky-400">photogramweb.online</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-neutral-400">Help</span>
                  <Link className="font-semibold text-sky-400" href="/help">Open help</Link>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-neutral-400">Database Engine</span>
                  <span className="font-semibold text-white">Supabase PostgreSQL</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
