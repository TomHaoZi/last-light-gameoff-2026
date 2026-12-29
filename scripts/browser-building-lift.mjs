// Actual Chrome inputs through the five lift stops, plus explicitly labelled
// isolated completed-save and render diagnostics. NOT a fresh full playthrough.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir, mkdtemp, readFile, writeFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';

const origin = process.env.ORIGIN || 'http://127.0.0.1:8786';
const entry = new URL(process.env.PACKED ? '/index.html' : '/3d/index.html', origin).href;
const paced = process.env.LIFT_30HZ === '1';
const profiling = paced || !!process.env.LIFT_PROFILE;
const output = resolve(process.env.EVIDENCE_DIR || 'docs/evidence/lift-light-local');
await mkdir(output,{recursive:true});
assert.ok((await fetch(entry)).ok,'Start the project preview before this test');
const profile = await mkdtemp(join(tmpdir(),'last-light-lift-'));
const chrome = spawn(process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',[
  '--headless=new','--no-first-run','--no-default-browser-check','--mute-audio','--enable-webgl',
  '--ignore-gpu-blocklist','--remote-debugging-port=0','--user-data-dir='+profile,'--window-size=1440,900','about:blank',
],{stdio:'ignore'});
let socket, counter=0;
const pending = new Map();
const report = {scope:'Five-stop real-input elevator/phase smoke; completed-save fixture is separate, not a fresh full ending', rides:[], visual:[], errors:[]};
report.cadence = paced ? 'rAF paced at 30 Hz' : 'display';

// Keep the browser clock, rendering, player input and game simulation intact.
// Deliver callbacks together on the first display tick after 32 ms. This
// stresses per-frame work queues without pretending to emulate a slower GPU.
function paceFrames() {
  const request = window.requestAnimationFrame.bind(window);
  const pending = new Map();
  let previous = -Infinity, nextID = 0, running = false;
  function frame(time) {
    if (time - previous >= 32) {
      previous = time;
      for (const [id, callback] of [...pending]) if (pending.delete(id)) callback(time);
    }
    running = pending.size > 0;
    if (running) request(frame);
  }
  window.requestAnimationFrame = callback => {
    pending.set(++nextID, callback);
    if (!running) request(frame);
    running = true;
    return nextID;
  };
  window.cancelAnimationFrame = id => pending.delete(id);
}
const deadline = setTimeout(()=>chrome.kill(),180000);
function send(method,params={}) {
  return new Promise((resolve,reject)=>{
    const id=++counter;
    const timer=setTimeout(()=>{pending.delete(id);reject(Error('CDP timeout: '+method));},12000);
    pending.set(id,{resolve,reject,timer});
    socket.send(JSON.stringify({id,method,params}));
  });
}
async function evaluate(expression) {
  const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
  assert.equal(r.exceptionDetails,undefined,JSON.stringify(r.exceptionDetails));
  return r.result.value;
}
async function until(predicate,label,limit=20000) {
  const end=Date.now()+limit;
  while(Date.now()<end) { const v=await predicate(); if(v)return v; await delay(70); }
  throw Error('Bounded timeout: '+label);
}
const snapshot=()=>evaluate('window.lastLight3D?.snapshot()');
const keyNames={KeyE:'e',KeyG:'g',KeyS:'s',KeyW:'w',Escape:'Escape',Enter:'Enter'};
async function key(code,down) { await send('Input.dispatchKeyEvent',{code,key:keyNames[code]||code,type:down?'keyDown':'keyUp'}); }
async function tap(code) { await key(code,true); await delay(55); await key(code,false); }
async function click(selector) {
  const point=await evaluate(`(()=>{const b=document.querySelector(${JSON.stringify(selector)});if(!b)return null;const r=b.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  assert.ok(point,'Missing '+selector);
  for(const type of ['mousePressed','mouseReleased'])await send('Input.dispatchMouseEvent',{...point,type,button:'left',clickCount:1});
}
async function phase() {
  const point=await evaluate('(()=>{const r=document.querySelector("canvas").getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()');
  for(const type of ['mousePressed','mouseReleased'])await send('Input.dispatchMouseEvent',{...point,type,button:'right',buttons:type==='mousePressed'?2:0,clickCount:1});
}
async function screenshot(name) {
  if(profiling&&name!=='failure')return;
  const r=await send('Page.captureScreenshot',{format:'png'});
  await writeFile(join(output,name+'.png'),Buffer.from(r.data,'base64'));
}
async function diagnostics() {
  return evaluate(`(()=>{const v=window.__view;if(!v)return null;const m=v.bloodMoon;
    const p=m.group.position.clone().project(v.camera);
    return{quality:v.renderQuality,resolution:[v.canvas.width,v.canvas.height],jitter:v.grade.uniforms.lifeJitter.value,
      bloodEdge:v.grade.uniforms.bloodEdge.value,blood:v.grade.uniforms.blood.value,sky:!!v.sky,
      moon:{visible:m.group.visible,opacity:m.material.opacity,screen:[p.x,p.y,p.z]},
      cab:{visible:v.liftCab.group.visible,local:v.liftCab.group.worldToLocal(v.camera.position.clone()).toArray()},
      fade:document.getElementById('shift-cinematic').hidden?0:parseFloat(document.getElementById('shift-cinematic').style.getPropertyValue('--scene-black'))||0};})()`);
}
// Record real camera-local motion across the live floor swap. The QA observer
// reads the view, while every movement below is a normal Chrome input.
async function inspectCab(){
  const hold=async(code,ms)=>{await key(code,true);await delay(ms);await key(code,false);};
  const observe=async label=>{
    const s=await snapshot(),d=await diagnostics();
    assert.ok(s.lift?.passenger&&d.cab.visible&&d.fade===0,label);
    const p=s.lift.passenger;
    assert.ok(Math.abs(d.cab.local[0]-p.x)<.06&&Math.abs(d.cab.local[2]-p.z)<.06,label+' camera tracks feet');
    const indicators=await evaluate(`window.__view.liftCab.floorButtons.map(b=>[b.code,b.state,b.face.visible])`);
    assert.deepEqual(indicators.map(x=>x[0]),['R3','F4','F3M','B½','B2']);
    assert.ok(indicators.every(x=>x[2]));
    assert.equal(indicators[2][1],s.lift.pose.arrived?'arrived':'destination');
    report.visual.push({beat:label,...d,indicators,passenger:p});await screenshot(label);
    return p;
  };
  await until(async()=> (await snapshot()).lift?.elapsed>=.98,'step inside');
  await key('KeyD',true);await key('ArrowLeft',true);
  await delay(280);await key('KeyD',false);
  await until(async()=> (await snapshot()).lift?.swapped,'switch while looking left');
  await key('ArrowLeft',false);
  const first=await observe('crossing');
  assert.ok(first.x>.22&&first.yaw<-.65);
  await hold('ArrowDown',360);
  await observe('moving-panel');
  await until(async()=> (await snapshot()).lift?.elapsed>=3.48,'door holds');
  const view=async(yaw,pitch)=>{
    const p=(await snapshot()).lift.passenger;
    const delta=Math.atan2(Math.sin(yaw-p.yaw),Math.cos(yaw-p.yaw));
    if(Math.abs(delta)>.015)await hold(delta<0?'ArrowLeft':'ArrowRight',Math.abs(delta)/1.92*1000);
    if(Math.abs(pitch-p.pitch)>.015)await hold(pitch<p.pitch?'ArrowDown':'ArrowUp',Math.abs(pitch-p.pitch)/1.2*1000);
    await delay(150);
  };
  await view(-1.13,-.40);await hold('KeyW',345);await delay(240);
  await observe('buttons');
  await view(0,.68);await observe('transom');
  await view(-1.8,1.36);
  const high=await observe('ceiling');assert.ok(high.pitch>1.13);
  await view(-Math.PI,-.24);await observe('rear');
  await view(0,.06);await observe('open');
  await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:2});
  const pan=async(type,points)=>send('Input.dispatchTouchEvent',{type,touchPoints:points});
  await pan('touchStart',[{x:620,y:450}]);await pan('touchMove',[{x:740,y:350}]);await pan('touchEnd',[]);await delay(120);
  const touch=(await snapshot()).lift.passenger;
  assert.ok(touch.yaw>.35&&touch.pitch>.32,'finger drag controls gaze');
  await send('Emulation.setTouchEmulationEnabled',{enabled:false});
  await view(0,0);await key('KeyW',true);
  try{await until(async()=>!(await snapshot()).lift,'walk out',4000);}finally{await key('KeyW',false);}
  report.walk={touch,exited:await snapshot()};
}
async function rideTo(to, shots=false) {
  await tap('KeyE');
  await until(()=>evaluate('document.getElementById("lift-panel").open'),'lift directory');
  assert.equal(await evaluate('document.querySelectorAll("#lift-floor-list button").length'),5);
  if(profiling)await evaluate('window.rideFrames=[]');
  const inspect=process.env.CAB_WALK && to==='crimson-archive';
  if(inspect)await screenshot('directory');
  await click(`#lift-floor-list [data-floor-id="${to}"]`);
  if(inspect)await inspectCab();
  const samples=[];
  const beats=shots ? [[.44,'board'],[1.15,'inside'],[2.25,'moving'],[3.63,'exit']] : [];
  let next=0, done=false;
  const end=Date.now()+30000;
  while(Date.now()<end) {
    const s=await snapshot();
    assert.equal(s.life,'alive','No capture while using the lift');
    samples.push({scene:s.scene,time:s.simulationTime,lift:s.lift});
    if(s.lift && next<beats.length && s.lift.elapsed>=beats[next][0]) {
      const [,_label]=beats[next++];
      const d=await diagnostics();
      assert.equal(d.cab.visible,true,'The physical cab remains on screen');
      assert.equal(d.fade,0,'No blackout overlay may cover the lift');
      if(_label==='inside'||_label==='moving') {
        assert.ok(Math.abs(d.cab.local[0])<.1&&d.cab.local[2]>.8&&d.cab.local[2]<1.3,'Eye is really inside the cab');
      }
      report.visual.push({beat:_label,...d});
      await screenshot('lift-'+_label);
    }
    if(!s.lift && s.scene===to && s.entryPoint==='lift') {done=true;break;}
    await delay(45);
  }
  assert.ok(done,'Lift reached '+to);
  await delay(350);
  const frames=profiling?await evaluate('window.rideFrames.splice(0)'):undefined;
  report.rides.push({to,samples,frames});
  assert.equal((await diagnostics()).fade,0,'Arrival must not cut to a second fade');
  console.log('Lift arrived: '+to);
}
try {
  let port;
  await until(async()=>{
    try {port=(await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0];return port;}catch{return false;}
  },'Chrome startup',12000);
  const tabs=await(await fetch(`http://127.0.0.1:${port}/json`)).json();
  socket=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
  await new Promise((res,rej)=>{socket.onopen=res;socket.onerror=rej;});
  socket.onmessage=e=>{
    const m=JSON.parse(e.data);
    if(m.id){const p=pending.get(m.id);if(p){clearTimeout(p.timer);pending.delete(m.id);m.error?p.reject(Error(JSON.stringify(m.error))):p.resolve(m.result);}}
    else if(m.method==='Runtime.exceptionThrown')report.errors.push(m.params.exceptionDetails);
    else if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error')report.errors.push(m.params.args.map(a=>a.value||a.description).join(' '));
  };
  await send('Runtime.enable');await send('Page.enable');
  if(profiling){
    await send('Emulation.setDeviceMetricsOverride',{width:2560,height:1440,deviceScaleFactor:1,mobile:false});
    await send('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.setItem('last-light-3d-v1-settings',JSON.stringify({quality:'high',adaptive:false}))`});
  }
  if (paced) await send('Page.addScriptToEvaluateOnNewDocument', { source: '(' + paceFrames + ')()' });
  await send('Page.navigate',{url:entry});
  await until(()=>evaluate('Boolean(window.lastLight3D)'),'runtime');
  await evaluate(`import('./visual.js').then(({Visual})=>{
    const render=Visual.prototype.render;
    Visual.prototype.render=function(...args){
      const now=performance.now(),result=render.apply(this,args);
      if(window.rideFrames&&rideFrames.length<2400){
        const s=args[0];
        rideFrames.push([s.level.id,Math.round((s.liftRide?.elapsed??0)*1e3),Math.round(args[2]*1e4)/10,
          Math.round((performance.now()-now)*10)/10,this.frameTarget.width,this.frameTarget.height,
          this.incoming.links.length,this.incoming.reflect.size,this.incoming.textures.size,
          this.incoming.pendingMeshes?.length ?? 0]);
      }
      window.__view=this;return result;
    };
  })`);
  if(process.env.CAB_ZH && await evaluate('document.querySelector("#language").innerText.includes("中文")'))await click('#language');
  await click('#start');
  if(await evaluate('!!document.querySelector("#memory:not([hidden])")'))await tap('Enter');
  await until(()=>evaluate('!document.querySelector("#memory:not([hidden])")'),'intro ended',35000);
  await until(async()=> (await snapshot())?.creatureAssets?.status==='ready','creature assets',60000);
  await delay(3000);
  assert.equal((await diagnostics()).jitter,0,'Quiet scene contains no camera jitter');
  if (profiling) {
    report.targets = await evaluate(`(() => {
      const { frameTarget: main, bindingTarget: pass } = window.__view;
      return {
        screen: [main.width, main.height],
        staging: [pass.width, pass.height],
        independent: pass.texture !== main.texture && pass.depthTexture !== main.depthTexture,
        sameFormat: pass.samples === main.samples && pass.texture.type === main.texture.type
      };
    })()`);
    assert.deepEqual(report.targets, {
      screen: [2560, 1440], staging: [1, 1], independent: true, sameFormat: true
    });
  }
  await screenshot('boiler-clean');
  // Normal keyboard walk back to the physical B2 lift landing.
  await key('KeyS',true);await delay(650);await key('KeyS',false);await delay(250);
  await rideTo('office',true);
  await rideTo('crimson-archive');
  await rideTo('backrooms');
  assert.equal((await snapshot()).chase.started,false,'Transfer landing remains safe until the player runs');
  await rideTo('boiler');
  await rideTo('roof');
  await delay(500);
  await screenshot('roof-day-clean');
  await phase();await delay(1200);
  const night=await snapshot();assert.equal(night.phase,'night');
  const d=await diagnostics();assert.ok(d.moon.visible&&d.moon.opacity>.9);
  assert.equal(d.jitter,0,'A blood moon alone must not produce camera jitter');
  report.visual.push({beat:'blood-moon',...d});
  await screenshot('roof-blood-moon-clean');
  // Actual Settings controls, each quality still runs the same phase grading.
  for(const quality of ['low','medium','high']) {
    await tap('Escape');await click('#settings-button');
    await evaluate(`(()=>{const el=document.getElementById('quality');el.value='${quality}';el.dispatchEvent(new Event('change',{bubbles:true}));})()`);
    await click('#close-panel');await click('#start');await delay(450);
    const tier=await diagnostics();
    assert.equal(tier.quality,quality);assert.ok(tier.blood>.8);assert.equal(tier.jitter,0);
    report.visual.push({beat:'quality-'+quality,...tier});
    await screenshot('roof-night-'+quality);
  }
  await phase();await delay(800);
  assert.equal((await diagnostics()).moon.visible,false,'The moon must vanish with the night phase');
  // Separate fixture: exercise the completed-save return button, not a forged
  // claim that the preceding early lift visits completed the whole campaign.
  await tap('Escape');await delay(350);
  await evaluate(`(async()=>{const [{LEVELS,decodeLevel},{openRun,commitRun}]=await Promise.all([import('./levels.js'),import('./save.js')]);
    const work=Object.fromEntries(LEVELS.map((l,i)=>[i,decodeLevel(l).stations.map(t=>t.key)]));
    const data={schema:1,chapter:2,work,evidence:['0/1','0/2','1/1','1/2','2/1','2/2'],powered:true,finished:true};
    const issue=await commitRun(localStorage,data,await openRun(localStorage));if(issue)throw Error(issue);})()`);
  await send('Page.reload');
  await until(async()=> (await snapshot())?.mode==='won','completed-save fixture');
  await click('#reenter-building');
  await until(async()=> (await snapshot())?.mode==='playing','open door back into the building');
  await delay(1500);
  const returned=await snapshot();
  assert.equal(returned.entryPoint,'exit');assert.equal(returned.finished,true);assert.equal(returned.work.length,3);
  report.completedSaveFixture={returned};
  await screenshot('completed-return-door');
  await tap('Escape');await delay(500);await send('Page.reload');
  await until(async()=> (await snapshot())?.mode==='menu','revisit save reload');
  assert.equal((await snapshot()).finished,true,'Exploration keeps the completed campaign marker');
  report.completedSaveFixture.reload=await snapshot();
  assert.deepEqual(report.errors,[]);
  report.passed=true;
} catch(error) {
  report.passed=false;report.failure=error.stack;process.exitCode=1;
  try{await screenshot('failure');}catch{}
  console.error(error);
} finally {
  await writeFile(join(output,'report.json'),JSON.stringify(report,null,2));
  clearTimeout(deadline);
  for(const p of pending.values())clearTimeout(p.timer);
  try{await send('Browser.close');}catch{chrome.kill();}
  socket?.close();
  await rm(profile,{recursive:true,force:true,maxRetries:3}).catch(()=>{});
  console.log('Elevator/lighting evidence: '+output+'; passed='+report.passed);
}
