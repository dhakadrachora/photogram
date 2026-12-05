'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Profile } from '@/lib/types';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { getOrCreateDeviceKeyPair } from '@/lib/crypto';
import { exactUsernameFilter } from '@/lib/username';

const RESERVED_USERNAMES = [
  'admin',
  'photogram',
  'instagram',
  'support',
  'help',
  'official',
  'security',
  'root',
  'system',
];

const REAL_AVATARS = [
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=400&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=400&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=400&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=400&auto=format&fit=crop&q=80',
];

interface AuthResult {
  success: boolean;
  error?: string;
  message?: string;
  requiresVerification?: boolean;
}

interface AuthContextType {
  user: Profile | null;
  isLoading: boolean;
  login: (identifier: string, pass: string) => Promise<AuthResult>;
  signup: (identifier: string, pass: string, username: string, name: string) => Promise<AuthResult>;
  logout: () => Promise<void>;
  resetPassword: (emailOrUsername: string) => Promise<AuthResult>;
  updatePassword: (newPassword: string) => Promise<AuthResult>;
  checkUsernameAvailability: (username: string, excludeUserId?: string) => Promise<{ available: boolean; reason?: string }>;
  updateProfile: (updated: Partial<Profile>) => Promise<{ success: boolean; error?: string }>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  isLoading: true,
  login: async () => ({ success: false }),
  signup: async () => ({ success: false }),
  logout: async () => {},
  resetPassword: async () => ({ success: false }),
  updatePassword: async () => ({ success: false }),
  checkUsernameAvailability: async () => ({ available: true }),
  updateProfile: async () => ({ success: false }),
});

function clearLegacyLocalSession() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('photogram_active_session');
  localStorage.removeItem('insta_current_user');
  localStorage.removeItem('photogram_registered_accounts');
  localStorage.removeItem('photogram_pending_reset_account');
  if (typeof document !== 'undefined') {
    document.cookie = 'photogram_session=; path=/; max-age=0; SameSite=Lax';
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const setSessionCookie = (profile: Profile, email?: string) => {
    if (typeof document !== 'undefined') {
      document.cookie = `photogram_session=${encodeURIComponent(
        JSON.stringify({ id: profile.id, email: email || '', username: profile.username })
      )}; path=/; max-age=2592000; SameSite=Lax`;
    }
  };

  // Fetch existing profile or create it in public.profiles for a real authenticated Supabase user
  const ensureSupabaseProfile = async (
    authUser: { id: string; email?: string | null; user_metadata?: Record<string, any> },
    overrides?: { username?: string; full_name?: string; avatar_url?: string },
    isCurrent = () => true
  ): Promise<Profile | null> => {
    try {
      const { data: existing, error: fetchErr } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', authUser.id)
        .maybeSingle();

      if (!fetchErr && existing) {
        let prof = existing as Profile & { email?: string };
        if (!prof.email && authUser.email) {
          await supabase
            .from('profiles')
            .update({ email: authUser.email })
            .eq('id', authUser.id);
        }
        if (isCurrent()) {
          setUser(prof);
          setSessionCookie(prof, authUser.email || prof.email || undefined);
        }
        return prof;
      }

      // Create missing profile row for authenticated user
      const meta = authUser.user_metadata || {};
      const cleanUsername = (
        overrides?.username ||
        meta.username ||
        (authUser.email ? authUser.email.split('@')[0] : `user_${authUser.id.slice(0, 8)}`)
      )
        .toString()
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9._]/g, '_');

      const chosenAvatar =
        overrides?.avatar_url ||
        meta.avatar_url ||
        REAL_AVATARS[Math.floor(Math.random() * REAL_AVATARS.length)];

      const payload: Record<string, any> = {
        id: authUser.id,
        username: cleanUsername,
        full_name: overrides?.full_name || meta.full_name || cleanUsername,
        email: authUser.email || '',
        avatar_url: chosenAvatar,
        bio: 'Photogram creator 📸✨',
        is_verified: Boolean(meta.is_verified),
        updated_at: new Date().toISOString(),
      };

      let { data: upserted, error: upsertErr } = await supabase
        .from('profiles')
        .upsert(payload, { onConflict: 'id' })
        .select('*')
        .maybeSingle();

      if (upsertErr && upsertErr.message?.includes('email')) {
        delete payload.email;
        const retry = await supabase
          .from('profiles')
          .upsert(payload, { onConflict: 'id' })
          .select('*')
          .maybeSingle();
        upserted = retry.data;
        upsertErr = retry.error;
      }

      if (!upsertErr && upserted) {
        const prof = upserted as Profile;
        if (isCurrent()) {
          setUser(prof);
          setSessionCookie(prof, authUser.email || undefined);
        }
        return prof;
      }
    } catch (err) {
      console.warn('Could not sync Supabase profile:', err);
    }
    return null;
  };

  // On Mount: Rely exclusively on real Supabase Auth session
  useEffect(() => {
    if (!isSupabaseConfigured()) {
      clearLegacyLocalSession();
      setUser(null);
      setIsLoading(false);
      return;
    }

    let active = true;
    let revision = 0;
    let syncTimer: ReturnType<typeof setTimeout> | undefined;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active || event === 'TOKEN_REFRESHED') return;
      clearTimeout(syncTimer);
      const currentRevision = ++revision;
      const isCurrent = () => active && currentRevision === revision;

      // Supabase releases the Auth lock after this callback returns.
      syncTimer = setTimeout(async () => {
        if (!isCurrent()) return;
        if (session?.user) {
          const profile = await ensureSupabaseProfile(session.user, undefined, isCurrent);
          if (!profile && isCurrent()) {
            clearLegacyLocalSession();
            setUser(null);
          }
        } else {
          clearLegacyLocalSession();
          setUser(null);
        }
        if (isCurrent()) setIsLoading(false);
      }, 0);
    });

    return () => {
      active = false;
      clearTimeout(syncTimer);
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const userId = user?.id;
    if (!userId) return;
    let active = true;
    async function registerMessagingKey(id: string) {
      const keys = await getOrCreateDeviceKeyPair(id);
      if (!active) return;
      const { error } = await supabase.from('profiles').update({ public_key: keys.publicKey })
        .eq('id', id).or('public_key.is.null,public_key.eq.');
      if (error) throw error;
    }
    void registerMessagingKey(userId).catch(() => console.warn('Could not register the messaging key.'));
    return () => { active = false; };
  }, [user?.id]);

  // 1. Real-time Unique Username Checker (Supabase public.profiles)
  const checkUsernameAvailability = useCallback(async (
    rawUsername: string,
    excludeUserId?: string
  ): Promise<{ available: boolean; reason?: string }> => {
    const clean = rawUsername.trim().toLowerCase();
    if (!clean) {
      return { available: false, reason: 'Please enter a username.' };
    }
    if (clean.length < 3) {
      return { available: false, reason: 'Username must be at least 3 characters.' };
    }
    if (!/^[a-zA-Z0-9._]+$/.test(clean)) {
      return { available: false, reason: 'Usernames can only use letters, numbers, underscores and periods.' };
    }
    if (RESERVED_USERNAMES.includes(clean)) {
      return { available: false, reason: `Username @${clean} is reserved. Please choose another.` };
    }

    if (!isSupabaseConfigured()) {
      return { available: false, reason: 'Database is not configured.' };
    }

    try {
      let query = supabase
        .from('profiles')
        .select('id, username')
        .filter('username', ...exactUsernameFilter(clean));

      if (excludeUserId) {
        query = query.neq('id', excludeUserId);
      }

      const { data, error } = await query.limit(1).maybeSingle();
      if (error) {
        return { available: false, reason: 'Could not verify username availability right now.' };
      }
      if (data?.username) {
        return { available: false, reason: `Username @${clean} is already taken. Please try another.` };
      }
    } catch {
      return { available: false, reason: 'Could not verify username availability right now.' };
    }

    return { available: true };
  }, []);

  // 2. Sign Up (100% Real Supabase Auth + public.profiles)
  const signup = async (
    emailInput: string,
    pass: string,
    rawUsername: string,
    name: string
  ): Promise<AuthResult> => {
    if (!isSupabaseConfigured()) {
      return { success: false, error: 'Database connection is not configured.' };
    }

    setIsLoading(true);
    const cleanUsername = rawUsername.trim().toLowerCase();
    const email = emailInput.trim().toLowerCase();

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setIsLoading(false);
      return { success: false, error: 'Please enter a valid email address (e.g. name@gmail.com).' };
    }

    const check = await checkUsernameAvailability(cleanUsername);
    if (!check.available) {
      setIsLoading(false);
      return { success: false, error: check.reason || 'This username is not available.' };
    }

    const chosenAvatar = REAL_AVATARS[Math.floor(Math.random() * REAL_AVATARS.length)];

    try {
      const { data: authData, error: authErr } = await supabase.auth.signUp({
        email,
        password: pass,
        options: {
          emailRedirectTo: typeof window !== 'undefined' ? `${window.location.origin}/login` : undefined,
          data: {
            username: cleanUsername,
            full_name: name.trim() || cleanUsername,
            avatar_url: chosenAvatar,
          },
        },
      });

      if (authErr) {
        setIsLoading(false);
        return { success: false, error: authErr.message };
      }

      if (!authData?.user) {
        setIsLoading(false);
        return { success: false, error: 'Could not create account. Please try again.' };
      }

      // If email confirmation is enabled in Supabase, session will be null until user clicks email link
      if (!authData.session) {
        setIsLoading(false);
        return {
          success: true,
          requiresVerification: true,
          message: `Account created for @${cleanUsername}! Please check ${email} and click the confirmation link, then log in.`,
        };
      }

      // Session is active immediately: create real profile row in public.profiles
      const profile = await ensureSupabaseProfile(authData.user, {
        username: cleanUsername,
        full_name: name.trim() || cleanUsername,
        avatar_url: chosenAvatar,
      });

      if (!profile) {
        setIsLoading(false);
        return {
          success: false,
          error: 'Account created in Auth, but profile could not be saved. Please check database permissions.',
        };
      }

      setIsLoading(false);
      return { success: true };
    } catch (e: any) {
      setIsLoading(false);
      return { success: false, error: e?.message || 'Sign up failed. Please try again.' };
    }
  };

  // 3. Log In (100% Real Supabase Auth via Email or Username)
  const login = async (identifierRaw: string, pass: string): Promise<AuthResult> => {
    if (!isSupabaseConfigured()) {
      return { success: false, error: 'Database connection is not configured.' };
    }

    setIsLoading(true);
    const identifier = identifierRaw.trim().toLowerCase();
    let emailToAuth = identifier.includes('@') ? identifier : '';

    try {
      if (!emailToAuth) {
        const { data: prof } = await supabase
          .from('profiles')
          .select('email, username')
          .filter('username', ...exactUsernameFilter(identifier))
          .maybeSingle();

        if (prof?.email && prof.email.includes('@')) {
          emailToAuth = prof.email;
        } else {
          setIsLoading(false);
          return {
            success: false,
            error: 'No account found with that username. Please enter your registered email address.',
          };
        }
      }

      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: emailToAuth,
        password: pass,
      });

      if (authError || !authData?.user) {
        setIsLoading(false);
        return {
          success: false,
          error: authError?.message || 'Invalid email or password.',
        };
      }

      const profile = await ensureSupabaseProfile(authData.user);
      setIsLoading(false);
      return profile
        ? { success: true }
        : { success: false, error: 'Signed in, but the profile could not be loaded. Please try again.' };
    } catch (e: any) {
      setIsLoading(false);
      return { success: false, error: e?.message || 'Login failed. Please try again.' };
    }
  };

  // 4. Log Out
  const logout = async () => {
    setIsLoading(true);
    if (isSupabaseConfigured()) {
      try {
        await supabase.auth.signOut();
      } catch {}
    }

    clearLegacyLocalSession();
    setUser(null);
    setIsLoading(false);

    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }
  };

  // 5. Forgot Password (Real Supabase Email Reset)
  const resetPassword = async (emailOrUsername: string): Promise<AuthResult> => {
    if (!isSupabaseConfigured()) {
      return { success: false, error: 'Database connection is not configured.' };
    }

    setIsLoading(true);
    const target = emailOrUsername.trim().toLowerCase();
    let targetEmail = target.includes('@') ? target : '';

    try {
      if (!targetEmail) {
        const { data: prof } = await supabase
          .from('profiles')
          .select('email')
          .filter('username', ...exactUsernameFilter(target))
          .maybeSingle();

        if (prof?.email && prof.email.includes('@')) {
          targetEmail = prof.email;
        }
      }

      if (!targetEmail) {
        setIsLoading(false);
        return {
          success: false,
          error: 'Please enter your registered email address to receive a password reset link.',
        };
      }

      const { error } = await supabase.auth.resetPasswordForEmail(targetEmail, {
        redirectTo: typeof window !== 'undefined' ? `${window.location.origin}/login?mode=forgot` : undefined,
      });

      setIsLoading(false);
      if (error) {
        return { success: false, error: error.message };
      }

      return {
        success: true,
        message: `Password reset link sent to ${targetEmail}. Check your inbox!`,
      };
    } catch (e: any) {
      setIsLoading(false);
      return { success: false, error: e?.message || 'Could not send reset email.' };
    }
  };

  // 6. Update Password (Real Supabase Auth)
  const updatePassword = async (newPassword: string): Promise<AuthResult> => {
    if (!isSupabaseConfigured()) {
      return { success: false, error: 'Database connection is not configured.' };
    }

    setIsLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      setIsLoading(false);
      if (error) {
        return { success: false, error: error.message };
      }
      return { success: true, message: 'Password updated successfully.' };
    } catch (e: any) {
      setIsLoading(false);
      return { success: false, error: e?.message || 'Could not update password.' };
    }
  };

  // 7. Update Profile (Real Supabase public.profiles)
  const updateProfile = async (updated: Partial<Profile>): Promise<{ success: boolean; error?: string }> => {
    if (!user || !isSupabaseConfigured()) {
      return { success: false, error: 'User is not logged in' };
    }

    if (updated.username !== undefined) {
      const cleanNewUser = updated.username.toLowerCase().trim();
      if (!cleanNewUser || cleanNewUser !== user.username.toLowerCase()) {
        const check = await checkUsernameAvailability(cleanNewUser, user.id);
        if (!check.available) {
          return { success: false, error: check.reason || `Username @${cleanNewUser} is already taken.` };
        }
      }
      updated = { ...updated, username: cleanNewUser };
    }

    try {
      const { data: sbData, error: sbErr } = await supabase
        .from('profiles')
        .update({ ...updated, updated_at: new Date().toISOString() })
        .eq('id', user.id)
        .select('*')
        .maybeSingle();

      if (sbErr) {
        if (sbErr.message.includes('unique') || sbErr.code === '23505') {
          return { success: false, error: `Username @${updated.username} is already registered by another user.` };
        }
        return { success: false, error: sbErr.message };
      }

      if (!sbData) return { success: false, error: 'The profile changes were not saved. Please try again.' };
      const newProfile = sbData as Profile;
      setUser(newProfile);
      setSessionCookie(newProfile);
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to update profile.' };
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        login,
        signup,
        logout,
        resetPassword,
        updatePassword,
        checkUsernameAvailability,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
export default AuthProvider;
