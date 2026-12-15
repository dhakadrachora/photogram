import type { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  return ['/', '/about', '/help', '/privacy', '/terms', '/instagram-alternative', '/kota-photo', '/invite', '/daily-photo'].map(path => ({
    url: 'https://photogramweb.online' + path,
  }));
}
