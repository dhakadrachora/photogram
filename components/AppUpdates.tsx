'use client';

import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';

declare global {
  interface Window {
    photogramInstall?: Event & {
      prompt(): Promise<void>;
      userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
    };
    photogramInstalled?: boolean;
  }
}

export function InstallApp() {
  const [visible, show] = useState(false);
  const [guide, setGuide] = useState(false);
  useEffect(() => {
    const standalone = matchMedia('(display-mode: standalone), (display-mode: minimal-ui)');
    const sync = () => show(!window.photogramInstalled && !standalone.matches &&
      !(navigator as Navigator & { standalone?: boolean }).standalone);
    sync();
    standalone.addEventListener('change', sync);
    window.addEventListener('appinstalled', sync);
    return () => {
      standalone.removeEventListener('change', sync);
      window.removeEventListener('appinstalled', sync);
    };
  }, []);

  async function install() {
    const event = window.photogramInstall;
    if (!event) return setGuide(!guide);
    delete window.photogramInstall;
    try {
      await event.prompt();
      if ((await event.userChoice).outcome === 'accepted') show(false);
    } catch {
      setGuide(true);
    }
  }

  if (!visible) return null;
  return <div className="mx-auto my-3 w-full max-w-sm text-center">
    <button type="button" onClick={install} aria-expanded={guide}
      className="inline-flex items-center justify-center gap-2 rounded-full border border-teal-300/30 bg-teal-400/10 px-5 py-2 text-sm font-semibold text-teal-200">
      <Download size={16} aria-hidden /> Install Photogram
    </button>
    {guide && <div className="mt-3 space-y-2 rounded-xl bg-neutral-900 p-4 text-left text-sm text-neutral-200">
      <p><strong>Android</strong> · Open in Chrome → ⋮ → Add to Home screen → Install.</p>
      <p><strong>iPhone / iPad</strong> · Open in Safari → Share → Add to Home Screen → Add.</p>
      <p><strong>Desktop</strong> · Use the install icon in Chrome or Edge’s address bar if available.</p>
      <button type="button" className="font-semibold text-teal-300" onClick={() => setGuide(false)}>Close</button>
    </div>}
  </div>;
}

export function AppUpdates() {
  const [latest, setLatest] = useState('');
  const [later, defer] = useState('');
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const current = process.env.NEXT_PUBLIC_PHOTOGRAM_BUILD;
    if (!current || current === 'local') return;
    const controller = new AbortController();
    let checking = false;
    async function check() {
      if (document.hidden || checking || !navigator.onLine) return;
      checking = true;
      try {
        const response = await fetch('/api/version', { cache: 'no-store', signal: controller.signal });
        if (!response.ok) return;
        const { version } = await response.json();
        if (typeof version === 'string') {
          setOffline(false);
          setLatest(version === current ? '' : version);
        }
      } catch { /* Retry when online. */ }
      finally { checking = false; }
    }
    const initialCheck = window.setTimeout(check, 3000);
    const interval = window.setInterval(check, 300000);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('online', check);
    window.addEventListener('pageshow', check);
    return () => {
      controller.abort();
      clearTimeout(initialCheck);
      clearInterval(interval);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('online', check);
      window.removeEventListener('pageshow', check);
    };
  }, []);

  if (!latest || latest === later) return null;
  return <aside role="status" className="fixed inset-x-3 top-[max(1rem,env(safe-area-inset-top))] z-[9999] mx-auto max-w-sm rounded-2xl border border-white/20 bg-neutral-900 p-4 text-white shadow-xl">
    <strong>Photogram update available</strong>
    <p className="my-2 text-sm text-neutral-300">{offline ? 'Reconnect to update.' : 'Finish your uploads and save drafts before reloading.'}</p>
    <button className="rounded-full bg-teal-300 px-4 py-2 text-sm font-bold text-black" onClick={() => navigator.onLine ? location.reload() : setOffline(true)}>Update now</button>
    <button className="ml-4 text-sm" onClick={() => defer(latest)}>Later</button>
  </aside>;
}
