'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import BackgroundPushControls, { WEB_PUSH_OWNER } from './BackgroundPushControls';
import { Megaphone, X } from 'lucide-react';

type Notice = { id: string; title: string; body: string; publishedAt: string };
const SEEN = 'pg-announcement-seen-v1';
const NOTIFIED = 'pg-announcement-notified-v1';
function read(key: string) { try { return localStorage.getItem(key) || ''; } catch { return ''; } }
function write(key: string, value: string) { try { localStorage.setItem(key, value); } catch {} }
export default function AnnouncementAlerts({ showPushPrompt = false }: { showPushPrompt?: boolean }) {
  const [latest, setLatest] = useState<Notice | null>(null);
  const [seen, setSeen] = useState('');
  useEffect(() => {
    setSeen(read(SEEN));
    const supported = 'Notification' in window && 'serviceWorker' in navigator;
    let active = true, busy = false;
    const refresh = async () => {
      if (busy || document.hidden) return;
      busy = true;
      try {
        const res = await fetch('/api/announcements', { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        const notice: Notice | undefined = Array.isArray(data.items) ? data.items[0] : undefined;
        if (!active || !notice || typeof notice.id !== 'string' || typeof notice.title !== 'string' || typeof notice.body !== 'string') return;
        setLatest(notice);
        setSeen(read(SEEN));
        if (supported && Notification.permission === 'granted' && read(NOTIFIED) !== notice.id) {
          const registration = await navigator.serviceWorker.getRegistration();
          const background = read(WEB_PUSH_OWNER) && await registration?.pushManager?.getSubscription();
          if (active && registration?.active && !background && read(NOTIFIED) !== notice.id) {
            await registration.showNotification(notice.title, { body: notice.body, icon: '/icon-192.png', badge: '/icon-192.png', tag: 'pg-announcement-' + notice.id, data: { url: '/announcements' } });
            write(NOTIFIED, notice.id);
          }
        }
      } catch { /* Keep the in-app notice available on the next successful poll. */ }
      finally { busy = false; }
    };
    void refresh();
    const timer = window.setInterval(refresh, 60000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', refresh); };
  }, []);
  function markRead() { if (latest) { write(SEEN, latest.id); setSeen(latest.id); } }
  return <div className="pg-home-notices mx-auto max-w-xl space-y-2 px-3 pt-2 empty:hidden">
    {showPushPrompt && <BackgroundPushControls mode="prompt" />}
    {latest && latest.id !== seen && <section className="flex items-start gap-3 rounded-xl border border-sky-200 bg-sky-50 p-3 text-neutral-900">
      <Megaphone className="size-5 shrink-0 text-sky-700" />
      <div className="min-w-0 flex-1"><p className="text-xs font-semibold text-sky-700">Official Photogram announcement</p><h2 className="text-sm font-semibold">{latest.title}</h2><p className="line-clamp-2 text-sm">{latest.body}</p><Link onClick={markRead} href="/announcements" className="text-xs font-semibold text-sky-700 underline">View announcements</Link></div>
      <button type="button" aria-label="Dismiss announcement" onClick={markRead} className="p-1"><X className="size-4" /></button>
    </section>}
  </div>;
}
