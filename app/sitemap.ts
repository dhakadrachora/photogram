import type { MetadataRoute } from 'next';

import { publicShareIndex } from '@/lib/publicShareServer';
export const dynamic='force-dynamic';
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base=['/', '/about', '/help', '/privacy', '/terms', '/instagram-alternative', '/kota-photo', '/invite', '/battle', '/photo-challenge-ideas'].map(path => ({
    url: 'https://photogramweb.online' + path,
  }));
  const published=await publicShareIndex();
  return [...base,...published.map(p=>({url:'https://photogramweb.online/public/'+p.kind+'/'+p.slug}))];
}
