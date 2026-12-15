import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { pushEndpoint, pushKey } from '../lib/webPushRules.ts';

test('only expected browser push endpoint origins are accepted', () => {
  for (const url of ['https://fcm.googleapis.com/fcm/send/example','https://updates.push.services.mozilla.com/wpush/v2/example','https://web.push.apple.com/Q/default/example']) {
    assert.equal(pushEndpoint(url),url);
  }
  for (const url of ['http://fcm.googleapis.com/x','https://example.invalid/x','https://fcm.googleapis.com.example.invalid/x','https://fcm.googleapis.com@other.invalid/x','https://fcm.googleapis.com:8080/x','https://fcm.googleapis.com/x#anchor','https://fcm.googleapis.com/',' https://fcm.googleapis.com/x','https://fcm.googleapis.com\\path']) assert.equal(pushEndpoint(url),null);
  assert.equal(pushKey('a'.repeat(22),22),true);
  assert.equal(pushKey(22,22),false);
  assert.equal(pushKey('a='.repeat(11),22),false);
});

test('notifications use local artwork and always open the announcements page', async () => {
  const handlers = new Map();
  const seen = [];
  const self = {
    addEventListener:(name,fn)=>handlers.set(name,fn),
    location:{origin:'https://photogram.example'},
    registration:{showNotification:async(title,opts)=>seen.push([title,opts])},
    clients:{matchAll:async()=>[],openWindow:async(url)=>seen.push(url)},
  };
  vm.runInNewContext(fs.readFileSync(new URL('../public/sw.js',import.meta.url),'utf8'),{self,URL});
  let done;
  const waitUntil = p=>{done=p;};
  handlers.get('push')({data:{json:()=>({id:'notice',title:'Notice',body:'x'.repeat(450),icon:'https://example.invalid/a',url:'https://example.invalid'})},waitUntil});
  await done;
  assert.equal(seen[0][1].icon,'/icon-192.png');
  assert.equal(seen[0][1].body.length,300);
  assert.equal(seen[0][1].tag,'pg-announcement-notice');
  handlers.get('notificationclick')({notification:{close(){},data:{url:'https://example.invalid'}},waitUntil});
  await done;
  assert.equal(seen[1],'https://photogram.example/announcements');
  handlers.get('push')({data:{json(){throw new Error('invalid');}},waitUntil});
  await done;
  assert.equal(seen[2][0],'Photogram announcement');
});
