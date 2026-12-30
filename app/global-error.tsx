'use client';

import { useEffect } from 'react';

export default function GlobalError({ error }: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    if (!/ChunkLoadError|Loading (?:CSS )?chunk .* failed|Failed to fetch dynamically imported module/i.test(error.name + ' ' + error.message)) return;
    if (!navigator.onLine) return;
    try {
      const key = 'photogram:chunk-retry';
      const previous = Number(sessionStorage.getItem(key) || 0);
      if (Date.now() - previous < 60000) return;
      sessionStorage.setItem(key, String(Date.now()));
      window.location.reload();
    } catch { /* Storage disabled: keep the manual reload available. */ }
  }, [error]);

  return (
    <html lang="en">
      <body style={{ margin: 0, background: '#fff', color: '#171717', fontFamily: 'system-ui, sans-serif' }}>
        <main style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', textAlign: 'center' }}>
          <div style={{ padding: 24 }} role="alert">
            <h1>Photogram couldn’t load</h1>
            <p>Check your connection and reload this page.</p>
            <button type="button" onClick={() => window.location.reload()}
              style={{ padding: '14px 22px', border: 0, borderRadius: 12, background: '#171717', color: '#fff', cursor: 'pointer', fontSize: 16 }}>
              Reload Photogram
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
