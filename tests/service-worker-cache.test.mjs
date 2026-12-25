import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../public/sw.js',import.meta.url),'utf8');
function run({url,method='GET',mode='cors',headers={},directives='',networkError=false}){
 const handlers={},puts=[],fetches=[],waits=[];let response;
 const sandbox={URL,Response,Promise,console,self:{location:{origin:'https://photogramweb.online'},addEventListener:(name,fn)=>handlers[name]=fn},
  caches:{match:async()=>undefined,open:async()=>({put:async(r,v)=>puts.push(r.url),match:async()=>new Response('Offline fixture')})},
  fetch:async(r,opts)=>{fetches.push({url:r.url,opts});if(networkError)throw Error('Offline');return new Response('fixture',{headers:{'cache-control':directives}});}};
 vm.runInNewContext(source,sandbox);
 const request={url,method,mode,headers:new Headers(headers)};
 handlers.fetch({request,respondWith(v){response=v;},waitUntil(v){waits.push(v);}});
 return {response,puts,fetches,waits};
}
test('private API, authorization, RSC and cross-origin traffic bypass SW cache',async()=>{
 for(const opts of [
  {url:'https://photogramweb.online/api/version'},
  {url:'https://photogramweb.online/_next/static/chunks/file.js',headers:{Authorization:'Bearer fixture'}},
  {url:'https://photogramweb.online/direct',headers:{RSC:'1'}},
  {url:'https://photogramweb.online/?_rsc=fixture'},
  {url:'https://fixture.supabase.co/storage/v1/object/private'},
  {url:'https://photogramweb.online/direct',method:'POST'}
 ]){const r=run(opts);assert.equal(r.response,undefined);assert.equal(r.puts.length,0);}
});
test('navigation is never stored and public hashed asset only caches cacheable response',async()=>{
 let r=run({url:'https://photogramweb.online/profile',mode:'navigate'});await r.response;assert.equal(r.fetches[0].opts.cache,'no-store');assert.equal(r.puts.length,0);
 r=run({url:'https://photogramweb.online/direct',mode:'navigate',networkError:true});assert.equal(await(await r.response).text(),'Offline fixture');assert.equal(r.puts.length,0);
 for(const d of ['private, max-age=60','no-store','no-cache']){
  r=run({url:'https://photogramweb.online/_next/static/chunks/file.js',directives:d});await r.response;await Promise.all(r.waits);assert.equal(r.puts.length,0);
 }
 r=run({url:'https://photogramweb.online/_next/static/chunks/file.js',directives:'public, max-age=31536000, immutable'});await r.response;await Promise.all(r.waits);assert.equal(r.puts.length,1);
});
