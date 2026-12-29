import type { MetadataRoute } from 'next';

import { publicShareIndex } from '@/lib/publicShareServer';
import { indexableInformationPaths } from '@/lib/publicRoutes';
export const dynamic='force-dynamic';
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base=indexableInformationPaths.map(path => ({
    url: 'https://photogramweb.online' + path,
  }));
  const published=await publicShareIndex();
  return [...base,...published.map(p=>({url:'https://photogramweb.online/public/'+p.kind+'/'+p.slug}))];
}
