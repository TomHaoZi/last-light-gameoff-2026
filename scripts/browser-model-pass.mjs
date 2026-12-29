// Fixed-view lighting/model comparisons; not a playthrough. Use the running preview.
import {spawn} from 'node:child_process';
import {readFile,mkdir,mkdtemp,rm,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {setTimeout as delay} from 'node:timers/promises';
import assert from 'node:assert/strict';
const out=process.argv[2];assert.ok(out);await mkdir(out,{recursive:true});
const profile=await mkdtemp(join(tmpdir(),'ll-gallery-'));
const chrome=spawn(process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',[
  '--headless=new','--mute-audio','--no-first-run','--no-default-browser-check','--enable-webgl','--ignore-gpu-blocklist','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
const timeout=setTimeout(()=>chrome.kill(),175000), pending=new Map(),errors=[],frames=[],models=new Set();let ws,id=0;
function send(method,params={}){return new Promise((resolve,reject)=>{
  const n=++id,t=setTimeout(()=>reject(Error(method+' timeout')),30000);
  pending.set(n,r=>{clearTimeout(t);r.error?reject(Error(JSON.stringify(r.error))):resolve(r.result);});
  ws.send(JSON.stringify({method,params,id:n}));
});}
async function read(expression){const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});assert.ok(!r.exceptionDetails,JSON.stringify(r.exceptionDetails));return r.result.value;}
async function wait(fn){for(let i=0;i<170;i++){const v=await fn();if(v)return v;await delay(100);}throw Error('timeout: '+fn);}
try{
 const port=await wait(()=>readFile(join(profile,'DevToolsActivePort'),'utf8').then(t=>t.split('\n')[0]).catch(()=>null));
 const tabs=await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
 ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
 await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);}
 if(m.method==='Runtime.exceptionThrown'||m.method==='Runtime.consoleAPICalled'&&m.params.type==='error')errors.push(m.params);
 if(m.method==='Network.responseReceived'){const r=m.params.response;if(r.url.endsWith('.glb')&&r.status===200)models.add(r.url.split('/').at(-1));}};
 await send('Runtime.enable');await send('Network.enable');await send('Page.enable');await send('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
 for(const floor of ['boiler','office','crimson','annex','roof']){
  await send('Page.navigate',{url:`http://127.0.0.1:8786/3d/floor-art-review.html?floor=${floor}`});
  await wait(()=>read(`location.search==='?floor=${floor}'&&!!window.modelQC`));
  await read(`Promise.all([modelQC.v.backroomsSet?.ready,modelQC.v.janitorHands.ready]).then(()=>true)`);
  await delay(600);
  for(const view of ['spawn','fitting','door','actor']){
   const info=await read(`(()=>{document.querySelector('#quality').value='high';document.querySelector('#view').value='${view}';return modelQC.frame()})()`);
   const timing=await read(`modelQC.measure(${view==='spawn'?40:8})`);
   const {data}=await send('Page.captureScreenshot',{format:'jpeg',quality:96,clip:{x:0,y:0,width:1280,height:630,scale:1}});
   await writeFile(join(out,floor+'-'+view+'.jpg'),Buffer.from(data,'base64'));
   frames.push({floor,view,info,timing});
  }
  console.log(floor,models.size,errors.length);
 }
 assert.equal(errors.length,0);
}finally{
 await writeFile(join(out,'report.json'),JSON.stringify({frames,models:[...models].sort(),errors},null,2));
 clearTimeout(timeout);if(ws?.readyState===1)await send('Browser.close').catch(()=>chrome.kill());else chrome.kill();ws?.close();
 await rm(profile,{recursive:true,force:true,maxRetries:3}).catch(()=>{});
}
