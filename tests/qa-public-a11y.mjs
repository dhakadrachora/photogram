import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import {resolve} from 'node:path';
const origin=new URL(process.env.PHOTOGRAM_TEST_ORIGIN||'http://127.0.0.1:3116');
if(!['localhost','127.0.0.1'].includes(origin.hostname))throw new Error('Local only');
const failures=[];
const browser=await puppeteer.launch({executablePath: process.env.CHROME_BIN||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
try {
 for(const path of ['/','/battle','/photo-challenge-ideas','/kota-photo','/login?mode=signup&next=%2Fbattle']){
  const context=await browser.createBrowserContext(),p=await context.newPage();
  await p.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
  await p.setBypassServiceWorker(true);
  await p.setRequestInterception(true);
  p.on('request',r=>{const u=new URL(r.url());if(u.origin===origin.origin||u.protocol==='data:')r.continue();else r.abort();});
  await p.goto(new URL(path,origin).href,{waitUntil:'domcontentloaded'});
  await p.waitForSelector('h1',{visible:true,timeout:15000});
  await p.addScriptTag({path:resolve('node_modules/axe-core/axe.min.js')});
  const res=await p.evaluate(async()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,violations:(await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})).violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary})).slice(0,8)}))}));
  console.log(path,JSON.stringify(res)); if(res.violations.length||res.scrollWidth>res.width+1)failures.push({path,...res}); await context.close();
 }
 assert.deepEqual(failures,[], 'Public mobile pages must have no Axe WCAG A/AA violations or horizontal overflow');
}finally{await browser.close();}
