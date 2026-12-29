'use client';

import dynamic from 'next/dynamic';
import { FeedSkeleton } from '@/components/feed/FeedSkeleton';

// AppLayout only mounts this route child after a real session is restored;
// signed-out visitors see the Google sign-in screen instead.
const MemberHome = dynamic(() => import('@/components/feed/MemberHome'), {
  ssr: false,
  loading: () => <section className="pg-page-frame pb-6 pt-3 md:py-8" aria-label="Loading Battle Arena"><FeedSkeleton /></section>,
});

export default function HomePage() { return <MemberHome />; }
