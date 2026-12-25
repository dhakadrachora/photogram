import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
const source=readFileSync(new URL('../app/api/photogram-alerts/route.ts',import.meta.url),'utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,esModuleInterop:true,target:ts.ScriptTarget.ES2022}}).outputText;
const testId='00000000-0000-4000-8000-000000000001',fixtureSecret='a'.repeat(64);
function makeRoute({enabled=true,actor=true,events=[],health={ready:true,enabled:false}}={}){
 const calls=[],sent=[];const db={
   auth:{getUser:async()=>actor?{data:{user:{id:'actor'}},error:null}:{data:{user:null},error:true}},
   rpc:async(name,args)=>{calls.push({name,args});if(name==='photogram_claim_actor_battle_push')return {data:events,error:null};if(name==='photogram_battle_event_health')return {data:health,error:null};return {data:false,error:null};},
   from:()=>{throw Error('actor route must not delete a recipient device')}
 };
 const exports={};const context={exports,module:{exports},Response,Buffer,TextDecoder,process:{env:{PHOTOGRAM_VAPID_PUBLIC_KEY:'a'.repeat(87),PHOTOGRAM_VAPID_PRIVATE_KEY:'b'.repeat(43),PHOTOGRAM_VAPID_SUBJECT:'https://photogramweb.online/',NEXT_PUBLIC_SUPABASE_URL:'https://fixture.invalid',NEXT_PUBLIC_SUPABASE_ANON_KEY:'fixture',PHOTOGRAM_BATTLE_EVENT_PUSH_ENABLED:enabled?'true':'false',PHOTOGRAM_BATTLE_EVENT_DISPATCH_SECRET:fixtureSecret}},require(name){
   if(name==='@supabase/supabase-js')return {createClient:()=>db};
   if(name==='web-push')return {sendNotification:async(subscription,payload)=>{sent.push({subscription,payload:JSON.parse(payload)});}};
   if(name.includes('announcements'))return [];
   if(name.includes('webPushRules'))return {pushEndpoint:v=>typeof v==='string'&&v.startsWith('https://fcm.googleapis.com/')?v:null,pushKey:(v,len)=>typeof v==='string'&&v.length===len};
   throw Error(name);
 }};
 vm.runInNewContext(js,context);
 const route=context.module.exports;
 const post=(body,token='fixture-token')=>route.POST(new Request('https://fixture.invalid/api/photogram-alerts',{method:'POST',headers:{Authorization:'Bearer '+token},body:JSON.stringify(body)}));
 return {route,post,calls,sent};
}
test('old config and invalid identity fail closed with no claim or send',async()=>{
 const old=makeRoute({enabled:false});assert.equal((await old.post({action:'dispatch-my-battle-event',battleId:testId})).status,503);assert.equal(old.calls.length,0);
 const invalid=makeRoute({actor:false});assert.equal((await invalid.post({action:'dispatch-my-battle-event',battleId:testId})).status,401);assert.equal(invalid.calls.length,0);
 const bad=makeRoute();assert.equal((await bad.post({action:'dispatch-my-battle-event',battleId:'not-uuid'})).status,400);assert.equal(bad.calls.length,0);
});
test('actor dispatch derives target from RPC, hides recipient material, sends generic fixed text only',async()=>{
 const events=[{event_id:'local-fixture-1',kind:'comment',endpoint:'https://fcm.googleapis.com/send/test',p256dh:'fixture-key',auth_key:'fixture-auth',user_id:'other-member'}, {event_id:'local-fixture-2',kind:'__proto__',endpoint:'https://fcm.googleapis.com/send/test',p256dh:'fixture-key',auth_key:'fixture-auth',user_id:'other-member'}];
 const qa=makeRoute({events});const res=await qa.post({action:'dispatch-my-battle-event',battleId:testId,recipient:'arbitrary-target',message:'do not send'});
 assert.equal(res.status,200);assert.deepEqual(await res.json(),{ok:true});assert.equal(qa.calls[0].name,'photogram_claim_actor_battle_push');
 assert.equal(qa.calls[0].args.p_battle,testId);assert.equal(qa.calls[0].args.p_secret,fixtureSecret);
 assert.equal(qa.sent.length,1);assert.equal(qa.sent[0].payload.kind,'battle_event');assert.equal(qa.sent[0].payload.body,'There is comment activity in a Battle. Open Photogram for details.');assert.ok(!JSON.stringify(qa.sent[0].payload).includes('other-member'));
});

test('capabilities proves matching stored digest with no claim or delivery',async()=>{const qa=makeRoute();const res=await qa.post({action:'capabilities'});assert.deepEqual(await res.json(),{canBroadcast:false,battleEventsConfigured:true,battleEventsEnabled:false});assert.equal(qa.calls.filter(c=>c.name==='photogram_battle_event_health').length,1);assert.equal(qa.calls.some(c=>c.name==='photogram_claim_actor_battle_push'),false);assert.equal(qa.sent.length,0);const active=makeRoute({health:{ready:true,enabled:true}});assert.equal((await (await active.post({action:'capabilities'})).json()).battleEventsEnabled,true);});
