// Capture the actual menus from a private Chrome profile, never the player's save.
// The project's preview must already be serving source at 8786. No server here.
import { spawn } from 'node:child_process';
import { readFile, writeFile, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { setTimeout as wait } from 'node:timers/promises';
import assert from 'node:assert/strict';
const out=process.argv[2];assert.ok(out);await mkdir(out,{recursive:true});
const profile=await mkdtemp(join(tmpdir(),'ll-motion-'));
const chrome=spawn(process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',[
  '--headless=new','--mute-audio','--no-first-run','--no-default-browser-check','--enable-webgl',
  '--ignore-gpu-blocklist','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
const limit=setTimeout(()=>chrome.kill('SIGKILL'),95000), pending=new Map();
const report={scope:'Menu, practice and motion controls, not a campaign',shots:[],errors:[]};
let ws,id=0;
function send(method,params={}){return new Promise((resolve,reject)=>{
  const n=++id,t=setTimeout(()=>reject(Error(method+' timeout')),12000);
  pending.set(n,r=>{clearTimeout(t);r.error?reject(Error(JSON.stringify(r.error))):resolve(r.result);});
  ws.send(JSON.stringify({method,params,id:n}));
});}
async function read(expression){const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});assert.ok(!r.exceptionDetails,JSON.stringify(r.exceptionDetails));return r.result.value;}
async function until(fn){for(let i=0;i<120;i++){const v=await fn();if(v)return v;await wait(95);}throw Error('timeout: '+fn);}
async function shot(name){
 const {data}=await send('Page.captureScreenshot',{format:'jpeg',quality:94});
 await writeFile(join(out,name+'.jpg'),Buffer.from(data,'base64'));report.shots.push(name);
}
const point=sel=>read(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect();return {x:r.left+r.width*.44,y:r.top+r.height*.5};})()`);
async function click(sel){const pos=await point(sel);for(const type of ['mouseMoved','mousePressed','mouseReleased'])await send('Input.dispatchMouseEvent',{type,button:'left',clickCount:1,...pos});}
async function key(code){for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,code,key:code,windowsVirtualKeyCode:({ArrowDown:40,ArrowUp:38,Escape:27,End:35,Home:36})[code]});}
async function size(width,height,mobile=false){await send('Emulation.setDeviceMetricsOverride',{width,height,mobile,deviceScaleFactor:1});}
async function load(path,ready){await send('Page.navigate',{url:'http://127.0.0.1:8786'+path});await until(()=>read(`location.pathname==='${path.split('?')[0]}' && !!(${ready}) && !!document.querySelector('.escapement')`));await wait(960);}
let n=0;
async function series(count){for(let i=0;i<count;i++){
  const start=performance.now();await shot('seq-'+String(n++).padStart(3,'0'));
  await wait(Math.max(0,65-performance.now()+start));
}}
try {
 const port=await until(()=>readFile(join(profile,'DevToolsActivePort'),'utf8').then(t=>t.split('\n')[0]).catch(()=>null));
 const tabs=await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
 ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);}
 if(m.method==='Runtime.exceptionThrown'||m.method==='Runtime.consoleAPICalled'&&m.params.type==='error')report.errors.push(m.params);};
 await send('Runtime.enable');await send('Page.enable');await send('Emulation.setFocusEmulationEnabled',{enabled:true});
 await size(1120,630);await load('/3d/','window.lastLight3D');
 if(await read('document.documentElement.lang==="en"'))await click('#language');
 await wait(400);await shot('title');await series(8);
 for(const selector of ['#classic-link','#choose-chapter','#settings-button','#choose-chapter']){
   await send('Input.dispatchMouseEvent',{type:'mouseMoved',...await point(selector)});await series(8);
   assert.ok(await read(`document.querySelector('${selector}').hasAttribute('data-hand')`));
 }
 await click('#choose-chapter');await series(9);
 for(const selector of ['office','crimson','annex','roof']){
   await key('ArrowDown');await series(10);assert.equal(await read('document.activeElement.dataset.chapterId'),selector);
 }
 await shot('chapters');await click('#chapter-close');await click('#settings-button');await wait(300);await shot('settings');
 await click('#reduced');await click('#close-panel');await wait(400);
 report.reduced=await read(`document.querySelector('.cover-art').getAnimations({subtree:true}).map(a=>a.animationName)`);
 assert.deepEqual(report.reduced,[]);
 await click('#settings-button');await click('#reduced');await click('#close-panel');
 await click('#choose-chapter');await click('[data-chapter-id="boiler"]');
 await until(()=>read(`lastLight3D.snapshot().mode==='playing' && lastLight3D.snapshot().simulationTime>3.4`));
 await shot('hud');await click('#phase-badge');await wait(550);await shot('night');
 report.phase=await read('lastLight3D.snapshot().phase');assert.equal(report.phase,'night');
 await click('#journal');await wait(350);await shot('journal');
 await size(844,390,true);await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
 await load('/3d/?mobile=1','window.lastLight3D');await click('#choose-chapter');await click('[data-chapter-id="boiler"]');
 await until(()=>read(`lastLight3D.snapshot().simulationTime>3.5`));
 const stick=await point('#mobile-stick');
 for(const [type,dx,dy] of [['touchStart',0,0],['touchMove',15,-20]])await send('Input.dispatchTouchEvent',{type,touchPoints:[{x:stick.x+dx,y:stick.y+dy,id:1}]});
 await wait(150);report.stick=await read(`document.querySelector('#mobile-stick').style.getPropertyValue('--ll-load')`);await shot('stick');
 await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});assert.ok(Number(report.stick)>0);
 await send('Emulation.setTouchEmulationEnabled',{enabled:false});await size(1120,630);
 await load('/','window.lastLight');await shot('classic');await click('#chapters');await wait(300);await shot('classic-chapters');
 await click('#visit-entries button');await wait(2100);await shot('classic-play');
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 await size(390,844,true);await load('/3d/','window.lastLight3D');await shot('portrait');
 report.systemReduced=await read(`document.querySelector('.cover-art').getAnimations({subtree:true}).map(a=>a.animationName)`);
 assert.deepEqual(report.systemReduced,[]);assert.deepEqual(report.errors,[]);report.passed=true;
} catch(e){report.failure=String(e);if(ws?.readyState===1)await shot('failure').catch(()=>{});throw e;}
finally {
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2));
 if(ws?.readyState===1)await send('Browser.close').catch(()=>chrome.kill());else chrome.kill();ws?.close();clearTimeout(limit);
 await rm(profile,{recursive:true,force:true,maxRetries:4}).catch(()=>{});console.log(report.shots.length,'frames,',report.errors.length,'errors',report.passed?'passed':'incomplete');
}
