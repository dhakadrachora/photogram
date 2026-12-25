'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';

export const WEB_PUSH_OWNER = 'pg-web-push-owner-v1';
const promptKey = (uid: string) => 'pg-web-push-prompted-v1:' + uid;
function rememberPrompt(uid: string) { try { localStorage.setItem(promptKey(uid), 'yes'); } catch {} }

export default function BackgroundPushControls({ mode }: { mode: 'prompt' | 'manage' }) {
  const uid = useAuth().user?.id;
  const [key, setKey] = useState('');
  const [enabled, setEnabled] = useState(false);
  const [eventAvailable,setEventAvailable]=useState(false);
  const [eventConfigured,setEventConfigured]=useState(false);
  const [eventEnabled,setEventEnabled]=useState(false);
  const [prompted, setPrompted] = useState(true);
  const [noticeId, setNoticeId] = useState<string | undefined>();
  const [canSend, setCanSend] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  useEffect(() => {
    let active = true;
    setKey(''); setEnabled(false); setEventAvailable(false); setEventConfigured(false); setEventEnabled(false); setPrompted(true); setCanSend(false); setConfirm(false); setMessage(''); setNoticeId(undefined);
    if (!uid || !('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) return;
    void (async () => {
      try {
        const response = await fetch('/api/photogram-alerts',{cache:'no-store'});
        const config = await response.json();
        const reg = await navigator.serviceWorker.getRegistration();
        const sub = await reg?.pushManager.getSubscription();
        if (!active) return;
        const localOwner = localStorage.getItem(WEB_PUSH_OWNER);
        const alreadyEnabled = Boolean(sub && localOwner === uid && Notification.permission === 'granted');
        setEnabled(alreadyEnabled);
        if (alreadyEnabled || localOwner === uid) rememberPrompt(uid);
        setPrompted(alreadyEnabled || localOwner === uid || localStorage.getItem(promptKey(uid)) === 'yes' || Notification.permission === 'denied');
        if (!response.ok || typeof config.publicKey !== 'string') return;
        setKey(config.publicKey);
        if (mode !== 'manage') return;
        const {data} = await supabase.auth.getSession();
        if (!data.session || data.session.user.id !== uid) return;
        const caps = await fetch('/api/photogram-alerts',{method:'POST',headers:{Authorization:'Bearer '+data.session.access_token,'Content-Type':'application/json'},body:JSON.stringify({action:'capabilities'})});
        const capability = await caps.json();
        if (!active) return;
        const allowed = caps.ok && capability.canBroadcast === true;
        setCanSend(allowed);
        setEventConfigured(caps.ok&&capability.battleEventsConfigured===true&&config.battleEventsEnabled===true);
        if(caps.ok&&capability.battleEventsEnabled===true&&config.battleEventsEnabled===true){
          setEventAvailable(true);
          if(alreadyEnabled&&sub){
            const pref=await fetch('/api/photogram-alerts',{method:'POST',headers:{Authorization:'Bearer '+data.session.access_token,'Content-Type':'application/json'},body:JSON.stringify({action:'battle-event-preference',endpoint:sub.endpoint})});
            const value=await pref.json();if(active&&pref.ok)setEventEnabled(value.enabled===true);
          }
        }
        if (allowed) {
          const notices = await fetch('/api/announcements', {cache:'no-store'});
          if (notices.ok) {
            const body = await notices.json();
            const id = Array.isArray(body.items) ? body.items[0]?.id : undefined;
            if (active && typeof id === 'string') setNoticeId(id);
          }
        }
      } catch { /* Leave foreground notices available. */ }
    })();
    return () => {active = false;};
  },[uid,mode]);
  async function update(action: 'subscribe'|'unsubscribe'|'test'|'broadcast') {
    if (!uid || busy) return;
    setBusy(true); setMessage('');
    let created: PushSubscription | null = null;
    try {
      if (action==='subscribe' && await Notification.requestPermission()!=='granted') throw new Error('Notification permission was not granted.');
      let payload: Record<string,unknown> = {action};
      let subscription: PushSubscription | null | undefined;
      if (action==='broadcast') {
        if (mode !== 'manage' || !canSend || !confirm || !noticeId) return;
        payload = {action,id:noticeId};
      } else {
        const reg = await navigator.serviceWorker.getRegistration();
        if (!reg?.active) throw new Error('Reload Photogram before managing background alerts.');
        subscription = await reg.pushManager.getSubscription();
        if (action==='subscribe' && !subscription) {
          const b64 = key.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-key.length%4)%4);
          subscription = created = await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:Uint8Array.from(atob(b64),x=>x.charCodeAt(0))});
        }
        if (!subscription) throw new Error('No active subscription on this device.');
        const owner = localStorage.getItem(WEB_PUSH_OWNER);
        if (owner && owner!==uid) throw new Error('This device already has alerts enabled for another account.');
        const keys = subscription.toJSON().keys;
        payload = {...payload,endpoint:subscription.endpoint,p256dh:keys?.p256dh,auth:keys?.auth};
      }
      const {data} = await supabase.auth.getSession();
      if (!data.session || data.session.user.id!==uid) throw new Error('Sign in again to manage alerts.');
      const response = await fetch('/api/photogram-alerts',{method:'POST',headers:{Authorization:'Bearer '+data.session.access_token,'Content-Type':'application/json'},body:JSON.stringify(payload)});
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not update alerts.');
      if (action==='subscribe') { created=null; localStorage.setItem(WEB_PUSH_OWNER,uid); setEnabled(true); rememberPrompt(uid); setPrompted(true); setMessage('Background alerts enabled on this device.'); }
      if (action==='unsubscribe') { await subscription?.unsubscribe().catch(()=>false); localStorage.removeItem(WEB_PUSH_OWNER); setEnabled(false); setEventEnabled(false); setMessage('Background alerts disabled on this device.'); }
      if (action==='test') setMessage('The push service accepted a test for this device only. Check your notifications.');
      if (action==='broadcast') {setConfirm(false); setMessage(`Push service accepted: ${result.accepted}; failed: ${result.failed}. This does not confirm receipt.`);}
    } catch (e) {
      if (created) await created.unsubscribe().catch(()=>false);
      setMessage(e instanceof Error ? e.message : 'Could not update alerts.');
    } finally {setBusy(false);}
  }
  async function updateBattleEvents(dispatch=false){
    if(!uid||busy||!eventAvailable||!enabled&&!dispatch||dispatch&&!canSend)return;
    setBusy(true);setMessage('');
    try{
      const {data}=await supabase.auth.getSession();if(!data.session||data.session.user.id!==uid)throw new Error('Sign in again.');
      const reg=await navigator.serviceWorker.getRegistration();const sub=await reg?.pushManager.getSubscription();
      if(!dispatch&&(!sub||localStorage.getItem(WEB_PUSH_OWNER)!==uid))throw new Error('Enable alerts on this device first.');
      const payload=dispatch?{action:'dispatch-battle-events'}:{action:'battle-event-preference',endpoint:sub?.endpoint,enabled:!eventEnabled};
      const res=await fetch('/api/photogram-alerts',{method:'POST',headers:{Authorization:'Bearer '+data.session.access_token,'Content-Type':'application/json'},body:JSON.stringify(payload)});
      const result=await res.json();if(!res.ok)throw new Error(result.error||'Could not update Battle event alerts.');
      if(dispatch)setMessage('Push service accepted '+result.accepted+'; failed '+result.failed+'. Receipt is not confirmed.');
      else{setEventEnabled(result.enabled===true);setMessage(result.enabled?'Battle event alerts enabled on this device.':'Battle event alerts disabled on this device.');}
    }catch(e){setMessage(e instanceof Error?e.message:'Battle alerts unavailable.');}finally{setBusy(false);}
  }
  if (!uid || (!key && !enabled)) return null;
  if (mode === 'prompt') {
    if (enabled || prompted) return null;
    return <section className="pg-push-prompt flex flex-wrap items-center gap-2 rounded-xl border border-neutral-200 bg-white p-3 text-sm text-neutral-900">
      <div className="min-w-0 flex-1"><h2 className="font-semibold">Enable announcement alerts</h2><p className="text-xs text-neutral-600">Get official updates even when the installed web app is closed.</p></div>
      <button type="button" disabled={busy} onClick={() => void update('subscribe')} className="rounded-lg bg-sky-700 px-3 py-2 font-semibold text-white disabled:opacity-50">{busy ? 'Enabling…' : 'Enable'}</button>
      <button type="button" disabled={busy} onClick={() => {rememberPrompt(uid); setPrompted(true);}} className="px-2 py-2 text-xs text-neutral-600">Not now</button>
      {message && <p role="status" className="w-full text-xs text-neutral-700">{message}</p>}
    </section>;
  }
  return <section className="rounded-xl border border-neutral-200 bg-white p-3 text-sm text-neutral-900">
    <h2 className="font-semibold">Background announcement alerts</h2>
    <p className="text-xs text-neutral-600">Optional updates on this device, even when the installed web app is closed. Disable before signing out on a shared device.</p>
    <button className="mr-3 py-2 font-semibold text-sky-800" type="button" disabled={busy} onClick={()=>void update(enabled?'unsubscribe':'subscribe')}>{enabled?'Disable background alerts':'Enable background alerts'}</button>
    {enabled && key && <button className="py-2 font-semibold text-sky-800" type="button" disabled={busy} onClick={()=>void update('test')}>Test this device</button>}
    {eventConfigured&&!eventAvailable&&<p role="status" className="text-xs text-neutral-600">Battle event alerts are prepared; delivery is not enabled yet.</p>}
    {eventAvailable&&enabled&&<div className="border-t pt-2"><h3 className="font-semibold">Battle event alerts</h3><p className="text-xs text-neutral-600">Optional reminders for invitations, accepted Battles, voting or comments, and closed results. Activity reminders are limited to avoid spam. Previews contain no names, scores or comment text.</p><button type="button" aria-pressed={eventEnabled} disabled={busy} onClick={()=>void updateBattleEvents()} className="min-h-11 text-sm font-semibold text-sky-800">{eventEnabled?'Disable Battle alerts':'Enable Battle alerts'}</button></div>}
    {eventAvailable&&canSend&&<button type="button" disabled={busy} onClick={()=>void updateBattleEvents(true)} className="min-h-11 block text-sm font-semibold text-sky-800">Deliver queued Battle alerts</button>}
    {canSend && noticeId && <div className="border-t pt-2">
      <label className="flex items-start gap-2"><input type="checkbox" checked={confirm} onChange={e=>setConfirm(e.target.checked)} />Send the latest published notice to all opted-in devices.</label>
      <button className="py-2 font-semibold text-sky-800 disabled:opacity-50" type="button" disabled={busy||!confirm} onClick={()=>void update('broadcast')}>Broadcast latest announcement</button>
    </div>}
    {message && <p role="status" className="text-xs text-neutral-700">{message}</p>}
  </section>;
}
