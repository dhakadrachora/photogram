import type { Metadata, Viewport } from 'next';
import './globals.css';
import Providers from './providers';
import SiteIdentitySchema from '@/components/layout/SiteIdentitySchema';
import VisitorAnalytics from '@/components/layout/VisitorAnalytics';

export const metadata: Metadata = {
  metadataBase: new URL('https://photogramweb.online'),
  title: {
    default: 'Photogram App | Play 1v1 Photo Battles Online',
    template: '%s | Photogram',
  },
  description: 'Challenge a friend to a free 24-hour photo battle on Photogram. Pick your profile photo, invite a friend and see how members vote. Play in your browser.',
  alternates: { canonical: '/' },
  openGraph: { title: 'Photogram App | Play 1v1 Photo Battles Online', description: 'Upload your real DP, challenge friends in 24-hour 1v1 Battles and vote in your browser.', url: '/', siteName: 'Photogram', type: 'website', images: [{ url: '/app-logo.png', width: 512, height: 512, alt: 'Photogram app icon' }] },
  twitter: { card: 'summary_large_image', title: 'Photogram App | Play 1v1 Photo Battles Online', description: 'Challenge friends in 24-hour real profile-photo Battles.', images: ['/app-logo.png'] },
  applicationName: 'Photogram',
  authors: [{ name: 'Photogram Team', url: 'https://photogramweb.online' }],
  generator: 'Next.js',
  keywords: [
    'Photogram',
    'photogramweb.online',
    'DP photo battle',
    'profile photo battle',
    'direct chat',
    'online photo battle voting',
    '1v1 photo contest',
    '24 hour photo contest',
  ],
  creator: 'DhakadRaChora',
  publisher: 'Photogram',
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '32x32' },
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [
      { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
    shortcut: '/favicon.ico',
  },
  verification: {
    google: 'google479d07a73cf8816c',
  },
  // Ownership verification only; this does not load or display advertising.
  other: { 'google-adsense-account': 'ca-pub-2229349785904510' },
  manifest: '/manifest.json',
};

export const viewport: Viewport = {
  themeColor: '#ffffff',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="light" suppressHydrationWarning>
      <head>
        {/* Open the Supabase connection while HTML and the app shell are loading. */}
        <link rel="preconnect" href={process.env.NEXT_PUBLIC_SUPABASE_URL || "https://negjfiphkawgzoyyrqog.supabase.co"} crossOrigin="anonymous" />
        <link rel="dns-prefetch" href={process.env.NEXT_PUBLIC_SUPABASE_URL || "https://negjfiphkawgzoyyrqog.supabase.co"} />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              // Android may keep a desktop-sized viewport across a sign-in navigation.
              // Check again once Next's viewport tag is parsed and on history restoration.
              function fitPhoneViewport() {
                try {
                  var width = Math.round(screen.width);
                  var phone = width >= 280 && width <= 600 && screen.height > width
                    && (/Android|iPhone|iPod/i.test(navigator.userAgent) || navigator.maxTouchPoints > 0);
                  if (window.visualViewport && window.visualViewport.scale > 1.05) return;
                  if (!phone || window.innerWidth <= width * 1.35) {
                    var previous = document.querySelector('meta[name="viewport"][data-pg-fit]');
                    if (previous && screen.width > screen.height) {
                      previous.content = 'width=device-width, initial-scale=1, viewport-fit=cover';
                      previous.removeAttribute('data-pg-fit');
                    }
                    return;
                  }
                  var vp = document.querySelector('meta[name="viewport"]');
                  if (!vp) return;
                  var content = 'width=' + width + ', initial-scale=1, viewport-fit=cover';
                  if (vp.content !== content) {
                    vp.setAttribute('data-pg-fit', '1');
                    vp.content = content;
                  }
                } catch (_) {}
              }
              var pendingFit;
              function schedulePhoneFit() {
                clearTimeout(pendingFit);
                pendingFit = setTimeout(fitPhoneViewport, 120);
              }
              window.addEventListener('orientationchange', schedulePhoneFit);
              window.addEventListener('resize', schedulePhoneFit);
              fitPhoneViewport();
              if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', fitPhoneViewport, { once: true });
              }
              window.addEventListener('pageshow', fitPhoneViewport);
              // The installed app opens the member experience, not the public website.
              // Keep server HTML identical for normal browsers and search engines.
              try {
                var socialBrowser = /(?:FBAN|FBAV|FB_IAB|Instagram)[\\/; ]/i.test(navigator.userAgent);
                if (socialBrowser) document.documentElement.setAttribute('data-pg-social-browser', '1');
                var appLaunch = socialBrowser || new URLSearchParams(location.search).get('launch') === 'app'
                  || (window.matchMedia && window.matchMedia('(display-mode: standalone), (display-mode: minimal-ui)').matches)
                  || navigator.standalone === true
                  || document.referrer === 'android-app://online.photogramweb.twa'
                  || document.referrer.startsWith('android-app://online.photogramweb.twa/');
                if (appLaunch) document.documentElement.setAttribute('data-pg-app-launch', '1');
              } catch (_) {}

              // Non-authorizing UI hint only; Supabase still validates the session.
              // Set before the first paint so returning members never see the sign-up page flash.
              try {
                var returning = /(?:^|;\\s*)photogram_session=([^;]+)/.test(document.cookie);
                if (!returning) {
                  var storageKey = "sb-negjfiphkawgzoyyrqog-auth-token";
                  returning = localStorage.getItem(storageKey) !== null;
                }
                if (returning) document.documentElement.setAttribute('data-pg-returning', '1');
              } catch (_) {}
              window.addEventListener('beforeinstallprompt', function(event) {
                event.preventDefault();
                window.photogramInstall = event;
              });
              window.addEventListener('appinstalled', function() {
                delete window.photogramInstall;
                window.photogramInstalled = true;
              });
            `,
          }}
        />
      </head>
      <body className="bg-white text-neutral-900 antialiased selection:bg-sky-100 selection:text-sky-950">
        <SiteIdentitySchema />
        <Providers>{children}</Providers>
        <VisitorAnalytics />
      </body>
    </html>
  );
}
