import { createClient } from '@supabase/supabase-js';
import webpush from 'web-push';
import notices from '@/data/announcements.json';
import { pushEndpoint, pushKey } from '@/lib/webPushRules';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;
const json = (data: object, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
const fail = (error: string, status: number) => json({ error }, status);
const opts = { auth: { autoRefreshToken: false, persistSession: false } };
const table = 'photogram_push_subscriptions';
type Subscription = { endpoint: string; p256dh: string; auth_key: string; user_id: string };

function config() {
  const publicKey = process.env.PHOTOGRAM_VAPID_PUBLIC_KEY;
  const privateKey = process.env.PHOTOGRAM_VAPID_PRIVATE_KEY;
  const subject = process.env.PHOTOGRAM_VAPID_SUBJECT;
  const project = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!pushKey(publicKey,87) || !pushKey(privateKey,43) || subject !== 'https://photogramweb.online/' || !project || !anon) return null;
  return { project, anon, vapidDetails: { publicKey, privateKey, subject } };
}

const eventSecret=()=>process.env.PHOTOGRAM_BATTLE_EVENT_DISPATCH_SECRET;
const battleEventsEnabled=()=>process.env.PHOTOGRAM_BATTLE_EVENT_PUSH_ENABLED==='true'&&/^[a-f0-9]{64}$/.test(eventSecret()||'');
export function GET() { return json({ publicKey: config()?.vapidDetails.publicKey ?? null, battleEventsEnabled: Boolean(config()&&battleEventsEnabled()) }); }

export async function POST(req: Request) {
  const token = /^Bearer ([^\s]{1,4096})$/.exec(req.headers.get('authorization') || '')?.[1];
  if (!token) return fail('Sign in first.',401);
  const cfg = config();
  if (!cfg) return fail('Background alerts are not configured.',503);
  try {
    const db = createClient(cfg.project, cfg.anon, { ...opts, global: { headers: { Authorization: 'Bearer ' + token } } });
    const result = await db.auth.getUser(token);
    if (result.error || !result.data.user) return fail('Sign in first.',401);
    const uid = result.data.user.id;

    if (Number(req.headers.get('content-length')) > 5000) return fail('Request too large.',413);
    const reader = req.body?.getReader();
    if (!reader) return fail('Missing request.',400);
    const decoder = new TextDecoder();
    let raw = '', size = 0;
    for (;;) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.byteLength;
      if (size > 5000) { await reader.cancel(); return fail('Request too large.',413); }
      raw += decoder.decode(part.value,{stream:true});
    }
    let input;
    try { input = JSON.parse(raw + decoder.decode()); } catch { return fail('Invalid request.',400); }
    if (!input || Array.isArray(input) || typeof input !== 'object') return fail('Invalid request.',400);
    const checkAdmin = async () => {
      const {data,error} = await db.rpc('photogram_push_can_broadcast');
      return !error && data === true;
    };
    if (input.action === 'capabilities') {
      let ready=false,enabled=false;
      if(battleEventsEnabled()){
        const {data,error}=await db.rpc('photogram_battle_event_health',{p_secret:eventSecret()});
        ready=!error&&data?.ready===true;enabled=ready&&data?.enabled===true;
      }
      return json({canBroadcast:await checkAdmin(),battleEventsConfigured:ready,battleEventsEnabled:enabled});
    }
    const endpoint = pushEndpoint(input.endpoint);
    async function deliver(row: Subscription, notice: { id: string; title: string; body: string; kind?: 'battle_event' },cleanupExpired=true) {
      const target = pushEndpoint(row.endpoint);
      if (!target) return false;
      try {
        await webpush.sendNotification({endpoint:target, keys:{p256dh:row.p256dh,auth:row.auth_key}},JSON.stringify({id:notice.id,title:notice.title.slice(0,80),body:notice.body.slice(0,300),...(notice.kind==='battle_event'?{kind:'battle_event'}:{})}),{vapidDetails:cfg!.vapidDetails,TTL:3600,timeout:4000});
        return true;
      } catch (e) {
        const code = (e as {statusCode?:number} | null)?.statusCode;
        if (cleanupExpired && (code === 404 || code === 410)) await db.from(table).delete().eq('endpoint',target).eq('user_id',row.user_id).eq('auth_key',row.auth_key);
        return false;
      }
    }

    if (input.action === 'battle-event-preference') {
      if (!battleEventsEnabled()) return fail('Battle event alerts are not enabled.',503);
      if (!endpoint || (input.enabled!==undefined&&typeof input.enabled!=='boolean')) return fail('Invalid preference.',400);
      const {data,error}=await db.rpc('photogram_battle_push_preference',{p_endpoint:endpoint,p_enabled:input.enabled??null});
      if (error || typeof data!=='boolean') return fail('Battle event alerts unavailable.',503);
      return json({enabled:data});
    }
    const eventMessages:Readonly<Record<string,string>>={invite:'You have a new Battle invitation. Open Photogram to review.',accepted:'A Battle invitation was accepted. Open Photogram for details.',vote:'There is voting activity in a Battle. Open Photogram for details.',comment:'There is comment activity in a Battle. Open Photogram for details.',result:'A Battle has closed. Open Photogram to see your result.'};
    async function deliverEvents(data:unknown[],cleanupExpired:boolean){
      let accepted=0;
      for(let i=0;i<data.length;i+=5) accepted+=(await Promise.all(data.slice(i,i+5).map((item:unknown)=>{
        const row=item as Subscription&{event_id:string;kind:string};
        if(!row||!Object.hasOwn(eventMessages,row.kind)||typeof row.event_id!=='string'||!/^[a-z0-9-]{1,100}$/.test(row.event_id))return false;
        return deliver(row,{id:row.event_id,title:'Photogram Battle update',body:eventMessages[row.kind],kind:'battle_event'},cleanupExpired);
      }))).filter(Boolean).length;
      return accepted;
    }
    if(input.action==='dispatch-my-battle-event'){
      if(!battleEventsEnabled())return fail('Battle event alerts are not enabled.',503);
      if(typeof input.battleId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.battleId))return fail('Invalid Battle.',400);
      const {data,error}=await db.rpc('photogram_claim_actor_battle_push',{p_battle:input.battleId,p_secret:eventSecret()});
      if(error||!Array.isArray(data)||data.length>25)return fail('Event delivery unavailable.',503);
      await deliverEvents(data,false);
      // Do not reveal recipient opt-in, endpoint counts or delivery decisions.
      return json({ok:true});
    }
    if (input.action === 'dispatch-battle-events') {
      if (!battleEventsEnabled()) return fail('Battle event alerts are not enabled.',503);
      if (!await checkAdmin()) return fail('Not authorized.',403);
      const {data,error}=await db.rpc('photogram_claim_battle_event_push');
      if (error || !Array.isArray(data) || data.length>25) return fail('Event delivery could not start.',503);
      const accepted=await deliverEvents(data,true);
      return json({accepted,failed:data.length-accepted});
    }
    if (input.action === 'subscribe') {
      if (!endpoint || !pushKey(input.p256dh,87) || !pushKey(input.auth,22) || Buffer.from(input.p256dh,'base64url')[0] !== 4) return fail('Unrecognized subscription.',400);
      const owner = await db.from(table).select('user_id').eq('endpoint',endpoint).maybeSingle();
      if (owner.error) return fail('Could not enable alerts.',503);
      if (owner.data && owner.data.user_id !== uid) return fail('This device was registered under a different account.',409);
      const fields = {p256dh:input.p256dh,auth_key:input.auth,updated_at:new Date().toISOString()};
      if (!owner.data) {
        const count = await db.from(table).select('user_id',{count:'exact',head:true}).eq('user_id',uid);
        if (count.error) return fail('Could not enable alerts.',503);
        if ((count.count ?? 0) >= 8) return fail('Remove an older subscription first.',429);
      }
      const saved = owner.data ? await db.from(table).update(fields).eq('endpoint',endpoint).eq('user_id',uid) : await db.from(table).insert({...fields,endpoint,user_id:uid});
      return saved.error ? fail('Could not enable alerts.',503) : json({ok:true});
    }
    if (input.action === 'unsubscribe') {
      if (!endpoint) return fail('Unrecognized subscription.',400);
      const deleted = await db.from(table).delete().eq('endpoint',endpoint).eq('user_id',uid);
      return deleted.error ? fail('Could not disable alerts.',503) : json({ok:true});
    }
    if (input.action === 'test') {
      if (!endpoint) return fail('Enable alerts on this device first.',400);
      const row = await db.rpc('photogram_claim_push_test',{wanted_endpoint:endpoint}).maybeSingle<Subscription>();
      if (row.error) return fail('Test unavailable.',503);
      if (!row.data) return fail('Enable alerts first or wait a minute between tests.',429);
      return await deliver(row.data,{id:'test',title:'Photogram test alert',body:'This opt-in test was sent only to this device.'}) ? json({ok:true}) : fail('This device did not accept the test.',502);
    }
    if (input.action === 'broadcast') {
      if (!await checkAdmin()) return fail('Not authorized.',403);
      const notice = notices.find(item=>item.id===input.id && Date.parse(item.publishedAt)<=Date.now());
      if (!notice) return fail('Announcement is not published.',404);
      const rows = await db.from(table).select('endpoint,user_id,p256dh,auth_key').limit(101);
      if (rows.error) return fail('Delivery list unavailable.',503);
      if (rows.data.length > 100) return fail('This exceeds the batch limit; no alerts were sent.',409);
      if (!rows.data.length) return json({accepted:0,failed:0});
      const claim = await db.from('photogram_push_broadcasts').insert({announcement_id:notice.id});
      if (claim.error) return fail(claim.error.code==='23505'?'Delivery already started for this notice.':'Delivery did not start.',claim.error.code==='23505'?409:503);
      let accepted = 0;
      for (let i=0;i<rows.data.length;i+=10) accepted+=(await Promise.all(rows.data.slice(i,i+10).map(row=>deliver(row,notice)))).filter(Boolean).length;
      return json({accepted,failed:rows.data.length-accepted});
    }
    return fail('Invalid action.',400);
  } catch { return fail('Alerts temporarily unavailable.',503); }
}
