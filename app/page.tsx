'use client';

import dynamic from 'next/dynamic';
import { FeedSkeleton } from '@/components/feed/FeedSkeleton';

// AppLayout only mounts this route child for a restored member. PublicHome
// remains server-rendered while the authenticated feed chunk stays on demand.
const MemberHome = dynamic(() => import('@/components/feed/MemberHome'), {
  ssr: false,
  loading: () => <section className="pg-page-frame pb-6 pt-3 md:py-8" aria-label="Loading photo feed"><FeedSkeleton /></section>,
});

export default function HomePage() { return <MemberHome />; }
