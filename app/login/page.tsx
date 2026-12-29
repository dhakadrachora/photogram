'use client';

import { Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { safeAuthReturnPath } from '@/lib/authReturnPath';
import { GoogleSignIn } from '@/components/auth/GoogleSignIn';
import PhotogramMark from '@/components/layout/PhotogramMark';

function Loading() {
  return <div className="pg-loading-screen" role="status" aria-label="Opening Photogram"><PhotogramMark size={60} /><span className="pg-loading-spinner" aria-hidden="true" /><span>Opening Photogram…</span></div>;
}

function LoginContent() {
  const router = useRouter();
  const params = useSearchParams();
  const { user, isLoading } = useAuth();
  const returnTo = safeAuthReturnPath(params.get('next'));
  useEffect(() => {
    if (user && !isLoading) router.replace(returnTo);
  }, [user, isLoading, returnTo, router]);
  if (user || isLoading) return <Loading />;
  return <GoogleSignIn destination={returnTo} />;
}

export default function LoginPage() {
  return <Suspense fallback={<Loading />}><LoginContent /></Suspense>;
}
