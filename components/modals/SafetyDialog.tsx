'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { REPORT_REASONS, type ReportReason, type ReportTarget, readUserBlock, submitReport, updateUserBlock } from '@/lib/moderation';

type SafetyDialogProps = {
  action: { kind: 'report'; target: ReportTarget } | { kind: 'block'; userId: string; username: string };
  onClose: () => void;
  onBlockChange?: (blocked: boolean) => void;
};

export function SafetyDialog({ action, onClose, onBlockChange }: SafetyDialogProps) {
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const locked = useRef(false);
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState<ReportReason | ''>('');
  const [blocked, setBlocked] = useState<boolean | null>(null);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const targetUser = action.kind === 'block' ? action.userId : '';

  useEffect(() => {
    const el = dialog.current;
    el?.showModal();
    return () => { if (el?.open) el.close(); };
  }, []);

  useEffect(() => {
    if (!targetUser) return;
    let active = true;
    readUserBlock(targetUser).then(value => { if (active) setBlocked(value); })
      .catch(() => { if (active) setError('Could not check block status. Close and try again.'); });
    return () => { active = false; };
  }, [targetUser]);

  const title = action.kind === 'report' ? `Report ${action.target.type}`
    : blocked === null ? `Manage block for @${action.username}`
    : `${blocked ? 'Unblock' : 'Block'} @${action.username}?`;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (locked.current || done) return;
    if (action.kind === 'report' ? !reason : blocked === null) return;
    locked.current = true;
    setBusy(true);
    setError('');
    try {
      if (action.kind === 'report' && reason) {
        await submitReport(action.target, reason);
        setDone('Report submitted for review.');
      } else if (action.kind === 'block' && blocked !== null) {
        const next = !blocked;
        await updateUserBlock(action.userId, next);
        setDone(next ? 'Account blocked.' : 'Account unblocked.');
        onBlockChange?.(next);
      }
    } catch {
      setError(action.kind === 'report' ? 'Report could not be submitted. Please try again.'
        : 'Could not update this block. Please try again.');
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  return createPortal(
    <dialog ref={dialog} aria-labelledby={titleId} onCancel={event => { event.preventDefault(); if (!locked.current) onClose(); }}
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-xl border border-neutral-700 bg-neutral-900 p-5 text-white backdrop:bg-black/75">
      <form onSubmit={submit} className="space-y-4">
        <h2 id={titleId} className="text-lg font-semibold">{title}</h2>
        {done ? <p role="status" className="text-sm text-emerald-200">{done}</p>
          : action.kind === 'report' ? (
            <label className="block space-y-2 text-sm">
              <span>Why are you reporting this {action.target.type}?</span>
              <select required value={reason} onChange={event => setReason(event.target.value as ReportReason | '')}
                className="w-full rounded-md border border-neutral-600 bg-neutral-950 p-2 text-white">
                <option value="">Choose a reason</option>
                {Object.entries(REPORT_REASONS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
          ) : blocked === null ? (!error && <p role="status" className="text-sm">Checking block status…</p>)
            : <p className="text-sm text-neutral-300">You can manage blocked accounts later under Settings → Account Privacy.</p>}
        {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
        <div className="flex justify-end gap-3">
          <button type="button" disabled={busy} onClick={onClose} className="rounded-md px-3 py-2 hover:bg-neutral-700 disabled:opacity-50">
            {done ? 'Done' : 'Cancel'}
          </button>
          {!done && (
            <button type="submit" disabled={busy || (action.kind === 'report' ? !reason : blocked === null)}
              className="rounded-md bg-sky-700 px-3 py-2 font-semibold disabled:opacity-50">
              {busy ? 'Saving…' : action.kind === 'report' ? 'Submit report' : blocked ? 'Unblock' : 'Block'}
            </button>
          )}
        </div>
      </form>
    </dialog>, document.body
  );
}
