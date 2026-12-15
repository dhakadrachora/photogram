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
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const role = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!pushKey(publicKey,87) || !pushKey(privateKey,43) || !subject || !/^mailto:[^\s@]+@[^\s@]+$/.test(subject) || !project || !anon || !role) return null;
  return { project, anon, role, vapidDetails: { publicKey, privateKey, subject } };
}

export function GET() { return json({ publicKey: config()?.vapidDetails.publicKey ?? null }); }

export async function POST(req: Request) {
  const token = /^Bearer ([^\s]{1,4096})$/.exec(req.headers.get('authorization') || '')?.[1];
  if (!token) return fail('Sign in first.',401);
  const cfg = config();
  if (!cfg) return fail('Background alerts are not configured.',503);
  try {
    const result = await createClient(cfg.project, cfg.anon, opts).auth.getUser(token);
    if (result.error || !result.data.user) return fail('Sign in first.',401);
    const uid = result.data.user.id;
    const isAdmin = (process.env.PHOTOGRAM_PUSH_ADMIN_IDS || '').split(',').map(x=>x.trim()).includes(uid);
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
    if (input.action === 'capabilities') return json({ canBroadcast: isAdmin });
    const db = createClient(cfg.project, cfg.role, opts);
    const endpoint = pushEndpoint(input.endpoint);
    async function deliver(row: Subscription, notice: { id: string; title: string; body: string }) {
      const target = pushEndpoint(row.endpoint);
      if (!target) return false;
      try {
        await webpush.sendNotification({endpoint:target, keys:{p256dh:row.p256dh,auth:row.auth_key}},JSON.stringify({id:notice.id,title:notice.title.slice(0,80),body:notice.body.slice(0,300)}),{vapidDetails:cfg!.vapidDetails,TTL:3600,timeout:4000});
        return true;
      } catch (e) {
        const code = (e as {statusCode?:number} | null)?.statusCode;
        if (code === 404 || code === 410) await db.from(table).delete().eq('endpoint',target).eq('user_id',row.user_id).eq('auth_key',row.auth_key);
        return false;
      }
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
      const cutoff = new Date(Date.now()-60_000).toISOString();
      const row = await db.from(table).update({last_test_at:new Date().toISOString()}).eq('endpoint',endpoint).eq('user_id',uid).or(`last_test_at.is.null,last_test_at.lt.${cutoff}`).select('endpoint,user_id,p256dh,auth_key').maybeSingle();
      if (row.error) return fail('Test unavailable.',503);
      if (!row.data) return fail('Enable alerts first or wait a minute between tests.',429);
      return await deliver(row.data,{id:'test',title:'Photogram test alert',body:'This opt-in test was sent only to this device.'}) ? json({ok:true}) : fail('This device did not accept the test.',502);
    }
    if (input.action === 'broadcast') {
      if (!isAdmin) return fail('Not authorized.',403);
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
