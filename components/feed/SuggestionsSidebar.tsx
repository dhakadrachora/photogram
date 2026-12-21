'use client';

import { VerifiedBadge } from '@/components/common/VerifiedBadge';
import { QA_IDS } from '@/lib/discovery';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { usePosts } from '@/context/PostsContext';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';

interface SuggestedUser {
  id: string;
  username: string;
  full_name: string;
  avatar_url: string;
  is_verified?: boolean;
}

export function SuggestionsSidebar({placement='desktop'}:{placement?:'desktop'|'mobile'|'explore'}) {
  const compact=placement!=='desktop';
  const [visible,setVisible]=useState(placement==='explore');
  useEffect(()=>{
    if(placement==='explore')return;
    const desktop=window.matchMedia('(min-width: 1024px)');
    const sync=()=>setVisible(desktop.matches===(placement==='desktop'));
    sync();
    desktop.addEventListener('change',sync);
    return ()=>desktop.removeEventListener('change',sync);
  },[placement]);
  const { user } = useAuth();
  const { isFollowing, toggleFollow } = usePosts();
  const [copied,setCopied]=useState(false);
  const [failed,setFailed]=useState(false);
  async function invite(){
    const url=window.location.origin+'/invite';
    try {
      if(navigator.share){await navigator.share({title:'Join me on Photogram',url});return;}
      await navigator.clipboard.writeText(url);
      setCopied(true);
    }catch(e){if((e as Error).name!=='AbortError')window.prompt('Copy invitation link',url);}
  }
  const [followError, setFollowError] = useState(false);
  const [suggestions, setSuggestions] = useState<SuggestedUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Fetch real users from Supabase profiles
  useEffect(() => {
    if(!visible || !user?.id)return;
    const abort=new AbortController();
    const fetchRealUsers = async () => {
      setIsLoading(true);
      setFailed(false);
      if (!isSupabaseConfigured()) {
        setSuggestions([]);
        setIsLoading(false);
        return;
      }

      try {
        let query = supabase
          .from('profiles')
          .select('id, username, full_name, avatar_url, is_verified').not('id', 'in', QA_IDS)
          .order('created_at',{ascending:false})
          .limit(placement==='explore'?40:15);

        if (user?.id) {
          query = query.neq('id', user.id);
        }

        const { data, error } = await query.abortSignal(abort.signal);
        if(abort.signal.aborted)return;
        if (!error && data) {
          setSuggestions(data as SuggestedUser[]);
        } else {
          setFailed(true);
          setSuggestions([]);
        }
      } catch (e) {
        setFailed(true);
        setSuggestions([]);
      } finally {
        setIsLoading(false);
      }
    };

    void fetchRealUsers();
    return ()=>abort.abort();
  }, [user?.id,visible,placement]);

  if(!visible)return null;
  const people=suggestions.filter(p=>p.id!==user?.id && p.username)
    .sort((a,b)=>Number(isFollowing(a))-Number(isFollowing(b)))
    .slice(0,placement==='explore'?40:placement==='mobile'?8:5);

  return (
    <aside aria-label="Suggested people" className={compact?'my-4 min-w-0 max-w-full':'hidden lg:block w-full pt-4 space-y-6 select-none'}>
      {followError && <p role="status" className="text-xs text-amber-800">Could not update follow status.</p>}
      {/* Current User Summary */}
      {!compact && <div className="flex items-center justify-between gap-2">
        <Link href="/profile" className="flex min-w-0 items-center gap-3">
          <div className="relative shrink-0 w-11 h-11 rounded-full overflow-hidden bg-neutral-800 ring-1 ring-neutral-700">
            <Image
              src={
                user?.avatar_url ||
                '/avatar-default.svg'
              }
              alt={user?.username || 'User'}
              fill
              sizes="44px"
              className="object-cover"
            />
          </div>
          <div className="min-w-0 truncate max-w-[140px]">
            <h4 className="font-semibold text-xs text-white hover:underline truncate">
              {user?.username} {user?.is_verified === true && <VerifiedBadge small />}
            </h4>
            <p className="text-[11px] text-neutral-400 truncate">{user?.full_name}</p>
          </div>
        </Link>
        <Link
          href="/login"
          className="text-xs font-semibold text-emerald-800 hover:text-emerald-950 cursor-pointer"
        >
          Switch
        </Link>
      </div>}

      {/* Suggested for You (100% Real Users) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-neutral-400">Suggested people</span>
          {placement!=='explore' && <Link href="/explore" className="font-semibold hover:underline text-[11px] text-white">
            See All
          </Link>}
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="flex items-center justify-between animate-pulse">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-neutral-800" />
                  <div className="space-y-1.5">
                    <div className="w-20 h-3 rounded bg-neutral-800" />
                    <div className="w-14 h-2.5 rounded bg-neutral-800" />
                  </div>
                </div>
                <div className="w-12 h-4 rounded bg-neutral-800" />
              </div>
            ))}
          </div>
        ) : failed ? <p className="text-xs text-neutral-400">Unable to load people. Please refresh.</p> : people.length === 0 ? (
          <div className="py-4 px-3 text-center bg-neutral-900/40 rounded-xl border border-neutral-800/80">
            <p className="text-xs text-neutral-300 font-medium">No other creators yet</p>
            <p className="text-[11px] text-neutral-500 mt-1">
              New members will appear here when they join.
            </p>
            <button type="button" className="mt-2 rounded-full bg-teal-400/10 px-4 py-2 text-xs font-semibold text-teal-800" onClick={invite}>{copied?'Invite link copied':'Invite friends'}</button>
          </div>
        ) : (
          <div className={placement==='mobile'?'flex max-w-full gap-3 overflow-x-auto pb-1 snap-x':placement==='explore'?'grid grid-cols-1 gap-3 lg:grid-cols-2':'space-y-3.5'}>
            {people.map((item) => {
              const isFollowed = isFollowing(item);
              return (
                <div key={item.id} className={`flex items-center justify-between gap-2 ${compact?'rounded-2xl border border-white/10 bg-neutral-900/60 p-3':''} ${placement==='mobile'?'w-[min(280px,85%)] shrink-0 snap-start':''}`}>
                  <Link href={`/profile/${encodeURIComponent(item.username)}`} className="flex min-w-0 items-center gap-3 group">
                    <div className="relative shrink-0 w-10 h-10 rounded-full overflow-hidden bg-neutral-800">
                      <Image
                        src={
                          item.avatar_url ||
                          '/avatar-default.svg'
                        }
                        alt={item.username}
                        fill
                        sizes="40px"
                        className="object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1">
                        <h5 className="truncate font-semibold text-xs text-white group-hover:underline cursor-pointer">
                          {item.username}
                        </h5>
                        {item.is_verified && (
                          <VerifiedBadge small />
                        )}
                      </div>
                      <p className="text-[10px] text-neutral-400 max-w-[130px] truncate">
                        {item.full_name || 'Photogram Creator'}
                      </p>
                    </div>
                  </Link>

                  <button
                    onClick={async () => setFollowError(!(await toggleFollow(item)))}
                    className={`shrink-0 py-2 text-xs font-semibold transition-all cursor-pointer ${
                      isFollowed
                        ? 'text-neutral-400 hover:text-neutral-300'
                        : 'text-emerald-800 hover:text-emerald-950'
                    }`}
                  >
                    {isFollowed ? 'Following' : 'Follow'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {!compact && <Link href="/invite" className="flex min-h-10 items-center justify-center rounded-xl border border-emerald-800/20 bg-emerald-50 px-3 text-sm font-semibold text-emerald-950">Invite friends</Link>}
      {/* Photogram Web Footer Links */}
      {!compact && <div className="text-[11px] text-neutral-500 space-y-2">
        <div className="flex flex-wrap gap-x-2 gap-y-1">
          <Link href="/about" className="hover:underline">About</Link>
          <span>•</span>
          <Link href="/help" className="hover:underline">Help</Link>
          <span>•</span>
          <Link href="/privacy" className="hover:underline">Privacy</Link>
          <span>•</span>
          <Link href="/terms" className="hover:underline">Terms</Link><span>•</span><Link href="/report" className="hover:underline">Contact</Link>
        </div>
        <p className="text-[10px] uppercase tracking-wider text-neutral-600">
          © 2026 PHOTOGRAM • PURE VISUAL WEB
        </p>
      </div>}
    </aside>
  );
}

export default SuggestionsSidebar;
