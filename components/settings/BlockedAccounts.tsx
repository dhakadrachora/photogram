'use client';

import { useEffect, useRef, useState } from 'react';
import { usePosts } from '@/context/PostsContext';
import { canModerate, listBlockedUsers, updateUserBlock } from '@/lib/moderation';
import Link from 'next/link';

export function BlockedAccounts({ viewer }: { viewer: string }) {
  return viewer ? <BlockedAccountsForViewer key={viewer} /> : null;
}

function BlockedAccountsForViewer() {
  const { refreshPosts } = usePosts();
  const [rows, setRows] = useState<{ id: string; username: string }[] | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [moderator, setModerator] = useState(false);
  const locked = useRef(false);

  useEffect(() => {
    let active = true;
    listBlockedUsers().then(users => { if (active) setRows(users); }).catch(() => {
      if (active) setError('Could not load blocked accounts. Reopen this tab to try again.');
    });
    canModerate().then(allowed => { if (active) setModerator(allowed); }).catch(() => {});
    return () => { active = false; };
  }, []);

  async function unblock(id: string) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await updateUserBlock(id, false);
      setRows(previous => previous?.filter(row => row.id !== id) ?? null);
      setPending(null);
      setNotice('Account unblocked.');
      refreshPosts();
    } catch {
      setError('The account could not be unblocked. Please try again.');
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  return (
    <section className="space-y-3 rounded-2xl border border-neutral-800 bg-neutral-900 p-4 text-white">
      <h4 className="font-semibold">Blocked accounts</h4>
      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
      {notice && <p role="status" className="text-sm text-emerald-200">{notice}</p>}
      {rows === null && !error && <p role="status" className="text-sm text-neutral-300">Loading…</p>}
      {rows?.length === 0 && <p className="text-sm text-neutral-300">No blocked accounts.</p>}
      <ul className="space-y-3">
        {rows?.map(row => <li key={row.id} className="flex flex-wrap items-center justify-between gap-2">
          <span className="min-w-0 break-all text-sm">@{row.username}</span>
          {pending === row.id ? <div className="flex gap-2">
            <button type="button" disabled={busy} className="rounded border border-neutral-600 px-2 py-1 text-xs"
              onClick={() => setPending(null)}>Cancel</button>
            <button type="button" disabled={busy} className="rounded bg-sky-800 px-2 py-1 text-xs"
              onClick={() => void unblock(row.id)}>{busy ? 'Saving…' : 'Confirm unblock'}</button>
          </div> :
            <button type="button" disabled={busy} className="rounded border border-neutral-600 px-2 py-1 text-xs"
              onClick={() => { setPending(row.id); setNotice(''); setError(''); }}>Unblock</button>}
        </li>)}
      </ul>
      {moderator && <Link className="inline-block text-sm text-sky-300 underline" href="/moderation">Open moderation queue</Link>}
    </section>
  );
}
