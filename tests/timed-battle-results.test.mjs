import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {timingSafeEqual} from 'node:crypto';
import ts from 'typescript';
const text=readFileSync(new URL('../app/api/cron/battle-results/route.ts',import.meta.url),'utf8');
const js=ts.transpileModule(text,{compilerOptions:{module:ts.ModuleKind.CommonJS,esModuleInterop:true,target:ts.ScriptTarget.ES2022}}).outputText;
const cron='fixture-cron-secret-1234',claim='b'.repeat(64);
function mock({enabled=true,health={ready:true,enabled:true},rows=[]}={}){
 const calls=[],sent=[];
 const exports={};const ctx={exports,module:{exports},Response,Buffer,process:{env:{CRON_SECRET:cron,PHOTOGRAM_BATTLE_RESULT_SCHEDULER_SECRET:claim,PHOTOGRAM_BATTLE_RESULT_SCHEDULER_ENABLED:enabled?'true':'false',NEXT_PUBLIC_SUPABASE_URL:'https://fixture.invalid',NEXT_PUBLIC_SUPABASE_ANON_KEY:'fixture',PHOTOGRAM_VAPID_PUBLIC_KEY:'a'.repeat(87),PHOTOGRAM_VAPID_PRIVATE_KEY:'b'.repeat(43),PHOTOGRAM_VAPID_SUBJECT:'https://photogramweb.online/'}},require(name){
  if(name==='node:crypto')return {timingSafeEqual};
  if(name==='@supabase/supabase-js')return {createClient:()=>({rpc:async(name,args)=>{calls.push({name,args});return {data:name.includes('health')?health:rows};}})};
  if(name==='web-push')return {sendNotification:async(sub,payload)=>sent.push({sub,payload:JSON.parse(payload)})};
  if(name.includes('webPushRules'))return {pushEndpoint:s=>typeof s==='string'&&s.startsWith('https://fcm.googleapis.com/')?s:null,pushKey:(s,n)=>typeof s==='string'&&s.length===n};
  throw Error(name);
 }};
 vm.runInNewContext(js,ctx);
 const run=(auth=cron)=>ctx.module.exports.POST(new Request('https://fixture.invalid/api/cron/battle-results',{method:'POST',headers:{Authorization:'Bearer '+auth},body:JSON.stringify({recipient:'attacker input',message:'attacker input'})}));
 return {run,calls,sent};
}
test('unauthenticated/disabled/mismatched scheduler stops without claim or push',async()=>{
 const bad=mock();assert.equal((await bad.run('wrong')).status,401);assert.equal(bad.calls.length,0);
 const off=mock({enabled:false});assert.equal((await off.run()).status,503);assert.equal(off.calls.length,0);
 const mismatched=mock({health:{ready:false,enabled:false}});assert.equal((await mismatched.run()).status,503);assert.equal(mismatched.calls.length,1);
 const pending=mock({health:{ready:true,enabled:false}});assert.equal((await pending.run()).status,200);assert.equal(pending.calls.length,1);assert.equal(pending.sent.length,0);
});
test('only actual DB result rows send generic fixed notification, no user input or identities',async()=>{
 const good={event_id:'01'.repeat(16)+'-result',kind:'result',endpoint:'https://fcm.googleapis.com/send/fixture',p256dh:'a'.repeat(87),auth_key:'b'.repeat(22),user_id:'private-member'};
 const qa=mock({rows:[good,{...good,kind:'vote'},{...good,endpoint:'https://invalid.example/path'}]});
 const res=await qa.run();assert.equal(res.status,200);assert.deepEqual(await res.json(),{ok:true,claimed:3,accepted:1,failed:2});
 assert.equal(qa.calls.length,2);assert.equal(qa.calls[1].name,'photogram_claim_timed_battle_results');assert.equal(qa.calls[1].args.p_secret,claim);assert.equal(Object.keys(qa.calls[1].args).length,1);
 assert.equal(qa.sent.length,1);assert.equal(qa.sent[0].payload.body,'A Battle has closed. Open Photogram to see your result.');assert.ok(!JSON.stringify(qa.sent[0].payload).includes('private-member'));
});
