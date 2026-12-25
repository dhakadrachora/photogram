import type { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  return ['/', '/about', '/help', '/privacy', '/terms', '/instagram-alternative', '/kota-photo', '/invite', '/battle', '/photo-challenge-ideas'].map(path => ({
    url: 'https://photogramweb.online' + path,
  }));
}
