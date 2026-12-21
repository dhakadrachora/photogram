'use client';

import { type FormEvent, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';

const phrase = 'DELETE MY ACCOUNT';
const returnTo = '/login?mode=login&next=%2Fdelete-account';
type Receipt = { receipt_id: string; requested_at: string; status: 'pending' | 'processing' | 'completed' };

const intakeClosed = 'Online deletion requests aren’t open yet.';

export default function DeletionRequestForm({ acceptingRequests }: { acceptingRequests: boolean }) {
  const { user, isLoading } = useAuth();
  if (isLoading) return <p role="status">{acceptingRequests ? 'Checking your account…' : intakeClosed}</p>;
  if (!user?.id) return <div className="space-y-2">
    {!acceptingRequests && <p role="status">{intakeClosed}</p>}
    <Link href={returnTo} className="inline-block min-h-11 rounded-lg border border-teal-600 px-4 py-2 font-semibold text-teal-600">
      {acceptingRequests ? 'Sign in to request deletion' : 'Sign in to check an existing request'}
    </Link>
  </div>;
  return <AccountDeletionRequest key={user.id} uid={user.id} username={user.username} acceptingRequests={acceptingRequests} />;
}

function AccountDeletionRequest({ uid, username, acceptingRequests }: { uid: string; username: string; acceptingRequests: boolean }) {
  const [confirmation, setConfirmation] = useState('');
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [lookupFailed, setLookupFailed] = useState(false);
  const [requiresSignIn, setRequiresSignIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    let active = true;
    const failLookup = () => {
      if (!active) return;
      setLookupFailed(true);
      setError('Could not check for an existing request. Refresh or sign in again; no new request was sent.');
    };
    void supabase.rpc('photogram_deletion_request_status').abortSignal(controller.signal).maybeSingle<Receipt>()
      .then(result => {
        if (!active) return;
        if (result.error) failLookup();
        else setReceipt(result.data);
      }, failLookup)
      .then(() => { if (active) setReady(true); });
    return () => { active = false; clearTimeout(timeout); controller.abort(); };
  }, [uid]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!acceptingRequests || !ready || confirmation !== phrase || receipt || lookupFailed || requiresSignIn || inFlight.current) return;
    inFlight.current = true;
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
      inFlight.current = false;
      setBusy(false);
    }
  }

  const signIn = <Link href={returnTo} className="inline-block min-h-11 rounded-lg border border-teal-600 px-4 py-2 font-semibold text-teal-600">Sign in again</Link>;
  if (!ready) return <p role="status">{acceptingRequests ? 'Checking your account…' : intakeClosed}</p>;
  if (receipt) {
    return <div role="status" className="space-y-2 rounded-lg border p-4">
      <p className="font-semibold">Deletion request {receipt.status === 'completed' ? 'completed' : receipt.status === 'processing' ? 'in review' : 'received'}</p>
      <p className="break-all text-sm">Reference: {receipt.receipt_id}</p>
      {receipt.status !== 'completed' && <p>Your account has not been deleted yet. Save this reference.</p>}
    </div>;
  }
  if (!acceptingRequests) return <div className="space-y-2">
    <p role="status">{intakeClosed}</p>
    {error && <><p role="alert">{error}</p>{signIn}</>}
  </div>;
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
