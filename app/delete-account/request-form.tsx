'use client';

import { type FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';

const phrase = 'DELETE MY ACCOUNT';
const returnTo = '/login?mode=login&next=%2Fdelete-account';
type Receipt = { receipt_id: string; requested_at: string; status: 'pending' | 'processing' | 'completed' };

export default function DeletionRequestForm() {
  const { user, isLoading } = useAuth();
  if (isLoading) return <p role="status">Checking your account…</p>;
  if (!user?.id) return <Link href={returnTo} className="inline-block min-h-11 rounded-lg border border-teal-600 px-4 py-2 font-semibold text-teal-600">Sign in to request deletion</Link>;
  return <AccountDeletionRequest key={user.id} uid={user.id} username={user.username} />;
}

function AccountDeletionRequest({ uid, username }: { uid: string; username: string }) {
  const [confirmation, setConfirmation] = useState('');
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [lookupFailed, setLookupFailed] = useState(false);
  const [requiresSignIn, setRequiresSignIn] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    void supabase.rpc('photogram_deletion_request_status').maybeSingle<Receipt>().then(result => {
      if (!live) return;
      setReceipt(result.data);
      setLookupFailed(!!result.error);
      setError(result.error ? 'Could not check for an existing request. Refresh or sign in again; no new request was sent.' : '');
      setReady(true);
    });
    return () => { live = false; };
  }, [uid]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!ready || confirmation !== phrase || receipt || lookupFailed || requiresSignIn || busy) return;
    setBusy(true);
    setError('');
    try {
      const { data, error: submitError } = await supabase.rpc('photogram_request_account_deletion', { confirmation, expected_account: uid }).single<Receipt>();
      if (submitError?.message === 'recent_sign_in_required' || submitError?.message === 'sign_in_required') {
        setRequiresSignIn(true);
        setError('For your security, sign in again with the same account and submit within 10 minutes.');
      } else if (submitError?.message === 'request_queue_unavailable') {
        setError('Online deletion requests are currently closed. No request was created.');
        setLookupFailed(true);
      } else if (submitError || !data) {
        setError('A receipt could not be verified. Refresh to check whether the request arrived before trying again.');
        setLookupFailed(true);
      } else {
        setConfirmation('');
        setReceipt(data);
      }
    } catch {
      setLookupFailed(true);
      setError('A receipt could not be verified. Refresh before trying again.');
    } finally {
      setBusy(false);
    }
  }

  const signIn = <Link href={returnTo} className="inline-block min-h-11 rounded-lg border border-teal-600 px-4 py-2 font-semibold text-teal-600">Sign in again</Link>;
  if (!ready) return <p role="status">Checking your account…</p>;
  if (receipt) {
    return <div role="status" className="space-y-2 rounded-lg border p-4">
      <p className="font-semibold">Deletion request {receipt.status === 'completed' ? 'completed' : receipt.status === 'processing' ? 'in review' : 'received'}</p>
      <p className="break-all text-sm">Reference: {receipt.receipt_id}</p>
      {receipt.status !== 'completed' && <p>Your account has not been deleted yet. Save this reference.</p>}
    </div>;
  }
  return (
    <form onSubmit={submit} className="space-y-3 rounded-lg border p-4">
      <p className="font-semibold">Account: @{username}</p>
      <label htmlFor="pg-deletion-confirmation" className="block">Type <strong>{phrase}</strong> to confirm.</label>
      <input id="pg-deletion-confirmation" value={confirmation} onChange={e => setConfirmation(e.target.value)} autoComplete="off" maxLength={phrase.length} disabled={busy || lookupFailed || requiresSignIn} className="w-full rounded-lg border bg-transparent p-2" />
      <button type="submit" disabled={busy || lookupFailed || requiresSignIn || confirmation !== phrase} className="min-h-11 rounded-lg bg-rose-700 px-4 py-2 font-semibold text-white disabled:opacity-50">{busy ? 'Submitting…' : 'Submit deletion request'}</button>
      {error && <p role="alert">{error}</p>}
      {(requiresSignIn || lookupFailed) && signIn}
    </form>
  );
}
