import type { Metadata } from 'next';

const origin = 'https://photogramweb.online';
const image = { url: '/app-logo.png', width: 512, height: 512, alt: 'Photogram app icon' };

export function publicPage(path: string, title: string, description: string): Metadata {
  return {
    title,
    description,
    alternates: { canonical: origin + path },
    openGraph: { title, description, url: origin + path, siteName: 'Photogram', type: 'website', images: [image] },
    twitter: { card: 'summary_large_image', title, description, images: [image.url] },
  };
}

export function memberPage(title: string, description: string): Metadata {
  return { title, description, alternates: { canonical: null }, openGraph: null, twitter: null, robots: { index: false, follow: true, googleBot: { index: false, follow: true } } };
}
