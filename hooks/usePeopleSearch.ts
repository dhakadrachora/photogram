'use client';
import { useEffect, useState } from 'react';
import { QA_IDS } from '@/lib/discovery';
import { supabase } from '@/lib/supabase';
import { exactUsernameFilter } from '@/lib/username';

export function usePeopleSearch(query:string) {
  const clean = query.trim().replace(/^[@#]/,'').trim().toLowerCase();
  const [pending,wait]=useState(false);
  const [failed,fail]=useState(false);
  const [people,setPeople]=useState<Array<{id:string; username:string; full_name:string; avatar_url:string; is_verified:boolean}>>([]);
  useEffect(()=>{
    setPeople([]);
    fail(false);
    const pattern=clean.replace(/[^\p{L}\p{M}0-9._ ]/gu,'').slice(0,64).trim().replaceAll('_','\\_');
    if(!pattern){wait(false);return;}
    wait(true);
    const ctrl=new AbortController();
    const run=async()=>{
      const profiles=()=>supabase.from('profiles').select('id, username, full_name, avatar_url, is_verified').not('id','in',QA_IDS);
      try {
        const [exact,partial]=await Promise.all([
          /^[a-z0-9._]{3,30}$/.test(clean)
            ? profiles().filter('username',...exactUsernameFilter(clean)).limit(1).abortSignal(ctrl.signal)
            : Promise.resolve({data:[],error:null}),
          profiles().or(`username.ilike.%${pattern}%,full_name.ilike.%${pattern}%`).order('username').limit(25).abortSignal(ctrl.signal)
        ]);
        if(ctrl.signal.aborted)return;
        const unique=new Map([...(exact.data||[]),...(partial.data||[])].map(p=>[p.id,p]));
        setPeople([...unique.values()]);
        fail(!!(exact.error || partial.error) && !unique.size);
      } catch {if(!ctrl.signal.aborted)fail(true);}
      finally {if(!ctrl.signal.aborted)wait(false);}
    };
    const timer=setTimeout(run,180);
    return ()=>{ctrl.abort();clearTimeout(timer)};
  },[clean]);
  return {people,pending,failed};
}
