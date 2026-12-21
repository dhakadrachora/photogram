'use client';

import { InstallApp } from '@/components/AppUpdates';
import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { safeAuthReturnPath } from '@/lib/authReturnPath';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import {
  Lock,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  ArrowLeft,
  KeyRound,
  XCircle,
  Loader2,
} from 'lucide-react';
import PhotogramMark from '@/components/layout/PhotogramMark';

type AuthMode = 'login' | 'signup' | 'forgot';

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const returnTo = safeAuthReturnPath(searchParams.get('next'));
  const { login, signup, resetPassword, updatePassword, checkUsernameAvailability, recoveryReady } = useAuth();

  const [googleStatus, setGoogleStatus] = useState<'checking'|'enabled'|'disabled'|'unavailable'>('checking');
  const [googleCheck, setGoogleCheck] = useState(0);
  const [socialBrowser, setSocialBrowser] = useState(false);
  useEffect(() => {
    const embedded = document.documentElement.getAttribute('data-pg-social-browser') === '1';
    setSocialBrowser(embedded);
    if (embedded) return;
    const controller = new AbortController();
    let active = true;
    setGoogleStatus('checking');
    fetch('/api/auth/google-status', {signal: controller.signal, cache: 'no-store'})
      .then(async response => {
        const status = await response.json();
        if (active) setGoogleStatus(response.ok ? (status.enabled === true ? 'enabled' : 'disabled') : 'unavailable');
      })
      .catch(() => { if (active) setGoogleStatus('unavailable'); });
    return () => { active = false; controller.abort(); };
  }, [googleCheck]);
  async function continueGoogle() {
    if (socialBrowser || googleStatus !== 'enabled') return;
    if (!acceptedRules) {
      setError('Please agree to the Terms & Conditions and Privacy Policy before continuing with Google.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const {error} = await supabase.auth.signInWithOAuth({
        provider:'google', options:{redirectTo:new URL(returnTo,location.origin).href,queryParams:{prompt:'select_account'}}
      });
      if(error) throw error;
    } catch {
      setError('Google sign-in could not start. Try email instead.');
      setLoading(false);
    }
  }
  const requestedMode = searchParams.get('mode');
  const initialMode: AuthMode = requestedMode === 'signup' || requestedMode === 'forgot' ? requestedMode : 'login';
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [acceptedRules, setAcceptedRules] = useState(false);

  // Form Fields
  const [identifier, setIdentifier] = useState(''); // Email or username
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Real-time Username availability state
  const [usernameStatus, setUsernameStatus] = useState<{
    checking: boolean;
    available: boolean | null;
    message?: string;
  }>({
    checking: false,
    available: null,
  });

  // Reset Password Specific Fields
  const [resetIdentifier, setResetIdentifier] = useState('');
  const [resetSent, setResetSent] = useState(false);
  const [resendAfter, setResendAfter] = useState(0);
  const [secondsUntilResend, setSecondsUntilResend] = useState(0);
  const [invalidRecoveryLink, setInvalidRecoveryLink] = useState(false);
  useEffect(() => {
    if (!resendAfter) return;
    const tick = () => setSecondsUntilResend(Math.max(0, Math.ceil((resendAfter - Date.now()) / 1000)));
    tick();
    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [resendAfter]);
  useEffect(() => {
    if (recoveryReady || mode !== 'forgot') return;
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const errorCode = hash.get('error_code') || searchParams.get('error_code');
    if (errorCode && ['otp_expired', 'access_denied', 'bad_code_verifier', 'flow_state_expired'].includes(errorCode)) {
      setInvalidRecoveryLink(true);
      // Don't expose the provider's error_description or other URL values.
      window.history.replaceState(null, '', '/login?mode=forgot');
    }
  }, [mode, recoveryReady, searchParams]);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  // States
  const [loading, setLoading] = useState(false);
  const policyAgreement = <label className="my-3 flex min-h-11 w-full items-start gap-3 rounded-lg border border-neutral-300 bg-white p-3 text-left text-sm leading-relaxed text-neutral-800">
    <input type="checkbox" checked={acceptedRules} onChange={event => setAcceptedRules(event.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-sky-700" />
    <span>I agree to the <Link href="/terms" target="_blank" rel="noopener noreferrer" className="font-semibold text-sky-700 underline">Terms &amp; Conditions</Link> and <Link href="/privacy" target="_blank" rel="noopener noreferrer" className="font-semibold text-sky-700 underline">Privacy Policy</Link>.</span>
  </label>;
  const googleButton = <div className="my-3 w-full space-y-2">
    {socialBrowser ? <p className="rounded-lg bg-neutral-100 p-3 text-sm text-neutral-800">
      To sign in with Google, use this browser’s menu and choose <strong>Open in browser</strong>. You can use email here.
    </p> : googleStatus === 'enabled' ? <button type="button" disabled={loading || !acceptedRules} onClick={continueGoogle}
      className="flex min-h-11 w-full items-center justify-center gap-3 rounded-xl border border-neutral-300 bg-white px-4 py-3 text-sm font-semibold text-neutral-900 hover:bg-neutral-50 disabled:opacity-60"><span aria-hidden="true" className="text-lg font-bold text-[#4285F4]">G</span>Continue with Google</button>
      : <div className="text-center text-sm text-neutral-600" role="status">{googleStatus === 'checking' ? 'Checking Google sign-in…' : <>Google sign-in is {googleStatus === 'disabled' ? 'not enabled yet' : 'temporarily unavailable'}. You can sign in with email. <button type="button" onClick={()=>setGoogleCheck(value=>value+1)} className="font-semibold text-sky-700 underline">Check again</button></>}</div>}
  </div>;
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    const urlMode = searchParams.get('mode') as AuthMode;
    if (urlMode && ['login', 'signup', 'forgot'].includes(urlMode)) {
      setMode(urlMode);
    }
  }, [searchParams]);

  useEffect(() => {
    if (recoveryReady) setMode('forgot');
  }, [recoveryReady]);

  // Debounced real-time username availability check
  useEffect(() => {
    if (mode !== 'signup') return;
    const cleanUser = username.trim().toLowerCase();

    if (cleanUser.length < 3) {
      setUsernameStatus({ checking: false, available: null });
      return;
    }

    setUsernameStatus({ checking: true, available: null });
    let active = true;
    const timer = setTimeout(async () => {
      const res = await checkUsernameAvailability(cleanUser);
      if (!active) return;
      setUsernameStatus({
        checking: false,
        available: res.available,
        message: res.available ? 'Username available' : res.reason || 'Username already taken',
      });
    }, 350);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [username, mode, checkUsernameAvailability]);

  // Switch between Login, Signup, Forgot tabs
  const switchMode = (newMode: AuthMode) => {
    setError(null);
    setSuccessMsg(null);
    setResetSent(false);
    setAcceptedRules(false);
    setIdentifier('');
    setPassword('');
    setUsername('');
    setFullName('');
    setUsernameStatus({ checking: false, available: null });
    setMode(newMode);
  };

  // 1. Handle Real Login
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!acceptedRules) {
      setError("Please agree to the Terms & Conditions and Privacy Policy.");
      return;
    }

    if (!identifier.trim() || !password) {
      setError('Please enter your registered email address and password.');
      return;
    }

    setLoading(true);
    try {
      const res = await login(identifier, password);
      if (res.success) {
        setSuccessMsg('Logged in successfully! Redirecting...');
        router.replace(returnTo);
      } else {
        setError(res.error || 'Sorry, your password was incorrect. Please double-check your password.');
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to log in. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // 2. Handle Real Sign Up (Create Real Account)
  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!acceptedRules) {
      setError('Please agree to the Terms & Conditions and Privacy Policy.');
      return;
    }

    const cleanUsername = username.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier.trim())) {
      setError('Please provide a valid email address.');
      return;
    }
    if (!password || password.length < 12) {
      setError('Password must be at least 12 characters long.');
      return;
    }
    if (!cleanUsername || cleanUsername.length < 3) {
      setError('Username must be at least 3 characters long.');
      return;
    }

    if (usernameStatus.available === false) {
      setError(usernameStatus.message || "This username isn't available. Please try another.");
      return;
    }

    setLoading(true);
    try {
      const res = await signup(identifier, password, cleanUsername, fullName || cleanUsername, acceptedRules);
      if (res.success) {
        if (res.requiresVerification) {
          setSuccessMsg(res.message || `Account created! Please check your email to confirm, then log in.`);
          setMode('login');
          return;
        }
        setSuccessMsg(`Welcome @${cleanUsername}! Account created successfully.`);
        setTimeout(() => {
          window.location.href = returnTo;
        }, 400);
      } else {
        setError(res.error || 'Could not create account. Please try a different username.');
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to sign up.');
    } finally {
      setLoading(false);
    }
  };

  // 3. Handle Real Forgot Password Request
  const handleResetRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (loading || Date.now() < resendAfter) return;
    if (!resetIdentifier.trim()) {
      setError('Please enter your registered email address.');
      return;
    }

    setLoading(true);
    try {
      const res = await resetPassword(resetIdentifier);
      if (res.success) {
        setResetSent(true);
        setInvalidRecoveryLink(false);
        setSecondsUntilResend(60);
        setResendAfter(Date.now() + 60_000);
        setSuccessMsg(res.message || 'Check your email and open the password reset link before setting a new password.');
      } else {
        setError(res.error || 'Could not send a reset link. Please try again.');
      }
    } catch (err: any) {
      setError(err?.message || 'Error finding account.');
    } finally {
      setLoading(false);
    }
  };

  // 4. Handle Real Password Update
  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!recoveryReady) {
      setError('Open the password reset link from your email first.');
      return;
    }
    if (!newPassword || newPassword.length < 12) {
      setError('New password must be at least 12 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await updatePassword(newPassword);
      if (res.success) {
        setSuccessMsg('Your password has been updated successfully! Redirecting...');
        setTimeout(() => {
          window.location.href = returnTo;
        }, 500);
      } else {
        setError(res.error || 'Failed to update password.');
      }
    } catch (err: any) {
      setError(err?.message || 'Error updating password.');
    } finally {
      setLoading(false);
    }
  };

  const isIdentifierValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier.trim());

  return (
    <div className="pg-auth-screen min-h-dvh bg-neutral-50 text-neutral-900 flex flex-col justify-between items-center px-4 py-8">
      <div className="flex-1 flex items-center justify-center w-full">
        <div className="flex items-center justify-center gap-8 w-full max-w-4xl">
          {/* Right Side: Auth Card Container */}
          <div className="w-full max-w-[400px] space-y-3">
            {/* Main Auth Box */}
            <div className="pg-auth-card bg-white border border-neutral-200 rounded-2xl px-6 py-8 shadow-sm sm:px-10 flex flex-col items-center">
              {/* MODE 1: LOGIN */}
              {mode === 'login' && (
                <>
                  {/* App Icon + Title */}
                  <div className="flex flex-col items-center gap-2 mb-6">
                    <div className="w-14 h-14 rounded-2xl overflow-hidden shadow-lg ring-1 ring-white/20">
                      <PhotogramMark size={56} />
                    </div>
                    <h1 className="text-3xl font-bold tracking-tight text-neutral-900 select-none">
                      Photogram
                    </h1>
                    <p className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-neutral-950 px-3 py-1 text-xs font-semibold text-white"><span aria-hidden="true">🇮🇳</span> Made in India <span aria-hidden="true" className="text-orange-400">•</span></p>
                  </div>

                  {policyAgreement}
                  {googleButton}
                  {/* Feedback Messages */}
                  {error && (
                    <div className="w-full bg-red-50 border border-red-200 text-red-800 text-xs p-2.5 rounded-sm mb-3 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                      <span>{error}</span>
                    </div>
                  )}

                  {successMsg && (
                    <div className="w-full bg-green-50 border border-green-200 text-green-800 text-xs p-2.5 rounded-sm mb-3 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-green-400" />
                      <span>{successMsg}</span>
                    </div>
                  )}

                  <form onSubmit={handleLogin} className="w-full space-y-2">
                    {/* Identifier */}
                    <div className="relative">
                      <input
                        type="email"
                        placeholder="Email address"
                        aria-label="Email address"
                        autoComplete="username"
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        className="w-full bg-white border border-neutral-300 text-base text-neutral-900 px-3 py-3 rounded-lg outline-none focus:border-neutral-500 placeholder:text-neutral-500 transition-colors"
                      />
                    </div>

                    {/* Password with Show/Hide toggle */}
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        placeholder="Password"
                        aria-label="Password"
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full bg-white border border-neutral-300 text-base text-neutral-900 pl-3 pr-14 py-3 rounded-lg outline-none focus:border-neutral-500 placeholder:text-neutral-500 transition-colors"
                      />
                      {password.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-neutral-400 hover:text-white"
                        >
                          {showPassword ? 'Hide' : 'Show'}
                        </button>
                      )}
                    </div>

                    {/* Log in Button */}
                    <button
                      type="submit"
                      disabled={loading || !acceptedRules || !identifier.trim() || !password}
                      className="w-full min-h-11 py-2 pg-auth-primary disabled:opacity-40 text-white text-sm font-semibold rounded-lg transition-colors mt-2"
                    >
                      {loading ? 'Logging in...' : 'Log in'}
                    </button>
                  </form>

                  {/* Forgot Password Link */}
                  <button
                    type="button"
                    onClick={() => switchMode('forgot')}
                    className="mt-6 text-sm text-sky-700 hover:underline transition-colors"
                  >
                    Forgot password?
                  </button>
                </>
              )}

              {/* MODE 2: SIGN UP (CREATE REAL NEW ACCOUNT) */}
              {mode === 'signup' && (
                <>
                  {/* App Icon + Title */}
                  <div className="flex flex-col items-center gap-2 mb-3">
                    <div className="w-12 h-12 rounded-2xl overflow-hidden shadow-lg ring-1 ring-white/20">
                      <PhotogramMark size={48} />
                    </div>
                    <h1 className="text-3xl font-bold tracking-tight text-neutral-900 select-none">
                      Photogram
                    </h1>
                    <p className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-neutral-950 px-3 py-1 text-xs font-semibold text-white"><span aria-hidden="true">🇮🇳</span> Made in India <span aria-hidden="true" className="text-orange-400">•</span></p>
                  </div>

                  <p className="text-sm font-semibold text-neutral-400 text-center mb-4 leading-snug">
                    Sign up to see photos from your friends.
                  </p>
                  {policyAgreement}
                  {googleButton}

                  {error && (
                    <div className="w-full bg-red-50 border border-red-200 text-red-800 text-xs p-2.5 rounded-sm mb-3 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                      <span>{error}</span>
                    </div>
                  )}

                  {successMsg && (
                    <div className="w-full bg-green-50 border border-green-200 text-green-800 text-xs p-2.5 rounded-sm mb-3 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-green-400" />
                      <span>{successMsg}</span>
                    </div>
                  )}

                  <form onSubmit={handleSignup} className="w-full space-y-2">
                    {/* Mobile or Email */}
                    <div className="relative">
                      <input
                        type="email"
                        placeholder="Email address"
                        aria-label="Email address"
                        autoComplete="email"
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        className="w-full bg-white border border-neutral-300 text-base text-neutral-900 px-3 py-3 rounded-lg outline-none focus:border-neutral-500 placeholder:text-neutral-500"
                      />
                      {isIdentifierValid && (
                        <CheckCircle2 className="w-4 h-4 text-green-500 absolute right-2.5 top-1/2 -translate-y-1/2" />
                      )}
                    </div>

                    {/* Password */}
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        placeholder="Password (at least 12 characters)"
                        aria-label="Password (at least 12 characters)"
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full bg-white border border-neutral-300 text-base text-neutral-900 pl-3 pr-14 py-3 rounded-lg outline-none focus:border-neutral-500 placeholder:text-neutral-500"
                      />
                      {password.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-neutral-400 hover:text-white"
                        >
                          {showPassword ? 'Hide' : 'Show'}
                        </button>
                      )}
                    </div>

                    {/* Full Name */}
                    <div className="relative">
                      <input
                        type="text"
                        placeholder="Full name"
                        aria-label="Full name"
                        autoComplete="name"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="w-full bg-white border border-neutral-300 text-base text-neutral-900 px-3 py-3 rounded-lg outline-none focus:border-neutral-500 placeholder:text-neutral-500"
                      />
                    </div>

                    {/* Username with Real-time Unique Availability Checker */}
                    <div className="relative">
                      <input
                        type="text"
                        placeholder="Username"
                        aria-label="Username"
                        value={username}
                        onChange={(e) => {
                          setUsername(e.target.value.toLowerCase());
                          setUsernameStatus({ checking: false, available: null });
                        }}
                        autoCapitalize="none"
                        autoComplete="username"
                        spellCheck={false}
                        className={`w-full bg-white border text-base text-neutral-900 pl-3 pr-8 py-3 rounded-lg outline-none placeholder:text-neutral-500 transition-colors ${
                          usernameStatus.available === true
                            ? 'border-green-600 focus:border-green-500'
                            : usernameStatus.available === false
                            ? 'border-red-600 focus:border-red-500'
                            : 'border-[#262626] focus:border-neutral-500'
                        }`}
                      />
                      <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
                        {usernameStatus.checking ? (
                          <Loader2 className="w-4 h-4 text-neutral-400 animate-spin" />
                        ) : usernameStatus.available === true ? (
                          <CheckCircle2 className="w-4 h-4 text-green-500" />
                        ) : usernameStatus.available === false ? (
                          <XCircle className="w-4 h-4 text-red-500" />
                        ) : null}
                      </div>
                    </div>

                    {/* Availability Status Message */}
                    {usernameStatus.message && (
                      <p
                        className={`text-[11px] font-medium px-1 ${
                          usernameStatus.available === true ? 'text-green-800' : 'text-red-800'
                        }`}
                      >
                        {usernameStatus.message}
                      </p>
                    )}

                    {/* Submit Button */}
                    <button
                      type="submit"
                      disabled={
                        loading ||
                        !acceptedRules ||
                        !identifier.trim() ||
                        !password ||
                        password.length < 12 ||
                        !username.trim() ||
                        usernameStatus.checking ||
                        usernameStatus.available === false
                      }
                      className="w-full min-h-11 py-2 pg-auth-primary disabled:opacity-40 text-white text-sm font-semibold rounded-lg transition-colors mt-2"
                    >
                      {loading ? 'Creating account...' : 'Sign up'}
                    </button>
                  </form>
                </>
              )}

              {/* MODE 3: FORGOT PASSWORD / TROUBLE LOGGING IN */}
              {mode === 'forgot' && (
                <>
                  {/* Instagram Lock Icon Outline */}
                  <div className="w-24 h-24 rounded-full border-2 border-white flex items-center justify-center mb-4">
                    <Lock className="w-10 h-10 stroke-[1.4] text-white" />
                  </div>

                  <h2 className="text-base font-bold text-white mb-2">Trouble logging in?</h2>
                  <p className="text-xs text-neutral-400 text-center mb-4 leading-relaxed">
                    {recoveryReady
                      ? 'Choose a new password below.'
                      : 'Enter the email you signed up with. Use only the newest link and never share it with anyone.'}
                  </p>

                  {error && (
                    <div className="w-full bg-red-50 border border-red-200 text-red-800 text-xs p-2.5 rounded-sm mb-3 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                      <span>{error}</span>
                    </div>
                  )}

                  {successMsg && (
                    <div className="w-full bg-green-50 border border-green-200 text-green-800 text-xs p-2.5 rounded-sm mb-3 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-green-400" />
                      <span>{successMsg}</span>
                    </div>
                  )}

                  {!recoveryReady && invalidRecoveryLink && !resetSent && (
                    <p role="alert" className="mb-3 text-sm text-amber-800">This reset link is invalid or expired. Request a new one below.</p>
                  )}
                  {!recoveryReady ? (
                    <form onSubmit={handleResetRequest} className="w-full space-y-3">
                      <input
                        type="email"
                        aria-label="Registered email address"
                        required
                        autoComplete="email"
                        placeholder="Registered email address"
                        value={resetIdentifier}
                        onChange={(e) => { setResetIdentifier(e.target.value); setResetSent(false); setSuccessMsg(''); setError(''); }}
                        className="w-full bg-white border border-neutral-300 text-base text-neutral-900 px-3 py-3 rounded-lg outline-none focus:border-neutral-500 placeholder:text-neutral-500"
                      />

                      <button
                        type="submit"
                        disabled={loading || secondsUntilResend > 0 || !resetIdentifier.trim()}
                        className="w-full min-h-11 py-2 pg-auth-primary disabled:opacity-40 text-white text-sm font-semibold rounded-lg transition-colors"
                      >
                        {loading ? 'Sending link...' : secondsUntilResend > 0 ? `Resend in ${secondsUntilResend}s` : resetSent ? 'Resend reset link' : 'Send reset link'}
                      </button>
                    </form>
                  ) : (
                    /* Inline Instant Password Reset Form */
                    <form onSubmit={handleUpdatePassword} className="w-full space-y-2.5 mt-1 border-t border-[#262626] pt-3">
                      <p className="text-xs font-semibold text-[#0095f6] flex items-center gap-1.5">
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>Enter New Password:</span>
                      </p>

                      <div className="relative">
                        <input
                          type={showNewPassword ? 'text' : 'password'}
                          placeholder="New password (at least 12 characters)"
                          aria-label="New password"
                          autoComplete="new-password"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          className="w-full bg-white border border-neutral-300 text-base text-neutral-900 px-3 py-3 rounded-lg outline-none focus:border-neutral-500"
                        />
                        <button
                          type="button"
                          aria-label={showNewPassword ? "Hide new password" : "Show new password"}
                          onClick={() => setShowNewPassword(!showNewPassword)}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-white"
                        >
                          {showNewPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>

                      <input
                        type="password"
                        placeholder="Confirm New Password"
                        aria-label="Confirm new password"
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        className="w-full bg-white border border-neutral-300 text-base text-neutral-900 px-3 py-3 rounded-lg outline-none focus:border-neutral-500"
                      />

                      <button
                        type="submit"
                        disabled={loading || !newPassword || newPassword !== confirmPassword || newPassword.length < 12}
                        className="pg-auth-primary w-full py-2 bg-neutral-700 hover:opacity-90 disabled:opacity-40 text-white text-xs font-bold rounded-lg transition-all"
                      >
                        {loading ? 'Updating Password...' : 'Save Password & Log in'}
                      </button>
                    </form>
                  )}

                  {/* OR Divider */}
                  <div className="w-full flex items-center my-4">
                    <div className="flex-1 h-[1px] bg-[#262626]" />
                    <span className="px-4 text-[12px] font-semibold text-neutral-500">OR</span>
                    <div className="flex-1 h-[1px] bg-[#262626]" />
                  </div>

                  {/* Create New Account Link */}
                  <button
                    type="button"
                    onClick={() => switchMode('signup')}
                    className="text-xs font-semibold text-white hover:text-neutral-300 transition-colors"
                  >
                    Create new account
                  </button>
                </>
              )}
            </div>

            {/* Bottom Sub-Card (Toggles between modes) */}
            <div className="bg-white border border-neutral-200 rounded-xl py-5 text-center text-sm text-neutral-700">
              {mode === 'login' && (
                <p>
                  Don&apos;t have an account?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('signup')}
                    className="font-semibold text-sky-700 hover:underline"
                  >
                    Sign up
                  </button>
                </p>
              )}

              {mode === 'signup' && (
                <p>
                  Have an account?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="font-semibold text-[#0095f6] hover:underline"
                  >
                    Log in
                  </button>
                </p>
              )}

              {mode === 'forgot' && (
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="font-semibold text-neutral-300 hover:text-white flex items-center justify-center gap-1.5 mx-auto"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to login</span>
                </button>
              )}
            </div>

          </div>
        </div>
      </div>

      <InstallApp />
      <footer className="w-full max-w-4xl pt-8 pb-4 text-[11px] text-neutral-500 flex flex-col items-center gap-3">
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5">
          <Link href="/about" className="hover:underline">About</Link>
          <Link href="/privacy" className="hover:underline">Privacy</Link>
          <Link href="/terms" className="hover:underline">Terms</Link>
        </div>

        <div className="flex items-center gap-4 text-neutral-500">
          <span>© {new Date().getFullYear()} Photogram</span>
        </div>
      </footer>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-black flex flex-col items-center justify-center text-white select-none">
          <h1 className="text-3xl font-bold tracking-tight mb-4">Photogram</h1>
          <div className="w-5 h-5 border-2 border-neutral-700 border-t-white rounded-full animate-spin" />
        </div>
      }
    >
      <LoginFormContent />
    </Suspense>
  );
}
