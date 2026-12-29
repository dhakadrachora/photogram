'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import PhotogramMark from '@/components/layout/PhotogramMark';
import { supabase } from '@/lib/supabase';
import { safeAuthReturnPath } from '@/lib/authReturnPath';
import { rememberGoogleReturn, clearGoogleReturn } from '@/lib/googleSignInReturn';

export function GoogleSignIn({ destination }: { destination?: string }) {
  const [busy, setBusy] = useState(false);
  const [embedded, setEmbedded] = useState(false);
  const [error, setError] = useState('');
  const started = useRef(false);

  useEffect(() => {
    setEmbedded(document.documentElement.getAttribute('data-pg-social-browser') === '1');
    const query = new URLSearchParams(window.location.search);
    const fragment = new URLSearchParams(window.location.hash.slice(1));
    // This screen mounts only after session restoration. Any remaining callback
    // parameters indicate an incomplete, expired or old-flow sign-in.
    const failedCallback = query.has('code') || fragment.has('access_token') || fragment.has('refresh_token');
    if (failedCallback || query.has('error') || query.has('error_code') || fragment.has('error') || fragment.has('error_code')) {
      clearGoogleReturn();
      setError('Google sign-in was not completed. Please try again.');
      // Do not display or retain the provider's error details in the URL.
      for (const key of ['error', 'error_code', 'error_description', 'code', 'sb_flow_id']) query.delete(key);
      window.history.replaceState(null, '', window.location.pathname + (query.size ? '?' + query.toString() : '') + (failedCallback || fragment.has('error') || fragment.has('error_code') ? '' : window.location.hash));
    }
    const reset = () => { started.current = false; setBusy(false); };
    window.addEventListener('pageshow', reset);
    return () => window.removeEventListener('pageshow', reset);
  }, []);

  async function continueGoogle() {
    if (started.current || embedded) return;
    started.current = true;
    setBusy(true);
    setError('');
    const requested = destination ?? (window.location.pathname + window.location.search + window.location.hash);
    const safeDestination = safeAuthReturnPath(requested);
    // Deployment aliases may fall back to the canonical Supabase Site URL.
    // Start Google OAuth on the canonical host so PKCE verifier and the
    // requested destination are stored on the same origin as the callback.
    if (window.location.hostname.endsWith('.vercel.app') || window.location.hostname === 'www.photogramweb.online') {
      const canonical = new URL('/login', 'https://photogramweb.online');
      if (safeDestination !== '/') canonical.searchParams.set('next', safeDestination);
      window.location.assign(canonical.href);
      return;
    }
    rememberGoogleReturn(safeDestination);
    try {
      // Use the production homepage callback already registered for Photogram.
      // Deep links are restored in this tab only after a real session loads.
      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: new URL('/', window.location.origin).href, queryParams: { prompt: 'select_account' } },
      });
      if (authError) throw authError;
    } catch {
      clearGoogleReturn();
      started.current = false;
      setBusy(false);
      setError('Could not open Google sign-in. Check your connection and try again.');
    }
  }

  return (
    <main className="pg-auth-screen flex min-h-dvh flex-col items-center justify-center px-5 py-10 text-neutral-950">
      <div className="pg-auth-card flex w-full max-w-[420px] flex-col items-center p-6 text-center sm:p-9">
        <PhotogramMark size={78} />
        <h1 className="mt-6 text-[38px] font-extrabold tracking-[-0.065em]">Photogram</h1>
        <p className="mt-2 text-sm text-neutral-600">Sign in to play 24-hour 1v1 DP Battles.</p>

        {embedded ? (
          <p role="status" className="mt-8 rounded-xl border border-neutral-200 p-4 text-sm text-neutral-700">
            Open Photogram in Chrome or Safari using this app’s browser menu to continue securely with Google.
          </p>
        ) : (
          <button type="button" onClick={() => void continueGoogle()} disabled={busy}
            className="mt-8 flex min-h-[52px] w-full items-center justify-center gap-3 rounded-xl border border-neutral-300 bg-white px-5 text-sm font-semibold text-neutral-900 shadow-sm transition hover:border-neutral-500 hover:bg-neutral-50 disabled:cursor-wait disabled:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-neutral-900">
            {busy ? <Loader2 className="size-5 animate-spin" aria-hidden="true" /> : (
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 48 48">
                <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.7-.4-4H24v7.6h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.5c3.8-3.5 6.2-8.6 6.2-14.9Z"/>
                <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9L31 34c-1.8 1.2-4.2 1.9-7 1.9-5.3 0-9.8-3.6-11.4-8.4H5.9v5.3A20 20 0 0 0 24 44Z"/>
                <path fill="#FBBC05" d="M12.6 27.5a12 12 0 0 1 0-7V15.2H5.9a20 20 0 0 0 0 17.6l6.7-5.3Z"/>
                <path fill="#EA4335" d="M24 12.1c3 0 5.7 1 7.8 3l5.8-5.8A19.4 19.4 0 0 0 24 4 20 20 0 0 0 5.9 15.2l6.7 5.3c1.6-4.8 6.1-8.4 11.4-8.4Z"/>
              </svg>
            )}
            {busy ? 'Opening Google…' : 'Continue with Google'}
          </button>
        )}
        {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}
        <p className="mt-5 max-w-xs text-xs leading-relaxed text-neutral-500">
          By continuing, you agree to our <Link href="/terms" target="_blank" rel="noopener noreferrer" className="font-medium text-neutral-800 underline underline-offset-2">Terms</Link> and <Link href="/privacy" target="_blank" rel="noopener noreferrer" className="font-medium text-neutral-800 underline underline-offset-2">Privacy Policy</Link>.
        </p>
        <Link href="/report" className="mt-7 text-xs font-medium text-neutral-700 underline underline-offset-2">Need help?</Link>
      </div>
    </main>
  );
}
