import { timingSafeEqual } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import webpush from 'web-push';
import { pushEndpoint,pushKey } from '@/lib/webPushRules';

export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=60;
const json=(value:object,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store'}});
const secretMatch=(actual:string,expected:string)=>{
  const a=Buffer.from(actual),b=Buffer.from(expected);
  return a.length===b.length&&timingSafeEqual(a,b);
};
function setup(){
 const requestSecret=process.env.CRON_SECRET;
 const claimSecret=process.env.PHOTOGRAM_BATTLE_RESULT_SCHEDULER_SECRET;
 const project=process.env.NEXT_PUBLIC_SUPABASE_URL;
 const anon=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY||process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
 const publicKey=process.env.PHOTOGRAM_VAPID_PUBLIC_KEY,privateKey=process.env.PHOTOGRAM_VAPID_PRIVATE_KEY;
 const subject=process.env.PHOTOGRAM_VAPID_SUBJECT;
 if(!requestSecret||requestSecret.length<16||!claimSecret||!(/^[a-f0-9]{64}$/).test(claimSecret)||!project||!anon||!pushKey(publicKey,87)||!pushKey(privateKey,43)||subject!=='https://photogramweb.online/')return null;
 return {requestSecret,claimSecret,project,anon,vapidDetails:{publicKey,privateKey,subject}};
}
type Device={event_id:string;kind:string;endpoint:string;p256dh:string;auth_key:string};
export async function POST(req:Request){
 const cfg=setup();
 if(!cfg||!secretMatch(req.headers.get('authorization')||'','Bearer '+cfg.requestSecret))return json({error:'Unauthorized.'},401);
 if(process.env.PHOTOGRAM_BATTLE_RESULT_SCHEDULER_ENABLED!=='true')return json({error:'Timed result alerts are disabled.'},503);
 try{
   const db=createClient(cfg.project,cfg.anon,{auth:{autoRefreshToken:false,persistSession:false}});
   const status=await db.rpc('photogram_timed_battle_results_health',{p_secret:cfg.claimSecret});
   if(status.error||status.data?.ready!==true)return json({error:'Timed result scheduler unavailable.'},503);
   if(status.data.enabled!==true)return json({ok:true,disabled:true,claimed:0,accepted:0});
   const result=await db.rpc('photogram_claim_timed_battle_results',{p_secret:cfg.claimSecret});
   if(result.error||!Array.isArray(result.data)||result.data.length>25)return json({error:'Timed result claim unavailable.'},503);
   const devices=result.data as Device[];
   let accepted=0;
   async function deliver(row:Device){
     if(!row||row.kind!=='result'||!(/^[a-f0-9]{32}-result$/).test(row.event_id))return false;
     const endpoint=pushEndpoint(row.endpoint);
     if(!endpoint||!pushKey(row.p256dh,87)||!pushKey(row.auth_key,22))return false;
     try{
       await webpush.sendNotification({endpoint,keys:{p256dh:row.p256dh,auth:row.auth_key}},JSON.stringify({
         id:row.event_id,kind:'battle_event',title:'Photogram Battle update',body:'A Battle has closed. Open Photogram to see your result.'
       }),{vapidDetails:cfg!.vapidDetails,TTL:3600,timeout:4000});
       return true;
     }catch{return false;}
   }
   for(let i=0;i<devices.length;i+=5)accepted+=(await Promise.all(devices.slice(i,i+5).map(deliver))).filter(Boolean).length;
   return json({ok:true,claimed:devices.length,accepted,failed:devices.length-accepted});
 }catch{return json({error:'Timed result delivery unavailable.'},503);}
}
