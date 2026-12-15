'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Profile } from '@/lib/types';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { safeProfileWebsite } from '@/lib/safeProfileWebsite';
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

const DEFAULT_AVATAR = '/avatar-default.svg';


interface AuthResult {
  success: boolean;
  error?: string;
  message?: string;
  requiresVerification?: boolean;
}

interface AuthContextType {
  user: Profile | null;
  isLoading: boolean;
  recoveryReady: boolean;
  sessionError: boolean;
  retrySession: () => void;
  login: (identifier: string, pass: string) => Promise<AuthResult>;
  signup: (identifier: string, pass: string, username: string, name: string, acceptedRules: boolean) => Promise<AuthResult>;
  logout: () => Promise<void>;
  resetPassword: (emailOrUsername: string) => Promise<AuthResult>;
  updatePassword: (newPassword: string) => Promise<AuthResult>;
  checkUsernameAvailability: (username: string, excludeUserId?: string) => Promise<{ available: boolean; reason?: string }>;
  updateProfile: (updated: Partial<Profile>) => Promise<{ success: boolean; error?: string }>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  isLoading: true,
  recoveryReady: false,
  sessionError: false,
  retrySession: () => {},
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
  const [recoveryReady, setRecoveryReady] = useState(false);
  const [sessionError, setSessionError] = useState(false);
  const [sessionAttempt, setSessionAttempt] = useState(0);
  const retrySession = useCallback(() => {
    setSessionError(false);
    setIsLoading(true);
    setSessionAttempt((attempt) => attempt + 1);
  }, []);

  // A non-authorizing presentation hint only. Never store identity or email here.
  const setSessionCookie = () => {
    if (typeof document !== 'undefined') {
      document.cookie = 'photogram_session=1; path=/; max-age=2592000; SameSite=Lax; Secure';
    }
  };

  // Fetch existing profile or create it in public.profiles for a real authenticated Supabase user
  const ensureSupabaseProfile = async (
    authUser: { id: string; email?: string | null; user_metadata?: Record<string, any> },
    overrides?: { username?: string; full_name?: string; avatar_url?: string },
    isCurrent = () => true
  ): Promise<Profile | null> => {
    const projection = 'id,username,full_name,avatar_url,bio,website,is_verified';
    // AbortSignal.timeout is unavailable on some older Android WebViews.
    // Use a normal AbortController, with a bounded timeout per request.
    const readProfile = async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      try {
        return await supabase.from('profiles').select(projection)
          .eq('id', authUser.id).abortSignal(controller.signal).maybeSingle();
      } finally { clearTimeout(timer); }
    };
    const saveProfile = async (payload: Record<string, string>) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      try {
        return await supabase.from('profiles').insert(payload)
          .select(projection).abortSignal(controller.signal).maybeSingle();
      } finally { clearTimeout(timer); }
    };
    const acceptProfile = (value: unknown): Profile | null => {
      const profile = value as Profile | null;
      if (!profile || profile.id !== authUser.id || !isCurrent()) return null;
      setUser(profile);
      setSessionCookie();
      return profile;
    };
    try {
      let result = await readProfile();
      if (!isCurrent()) return null;
      // Retry once on transient network/service errors, not permission denials.
      if (result.error && (result.status === 0 || result.status === 408 || result.status >= 500)) {
        await new Promise(resolve => setTimeout(resolve, 500));
        if (!isCurrent()) return null;
        result = await readProfile();
      }
      if (!isCurrent()) return null;
      if (result.error) {
        console.warn('Photogram profile read failed', result.status, result.error.code);
        return null;
      }
      if (result.data) return acceptProfile(result.data);

      // A verified session may exist before the profile trigger has completed.
      const meta = authUser.user_metadata || {};
      const fallbackUsername = 'user_' + authUser.id.replace(/-/g,'').slice(0,20);
      const suggested = String(overrides?.username || meta.username || fallbackUsername)
        .trim().toLowerCase().replace(/[^a-z0-9._]/g, '_');
      const cleanUsername = /^[a-z0-9._]{3,30}$/.test(suggested) &&
        !RESERVED_USERNAMES.includes(suggested) ? suggested : fallbackUsername;
      const chosenAvatar = String(overrides?.avatar_url || meta.avatar_url || DEFAULT_AVATAR);
      const payload = {
        id: authUser.id,
        username: cleanUsername,
        full_name: String(overrides?.full_name || meta.full_name || cleanUsername).slice(0,100),
        avatar_url: chosenAvatar,
        bio: '',
        updated_at: new Date().toISOString(),
      };
      if (!isCurrent()) return null;
      const inserted = await saveProfile(payload);
      if (!isCurrent()) return null;
      if (!inserted.error && inserted.data) return acceptProfile(inserted.data);
      // Signup, auth restoration and the database trigger can race. Read the
      // existing own row before attempting anything else; never overwrite it.
      const existing = await readProfile();
      if (!isCurrent()) return null;
      if (!existing.error && existing.data) return acceptProfile(existing.data);
      if (!existing.error && inserted.error?.code === '23505' && cleanUsername !== fallbackUsername) {
        const fallback = await saveProfile({ ...payload, username: fallbackUsername });
        if (!isCurrent()) return null;
        if (!fallback.error && fallback.data) return acceptProfile(fallback.data);
        if (fallback.error?.code === '23505') {
          const raced = await readProfile();
          if (!raced.error && raced.data) return acceptProfile(raced.data);
        }
      }
      console.warn('Photogram profile creation failed', inserted.status, inserted.error?.code || 'empty_result');
    } catch {
      console.warn('Photogram profile request failed');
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
    let syncedUserId: string | undefined;
    let syncTimer: ReturnType<typeof setTimeout> | undefined;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active || event === 'TOKEN_REFRESHED') return;
      if (event === 'SIGNED_IN' && session?.user.id === syncedUserId && syncedUserId) return;
      if (event === 'PASSWORD_RECOVERY' && session?.user) setRecoveryReady(true);
      if (event === 'SIGNED_OUT' || !session) {
        syncedUserId = undefined;
        setRecoveryReady(false);
        setUser(null);
      } else if (session.user.id !== syncedUserId) {
        // Hide any previous account while the new identity is verified.
        syncedUserId = undefined;
        setUser(null);
        setIsLoading(true);
      }
      clearTimeout(syncTimer);
      const currentRevision = ++revision;
      const isCurrent = () => active && currentRevision === revision;

      // Supabase releases the Auth lock after this callback returns.
      syncTimer = setTimeout(async () => {
        if (!isCurrent()) return;
        if (session?.user) {
          // The locally stored session user is not an independent proof of identity.
          // Ask Supabase Auth to verify the access token before opening member pages.
          let profile: Profile | null = null;
          let timeout: ReturnType<typeof setTimeout> | undefined;
          try {
            const verified = await Promise.race([
              supabase.auth.getUser(session.access_token),
              new Promise<never>((_, reject) => {
                timeout = setTimeout(() => reject(new Error('Auth verification timed out')), 12000);
              }),
            ]);
            if (!isCurrent()) return;
            if (!verified.error && verified.data.user &&
                verified.data.user.id === session.user.id) {
              profile = await ensureSupabaseProfile(verified.data.user, undefined, isCurrent);
            }
          } catch {
            console.warn('Photogram session verification failed');
          } finally {
            clearTimeout(timeout);
          }
          if (isCurrent()) {
            syncedUserId = profile?.id;
            if (!profile) {
              setUser(null);
              clearLegacyLocalSession();
              setRecoveryReady(false);
            }
            setSessionError(!profile);
          }
        } else {
          syncedUserId = undefined;
          setSessionError(false);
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
  }, [sessionAttempt]);

  useEffect(() => {
    const userId = user?.id;
    if (!userId) return;
    let active = true;
    async function registerMessagingKey(id: string) {
      const { getOrCreateDeviceKeyPair } = await import('@/lib/crypto');
      if (!active) return;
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
    if (clean.length > 30) return { available:false, reason:'Username must be at most 30 characters.' };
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
    name: string,
    acceptedRules: boolean
  ): Promise<AuthResult> => {
    if (!acceptedRules) return { success: false, error: 'Accept the Terms and Community Rules and acknowledge the Privacy Policy first.' };
    if (pass.length < 12) return { success: false, error: 'Use a password of at least 12 characters.' };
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

    const chosenAvatar = DEFAULT_AVATAR;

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
            policy_version: '2026-12',
            policy_accepted_at: new Date().toISOString(),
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

  // 3. Log In (Supabase Auth via registered email)
  const login = async (identifierRaw: string, pass: string): Promise<AuthResult> => {
    if (!isSupabaseConfigured()) {
      return { success: false, error: 'Database connection is not configured.' };
    }

    setIsLoading(true);
    const identifier = identifierRaw.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier)) {
      setIsLoading(false);
      return { success: false, error: 'Please enter your registered email address.' };
    }

    try {
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: identifier,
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
        await supabase.auth.signOut({ scope: 'local' });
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

    const targetEmail = emailOrUsername.trim().toLowerCase();

    try {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
        return { success: false, error: 'Please enter your registered email address.' };
      }
      setRecoveryReady(false);

      const { error } = await supabase.auth.resetPasswordForEmail(targetEmail, {
        redirectTo: typeof window !== 'undefined' ? `${window.location.origin}/login?mode=forgot` : undefined,
      });

      if (error) {
        return { success: false, error: error.status === 429
          ? 'Too many requests. Wait a few minutes before trying again.'
          : 'Could not send a reset link right now. Please try again later.' };
      }

      return {
        success: true,
        message: 'If an account exists for that email, a reset link will be sent. Check your inbox and spam folder.',
      };
    } catch {
      return { success: false, error: 'Could not send a reset link right now. Please try again later.' };
    }
  };

  // 6. Update Password (Real Supabase Auth)
  const updatePassword = async (newPassword: string): Promise<AuthResult> => {
    if (newPassword.length < 12) return { success: false, error: 'Use a password of at least 12 characters.' };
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
      setRecoveryReady(false);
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

    // Never accept identity or verification changes through a member profile update.
    const editable = ['username', 'full_name', 'avatar_url', 'bio', 'website'] as const;
    updated = Object.fromEntries(editable.filter(key => updated[key] !== undefined).map(key => [key, updated[key]])) as Partial<Profile>;
    if (!Object.keys(updated).length) return { success: false, error: 'No editable profile fields supplied.' };

    if (updated.website !== undefined) {
      const value = updated.website.trim();
      const safe = safeProfileWebsite(value);
      if (value && !safe) return { success: false, error: 'Enter a valid HTTP or HTTPS website URL.' };
      updated = { ...updated, website: safe || '' };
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
        .select('id,username,full_name,avatar_url,bio,website,is_verified')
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
      setSessionCookie();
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
        recoveryReady,
        sessionError,
        retrySession,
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
