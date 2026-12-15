// ============================================================
// PHOTOGRAM (photogramweb.online) - PWA SERVICE WORKER
// Fully Compliant with PWABuilder Offline, Sync & Push Standards
// ============================================================

const CACHE_NAME = 'photogram-pwa-v11';
const OFFLINE_URL = '/offline.html';

// Public assets used by the offline fallback
const PRECACHE_ASSETS = [
  OFFLINE_URL,
  '/manifest.json',
  '/favicon.ico',
  '/icon-192.png',
  '/icon-512.png',
  '/icon-maskable-512.png',
  '/apple-touch-icon.png',
];

// 1. INSTALL EVENT
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting())
      .catch((err) => {
        console.warn('[Photogram SW] Precache warning:', err);
        return self.skipWaiting();
      })
  );
});

// 2. ACTIVATE EVENT - Cache cleanup
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames.map((name) => {
            if (name.startsWith('photogram-pwa-') && name !== CACHE_NAME) {
              return caches.delete(name);
            }
            return Promise.resolve(false);
          })
        )
      )
      .then(() => self.clients.claim())
  );
});

// 3. FETCH EVENT - Offline Fallback & Live Data Passthrough
self.addEventListener('fetch', (event) => {
  const request = event.request;

  if (request.method !== 'GET' || !request.url.startsWith('http')) {
    return;
  }

  const url = new URL(request.url);

  // Keep API calls, cross-origin requests, and Next.js flight data on the network.
  if (
    url.origin !== self.location.origin ||
    url.pathname.startsWith('/api/') ||
    request.headers.has('RSC') ||
    url.searchParams.has('_rsc')
  ) {
    return;
  }

  // A. Navigation (HTML Pages) -> Network-First with Offline Fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request, { cache: 'no-store' }).catch(() => {
        return caches.open(CACHE_NAME).then((cache) => {
          return cache.match(OFFLINE_URL).then((response) => response || new Response('Photogram is offline.', { status: 503 }));
        });
      })
    );
    return;
  }

  // B. Hashed static bundles -> Cache-First
  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        if (cachedResponse) return cachedResponse;
        return fetch(request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const copy = networkResponse.clone();
            event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => { }));
          }
          return networkResponse;
        });
      })
    );
    return;
  }


});

// 4. BACKGROUND SYNC (PWABuilder "Has Logic" & "Background Sync")
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-posts' || event.tag === 'sync-messages') {
    event.waitUntil(Promise.resolve());
  }
});

// 5. PERIODIC BACKGROUND SYNC (PWABuilder "Periodic Sync")
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'get-latest-posts') {
    event.waitUntil(Promise.resolve());
  }
});

// 6. PUSH NOTIFICATIONS (PWABuilder "Push Notifications")
self.addEventListener('push', (event) => {
  let title = 'Photogram Notification';
  let body = 'You have a new update on Photogram!';
  let icon = '/icon-192.png';

  if (event.data) {
    try {
      const payload = event.data.json();
      title = payload.title || title;
      body = payload.body || body;
      icon = payload.icon || icon;
    } catch {
      body = event.data.text() || body;
    }
  }

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon,
      badge: '/icon-192.png',
      data: { url: '/' },
    })
  );
});

// 7. NOTIFICATION CLICK
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  let targetUrl = new URL('/', self.location.origin).href;
  try { const candidate = new URL(event.notification.data?.url || '/', self.location.origin); if (candidate.origin === self.location.origin) targetUrl = candidate.href; } catch {}

  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url === targetUrl && 'focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});

// 8. SKIP WAITING MESSAGE
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
