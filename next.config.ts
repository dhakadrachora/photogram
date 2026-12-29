import type { NextConfig } from 'next';
import path from 'path';

const nextConfig: NextConfig = {
  outputFileTracingRoot: path.join(__dirname),
  poweredByHeader: false,
  async headers() {
    return [{ source: '/:path*', headers: [
      {key:'Content-Security-Policy',value:"frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'"},
      {key:'X-Content-Type-Options',value:'nosniff'},
      {key:'X-Frame-Options',value:'DENY'},
      {key:'Strict-Transport-Security',value:'max-age=31536000'},
      {key:'Referrer-Policy',value:'strict-origin-when-cross-origin'},
      {key:'Permissions-Policy',value:'payment=(), usb=(), geolocation=(), microphone=(), display-capture=()'},
    ] },{source:'/public/:path*',headers:[{key:'Cache-Control',value:'no-store, max-age=0'},{key:'Referrer-Policy',value:'no-referrer'}]},{source:'/sitemap.xml',headers:[{key:'Cache-Control',value:'no-store, max-age=0'}]}];
  },
  reactStrictMode: true,
  env: { NEXT_PUBLIC_PHOTOGRAM_BUILD: process.env.VERCEL_DEPLOYMENT_ID || process.env.VERCEL_GIT_COMMIT_SHA || "local" },
  async redirects() {
    return [
      { source: '/reels/:path*', destination: '/', permanent: true },
      { source: '/daily-photo', destination: '/', permanent: true },
      { source: '/instagram-alternative', destination: '/battle-guide', permanent: true },
      { source: '/kota-photo', destination: '/photo-challenge-ideas', permanent: true },
    ];
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'images.unsplash.com' },
      { protocol: 'https', hostname: 'api.dicebear.com' },
      { protocol: 'https', hostname: 'res.cloudinary.com' },
      { protocol: 'https', hostname: 'lh3.googleusercontent.com' },
      { protocol: 'https', hostname: 'picsum.photos' },
      { protocol: 'https', hostname: '**.supabase.co' },
    ],
  },
};

export default nextConfig;
