'use client';
import { dispatchBattleEvent } from '@/lib/battleEventDispatch';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';

type Comment = {
  id: string;
  body: string;
  mine: boolean;
  created_at: string;
  author: { id: string; username: string; full_name: string };
};
const MAX = 280;
const reasons = [
  ['spam', 'Spam'], ['harassment', 'Harassment'],
  ['unsafe_content', 'Unsafe content'], ['other', 'Other'],
] as const;
const errors = new Map([
  ['Vote in this battle before commenting.', 'Vote in this battle before commenting.'],
  ['Enter a comment of 1–280 characters.', 'Enter a comment of 1–280 characters.'],
  ['Comment limit reached. Try again in a minute.', 'Comment limit reached. Try again in a minute.'],
]);

export default function BattleComments(props: { battleId: string; hasVoted: boolean; viewerId?: string }) {
  // Unmount comments and discard requests when the battle or identity changes.
  return props.hasVoted
    ? <CommentsThread key={JSON.stringify([props.battleId, props.viewerId])} battleId={props.battleId} />
    : <p className="text-sm text-neutral-400">Vote to join the battle discussion.</p>;
}

function CommentsThread({ battleId }: { battleId: string }) {
  const [rows, setRows] = useState<Comment[]>([]);
  const [body, setBody] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const [message, setMessage] = useState('');
  const [loadError, setLoadError] = useState(false);
  const [reporting, setReporting] = useState<string | null>(null);
  const [reported, setReported] = useState<string[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    supabase.rpc('photogram_battle_comments_list', { p_battle: battleId, p_limit: 20 })
      .abortSignal(controller.signal).then(({ data, error }) => {
        if (controller.signal.aborted) return;
        setRows(!error && Array.isArray(data) ? data : []);
        setLoadError(Boolean(error));
        setLoading(false);
      });
    return () => controller.abort();
  }, [battleId, version]);

  const refresh = () => {
    setLoading(true);
    setVersion((v) => v + 1);
  };
  const post = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy || !body.trim() || Array.from(body.trim()).length > MAX) return;
    setBusy(true);
    setMessage('');
    try {
      const { error } = await supabase.rpc('photogram_battle_comment_add', { p_battle: battleId, p_body: body });
      if (error) setMessage(errors.get(error.message) ?? 'Comment not posted. Please try again.');
      else {
        setBody('');
        setMessage('Comment posted.');
        void dispatchBattleEvent(battleId);
        refresh();
      }
    } catch {
      setMessage('Comment not posted. Please try again.');
    } finally {
      setBusy(false);
    }
  };
  const remove = async (id: string) => {
    if (busy || !window.confirm('Delete your comment?')) return;
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc('photogram_battle_comment_delete', { p_comment: id });
      if (!error && data === true) {
        setRows((current) => current.filter((item) => item.id !== id));
        setMessage('Comment deleted.');
        refresh();
      } else setMessage('Unable to delete that comment.');
    } catch {
      setMessage('Unable to delete that comment.');
    } finally {
      setBusy(false);
    }
  };
  const report = async (id: string, reason: string) => {
    if (busy) return;
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc('photogram_battle_comment_report', { p_comment: id, p_reason: reason });
      if (!error && data === true) {
        setReported((current) => [...current, id]);
        setReporting(null);
        setMessage('Report submitted.');
      } else setMessage('Report not submitted. This comment might already be reported or unavailable.');
    } catch {
      setMessage('Report not submitted. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="min-w-0 space-y-3 border-t border-neutral-700 pt-3" aria-label="Battle comments">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">Battle comments</h3>
        <button type="button" onClick={refresh} disabled={loading} className="text-xs underline disabled:opacity-60">Refresh comments</button>
      </div>
      {loading ? <p className="text-sm text-neutral-400">Loading comments…</p>
        : loadError ? <p className="text-sm text-neutral-300">Couldn’t load comments.</p>
          : rows.length === 0 ? <p className="text-sm text-neutral-400">No comments yet.</p>
            : <ul className="max-h-72 space-y-3 overflow-y-auto">
                {rows.map((row) => (
                  <li key={row.id} className="min-w-0 rounded-lg border border-neutral-700 p-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      {row.author.username
                        ? <Link href={'/profile/' + encodeURIComponent(row.author.username)} className="break-all font-semibold hover:underline">@{row.author.username}</Link>
                        : <span className="font-semibold">Photogram member</span>}
                      <time dateTime={row.created_at} className="text-neutral-400">{new Date(row.created_at).toLocaleString()}</time>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap break-words text-sm">{row.body}</p>
                    {row.mine ? <button type="button" disabled={busy} onClick={() => void remove(row.id)} className="mt-1 text-xs underline">Delete</button>
                      : reported.includes(row.id) ? <span className="mt-1 text-xs text-neutral-400">Reported</span>
                        : <button type="button" aria-expanded={reporting === row.id} onClick={() => setReporting(reporting === row.id ? null : row.id)} className="mt-1 text-xs underline">Report</button>}
                    {reporting === row.id && <div className="mt-2 flex flex-wrap gap-1.5">
                      {reasons.map(([value, label]) => <button type="button" key={value} disabled={busy} onClick={() => void report(row.id, value)} className="rounded border border-neutral-600 px-2 py-1 text-xs">{label}</button>)}
                    </div>}
                  </li>
                ))}
              </ul>}
      <form onSubmit={(event) => void post(event)} className="space-y-2">
        <label className="block text-xs font-medium" htmlFor={`battle-comment-${battleId}`}>Add a comment</label>
        <textarea id={`battle-comment-${battleId}`} rows={2} value={body} maxLength={MAX * 2} onChange={(e) => setBody(e.target.value)}
          className="block w-full resize-y rounded-lg border border-neutral-600 bg-neutral-900 px-2.5 py-2 text-sm text-white" />
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-neutral-400">{Array.from(body.trim()).length}/{MAX}</span>
          <button type="submit" disabled={busy || !body.trim() || Array.from(body.trim()).length > MAX} className="rounded-md bg-white px-3 py-2 text-xs font-semibold text-black disabled:opacity-50">Post comment</button>
        </div>
      </form>
      <p role="status" className="text-xs">{message}</p>
    </section>
  );
}
