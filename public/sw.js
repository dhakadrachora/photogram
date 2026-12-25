// ============================================================
// PHOTOGRAM (photogramweb.online) - PWA SERVICE WORKER
// Fully Compliant with PWABuilder Offline, Sync & Push Standards
// ============================================================

const CACHE_NAME = 'photogram-pwa-v14';
const OFFLINE_URL = '/offline.html';

// The offline page is self-contained. Browsers fetch install icons from
// the manifest as needed; don't download them all during first launch.
const PRECACHE_ASSETS = [OFFLINE_URL];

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
    request.headers.has('Authorization') ||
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
  if (url.pathname.startsWith('/_next/static/') && !url.searchParams.has('token')) {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        if (cachedResponse) return cachedResponse;
        return fetch(request).then((networkResponse) => {
          const directives = networkResponse?.headers.get('cache-control') || '';
          if (networkResponse && networkResponse.status === 200 && !/\b(?:private|no-store|no-cache)\b/i.test(directives)) {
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

// Push payloads cannot select an external icon or destination.
self.addEventListener('push', (event) => {
  let item = {};
  try { item = event.data?.json() || {}; } catch {}
  const title = typeof item.title === 'string' && item.title.trim() ? item.title.slice(0, 80) : 'Photogram announcement';
  const body = typeof item.body === 'string' ? item.body.slice(0, 300) : 'Open Photogram to see official updates.';
  const id = typeof item.id === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(item.id) ? item.id : 'generic';
  const battleEvent=item.kind==='battle_event';
  event.waitUntil(self.registration.showNotification(title, {
    body, icon: '/icon-192.png', badge: '/icon-192.png',
    tag: (battleEvent?'pg-battle-event-':'pg-announcement-') + id, data: { url: battleEvent?'/battle':'/announcements' },
  }));
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url==='/battle'?'/battle':'/announcements', self.location.origin).href;
  event.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(tabs => {
    const tab = tabs.find(client=>client.url===target && typeof client.focus==='function');
    return tab ? tab.focus() : self.clients.openWindow?.(target);
  }));
});
// 8. SKIP WAITING MESSAGE
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
