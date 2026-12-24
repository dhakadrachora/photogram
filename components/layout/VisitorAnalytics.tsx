'use client';

import { Analytics } from '@vercel/analytics/next';
import { anonymizePageview } from '@/lib/analyticsPrivacy';

export default function VisitorAnalytics() {
  return <Analytics beforeSend={anonymizePageview} />;
}
