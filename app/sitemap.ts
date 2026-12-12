import type { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  return ['/', '/about', '/help', '/privacy', '/terms'].map(path => ({
    url: 'https://photogramweb.online' + path,
  }));
}
