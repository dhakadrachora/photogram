'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { usePosts } from '@/context/PostsContext';
import { getModerationReports, getReportReason, resolveModerationReport, safeModerationPhoto, type ModerationDecision, type ModerationReport } from '@/lib/moderation';

export default function ModerationPage() {
  const { user } = useAuth();
  const { refreshPosts } = usePosts();
  const viewer = user?.id ?? '';
  const [items, setItems] = useState<ModerationReport[]>([]);
  const [forViewer, setForViewer] = useState('');
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [busy, setBusy] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [decision, setDecision] = useState<{ report: ModerationReport; action: ModerationDecision } | null>(null);
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');
  const version = useRef(0);
  const lock = useRef(false);
  const currentViewer = useRef(viewer);
  currentViewer.current = viewer;

  const reload = useCallback(async () => {
    const latest = ++version.current;
    setItems([]);
    setForViewer('');
    setPreview(null);
    setLoadState('loading');
    if (!viewer) return;
    try {
      const reports = await getModerationReports();
      if (latest !== version.current || viewer !== currentViewer.current) return;
      setItems(reports);
      setForViewer(viewer);
      setLoadState('ready');
    } catch {
      if (latest === version.current) setLoadState('error');
    }
  }, [viewer]);

  useEffect(() => {
    setDecision(null);
    setActionError('');
    setNotice('');
    void reload();
    return () => { version.current++; };
  }, [reload]);

  async function saveDecision() {
    if (!decision || !viewer || forViewer !== viewer || lock.current) return;
    lock.current = true;
    setBusy(decision.report.id);
    setActionError('');
    setNotice('');
    try {
      await resolveModerationReport(decision.report.id, decision.action);
      if (viewer !== currentViewer.current) return;
      setDecision(null);
      setNotice(decision.action === 'hide_post' ? 'Post hidden in Photogram. The original image was not deleted.' : 'Report dismissed.');
      refreshPosts();
      await reload();
    } catch {
      if (viewer === currentViewer.current) setActionError('Decision could not be saved. Nothing was confirmed; refresh the queue before retrying.');
    } finally {
      lock.current = false;
      setBusy(null);
    }
  }

  return (
    <section className="mx-auto max-w-3xl space-y-5 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div><Link href="/settings" className="text-sm text-sky-500 underline">Settings</Link>
          <h1 className="mt-2 text-2xl font-semibold">Moderation queue</h1>
        </div>
        <button type="button" className="rounded-lg border border-neutral-600 px-3 py-2 text-sm disabled:opacity-50"
          disabled={!!busy || !viewer} onClick={() => { setDecision(null); setActionError(''); void reload(); }}>Refresh</button>
      </div>
      {notice && <p role="status" className="rounded-md bg-emerald-950 p-3 text-sm text-emerald-200">{notice}</p>}
      {actionError && <p role="alert" className="rounded-md bg-red-950 p-3 text-sm text-red-200">{actionError}</p>}
      {!viewer || loadState === 'loading' ? <p role="status">Checking moderation access…</p>
        : loadState === 'error' ? <p role="alert">The moderation queue is unavailable. A moderator account and an active service are required.</p>
        : forViewer === viewer && <>
          <p className="text-sm text-neutral-400">Shows up to 100 open reports, oldest first. Hiding a post removes it from the app, not from its image host.</p>
          {items.length === 0 && <p role="status">No open reports.</p>}
          <ul className="space-y-4">
            {items.map(report => {
              const image = report.target_type === 'post' ? safeModerationPhoto(report.target_media_url) : null;
              const isSelected = decision?.report.id === report.id;
              return (
                <li key={report.id} className="space-y-3 rounded-xl border border-neutral-800 bg-neutral-950 p-4 text-white">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <h2 className="text-base font-semibold break-all">{report.target_label || (report.target_type === 'post' ? 'Photo post' : 'Account')}</h2>
                    <time className="text-xs text-neutral-400" dateTime={report.created_at}>{new Date(report.created_at).toLocaleString()}</time>
                  </div>
                  <p className="text-sm">Reason: {getReportReason(report.reason)}</p>
                  {report.target_username && <p className="text-sm text-neutral-300">@{report.target_username}</p>}
                  {report.target_excerpt && <p className="max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-md bg-neutral-900 p-3 text-sm text-neutral-200">{report.target_excerpt}</p>}
                  <p className="break-all text-xs text-neutral-400">Target ID: {report.target_id}</p>
                  {image && <div>
                    <a href={image} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer"
                      onClick={() => setPreview(report.id)} className="text-sm text-sky-400 underline">Review reported photo (new tab)</a>
                    {preview === report.id && <p className="mt-1 text-xs text-neutral-400">Confirm the image is relevant before deciding.</p>}
                  </div>}
                  {isSelected ? (
                    <div className="flex flex-wrap items-center gap-3 border-t border-neutral-700 pt-3">
                      <span className="text-sm">{decision.action === 'hide_post' ? 'Hide this post in Photogram?' : 'Dismiss this report without hiding content?'}</span>
                      <button type="button" disabled={!!busy}
                        className="rounded-md bg-red-800 px-3 py-2 text-sm font-semibold disabled:opacity-50"
                        onClick={() => void saveDecision()}>{busy ? 'Saving…' : 'Confirm'}</button>
                      <button type="button" disabled={!!busy} className="text-sm underline disabled:opacity-50" onClick={() => setDecision(null)}>Cancel</button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-3">
                      {report.target_type === 'post' && <button type="button" disabled={!!busy}
                        className="rounded-md bg-red-900 px-3 py-2 text-sm disabled:opacity-50"
                        onClick={() => setDecision({ report, action: 'hide_post' })}>Hide post</button>}
                      <button type="button" disabled={!!busy} className="rounded-md border border-neutral-600 px-3 py-2 text-sm disabled:opacity-50"
                        onClick={() => setDecision({ report, action: 'dismiss' })}>Dismiss report</button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </>}
    </section>
  );
}
