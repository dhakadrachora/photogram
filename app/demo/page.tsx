import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DEMO_ENABLED } from '@/lib/demo-mode';
import DemoGallery from './DemoGallery';

export const metadata: Metadata = {
  title: 'Demo Gallery',
  description: 'An isolated Photogram preview with fictional sample profiles and interactions.',
  alternates: { canonical: '/demo' },
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
};

export default function DemoPage() {
  if (!DEMO_ENABLED) notFound();
  return <DemoGallery />;
}
