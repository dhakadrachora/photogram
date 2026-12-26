'use client';
import { useState } from 'react';
import { Share2 } from 'lucide-react';

export default function ShareMatchLink({matchId}: {matchId: string}) {
  const [feedback, setFeedback] = useState('');
  const [manual, setManual] = useState('');
  async function share() {
    const url = new URL('/battle', window.location.origin);
    url.searchParams.set('match', matchId);
    setFeedback('');
    setManual('');
    if (navigator.share) {
      try {
        await navigator.share({title: 'Photogram Battle', text: 'Sign in to see both players and vote if eligible.', url: url.href});
        return;
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url.href);
      setFeedback('Link copied');
    } catch {
      setManual(url.href);
    }
  }
  return <div className="min-w-0 max-w-full">
    <button type="button" className="pg-secondary-action inline-flex min-h-11 items-center gap-2" onClick={() => void share()}>
      <Share2 size={16} aria-hidden="true" /> Share link
    </button>
    {feedback && <p role="status" className="text-xs">{feedback}</p>}
    {manual && <input className="block w-full rounded-lg border p-2 text-sm" aria-label="Copy Battle link" readOnly value={manual} onFocus={event => event.currentTarget.select()} />}
  </div>;
}
