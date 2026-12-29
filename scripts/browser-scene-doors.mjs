import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, extname } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const root = resolve(process.env.TEST_DIST || 'dist');
const out = resolve(process.env.DOOR_EVIDENCE || 'docs/evidence/rc50/doors');
await mkdir(out, { recursive: true });
const entry = await readFile(join(root, '3d/index.html')).then(() => '/3d/index.html', () => '/index.html');
const profile = await mkdtemp(join(tmpdir(), 'last-light-door-check-'));
const mime = { '.html':'text/html','.js':'text/javascript','.css':'text/css','.glb':'model/gltf-binary','.jpg':'image/jpeg','.webp':'image/webp','.m4a':'audio/mp4' };
const server = createServer(async (req,res) => {
  try {
    const path = resolve(root, '.' + new URL(req.url,'http://localhost').pathname);
    assert.ok(path.startsWith(root + '/'));
    res.setHeader('Content-Type',mime[extname(path)] || 'application/octet-stream');
    res.end(await readFile(path));
  } catch { res.writeHead(404).end(); }
});
const preview=process.env.QA_PREVIEW==='1';
if(!preview)await new Promise(done => server.listen(0,'127.0.0.1',done));
const origin = 'http://127.0.0.1:' + (preview ? 8786 : server.address().port);
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
  '--headless=new','--mute-audio','--no-first-run','--no-default-browser-check','--enable-webgl',
  '--ignore-gpu-blocklist','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'
], {stdio:'ignore'});
let socket, sequence = 0;
const pending = new Map(), errors = [], report = {scope:'Actual input door check plus explicit isolated Visual lifecycle component test'};
function send(method,params={}) {
  return new Promise((accept,reject) => {
    const id = ++sequence;
    const timer = setTimeout(() => { pending.delete(id);reject(Error('CDP timeout '+method)); },120000);
    pending.set(id,{accept,reject,timer});
    socket.send(JSON.stringify({id,method,params}));
  });
}
async function read(expression) {
  const result=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
  assert.equal(result.exceptionDetails,undefined,JSON.stringify(result.exceptionDetails));
  return result.result.value;
}
async function until(check,label,timeout=12000) {
  const end=Date.now()+timeout;
  while(Date.now()<end){const value=await check();if(value)return value;await delay(35);}
  throw Error('Timed out '+label);
}
async function click(selector) {
  const point=await read(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()`);
  for(const type of ['mousePressed','mouseReleased'])await send('Input.dispatchMouseEvent',{type,...point,button:'left',clickCount:1});
}
const key=async(code,down)=>send('Input.dispatchKeyEvent',{code,key:{KeyW:'w',KeyA:'a',KeyS:'s',KeyD:'d',KeyE:'e',KeyJ:'j',ArrowLeft:'ArrowLeft',ArrowRight:'ArrowRight',Escape:'Escape'}[code]||code,type:down?'keyDown':'keyUp'});
async function tap(code){await key(code,true);await delay(55);await key(code,false);}
const snap=()=>read('window.lastLight3D.snapshot()');
async function screenshot(name){const shot=await send('Page.captureScreenshot',{format:'jpeg',quality:92});await writeFile(join(out,name+'.jpg'),Buffer.from(shot.data,'base64'));}
async function alignYaw(){
  let value=await snap();
  const direction=value.yaw>0?'ArrowLeft':'ArrowRight';
  if(Math.abs(value.yaw)<.02)return;
  await key(direction,true);
  try{await until(async()=>Math.abs((await snap()).yaw)<.035,'face north',3500);}finally{await key(direction,false);}
}
async function walk(axis,target){
  const start=await snap(),direction=Math.sign(target-start[axis]);
  if(Math.abs(target-start[axis])<.08)return;
  const code=axis==='x'?(direction>0?'KeyD':'KeyA'):(direction>0?'KeyS':'KeyW');
  await key(code,true);
  try{await until(async()=>{const s=await snap();assert.equal(s.life,'alive','walk remains alive');return(target-s[axis])*direction<.055;},'walk '+axis+'='+target,7000);}finally{await key(code,false);}
}
try {
  const tab=await until(async()=>{
    const port=await readFile(join(profile,'DevToolsActivePort'),'utf8').catch(()=>'');
    if(!port)return null;
    return fetch('http://127.0.0.1:'+port.split('\n')[0]+'/json/list').then(r=>r.json()).then(t=>t.find(v=>v.type==='page')).catch(()=>null);
  },'Chrome');
  socket=new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((done,reject)=>{socket.onopen=done;socket.onerror=reject;});
  socket.onmessage=({data})=>{const event=JSON.parse(data),p=pending.get(event.id);if(p){clearTimeout(p.timer);pending.delete(event.id);event.error?p.reject(Error(JSON.stringify(event.error))):p.accept(event.result);}else if(event.method==='Runtime.exceptionThrown')errors.push(event.params.exceptionDetails);};
  await send('Runtime.enable');await send('Page.enable');
  await send('Emulation.setFocusEmulationEnabled',{enabled:true});
  await send('Emulation.setDeviceMetricsOverride',{width:1600,height:900,deviceScaleFactor:1,mobile:false});
  if (process.env.TAPE_CHECK) {
    const {installMixTap}=await import('./record-browser-mix.mjs');
    await installMixTap(send);
  }
  await send('Page.navigate',{url:origin+entry});
  await until(async()=>(await read('window.lastLight3D?.snapshot()'))?.webgl,'main scene');
  await read(`Promise.all([import('./visual.js'),import('./scene-door-presentation.js')]).then(([{Visual},{sceneDoorFrame}])=>{
    const draw=Visual.prototype.render;
    Visual.prototype.render=function(state,...args){
      const result=draw.call(this,state,...args);
      window.doorVisual=this;
      window.doorState=state;
      window.doorDiagnostics={scene:state.level.id,doors:state.sceneDoors.map((door,i)=>{
        const h=this.sceneDoorHolders[i],f=sceneDoorFrame(door),leaf=h.getObjectByName('leaf');
        const veneer=leaf.getObjectByName('Field_Registry_Veneer')?.material;
        return{id:door.id,x:door.x,z:door.z,axis:door.axis,span:f.halfSpan,open:door.open,progress:door.progress,
          holderId:h.userData.doorId,holder:h.position.toArray(),yaw:h.rotation.y,width:h.userData.leafWidth,
          leafX:leaf.position.x,leafYaw:leaf.rotation.y,kind:h.userData.kind,curtainReady:h.userData.curtainReady,
          textured:!!(veneer?.map?.image?.width&&veneer.normalMap?.image?.width&&veneer.roughnessMap?.image?.width)};})};
      return result;
    };
  })`);
  await until(()=>read('window.doorDiagnostics?.doors.length'),'door observer');
  if(process.env.TAPE_CHECK){
    // Isolated practice fixtures: position at each station, then use real input.
    // Does not claim to walk the campaign or alter the user's save.
    report.scope='Practice station fixtures + CDP interaction, not a playthrough';
    report.tapes=[];
    if(await read('document.documentElement.lang.startsWith("en")'))await click('#language');
    for(const [chapter,room,number,first,second] of [
      ['boiler','Steam recorder','01','evacuate','lunch'],
      ['office','Switchboard','02','calling','trapped'],
      ['crimson','Screening','03','film-keep-open','film-window']]){
      await click('#choose-chapter');await click(`[data-chapter-id="${chapter}"]`);
      await until(async()=>{const v=await snap();return v.mode==='playing'&&v.scene===(chapter==='crimson'?'crimson-archive':chapter)&&v.creatureAssets?.status==='ready';},chapter);
      await delay(1900);
      await read(`(()=>{const s=doorState;const {x,z,dx,dz}=s.map.rooms.find(r=>r.title[0]===${JSON.stringify(room)}).fit;
        Object.assign(s,{x:x+dx*1.73,z:z+dz*1.73,yaw:Math.atan2(-dx,dz),pitch:-.29});return true;})()`);
      await until(()=>read('doorState.getInteraction()?.type==="trace"'),'trace');await delay(320);
      await screenshot(number+'-desk');await tap('KeyE');
      await until(async()=> (await snap()).tape?.number===number,'deck '+number,2500);
      const start=await snap(), takes=[];
      for(const id of [first,second]){
        await until(async()=>{const t=(await snap()).tape;return t?.cue===id&&t.voice;},id,6700);
        await delay(470);
        const take=(await snap()).tape;take.text=await read(`document.querySelector('.tape-words span').textContent`);
        assert.ok(take.text);takes.push(take);await screenshot(number+'-'+id);
        if(id===first){
          await tap('Space');const still=(await snap()).tape;
          assert.ok(still.paused&&!still.voice);await delay(250);assert.deepEqual((await snap()).tape,still);
          await click('#tape-toggle');await until(async()=> (await snap()).tape?.voice,'resume',950);
          if(number==='02'){
            await click('#tape-mute');assert.equal((await snap()).tape.voice,false);
            await click('#tape-mute');await until(async()=> (await snap()).tape?.voice,'unmute',950);
          }
        }
      }
      if(number==='02'){
        await send('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:1,mobile:true});await delay(200);
        await screenshot('02-mobile');assert.ok(await read(`(()=>{const e=document.querySelector('#tape-deck');return e.scrollHeight<=e.clientHeight+1&&e.scrollWidth<=e.clientWidth+1;})()`));
        await send('Emulation.setDeviceMetricsOverride',{width:1600,height:900,deviceScaleFactor:1,mobile:false});
      }
      await until(async()=> (await snap()).tape?.time===10,'end',6200);
      const end=await snap();assert.equal(end.simulationTime,start.simulationTime);assert.deepEqual(end.evidence,start.evidence);
      await click('#tape-toggle');await until(async()=> (await snap()).tape?.time<1,'rewind',1000);
      if(number==='03'){
        const track=await read(`(()=>{const r=document.querySelector('#tape-jog').getBoundingClientRect();return {x:r.x+6+(r.width-12)*.275,y:r.y+r.height/2};})()`);
        for(const type of ['mousePressed','mouseReleased'])await send('Input.dispatchMouseEvent',{type,...track,button:'left',clickCount:1});
        const parked=(await snap()).tape;assert.ok(parked.paused&&!parked.voice&&parked.time>=2&&parked.time<3);
        await tap('ArrowLeft');assert.ok(Math.abs((await snap()).tape.time-parked.time+1/24)<1e-6);
        await tap('ArrowRight');assert.equal((await snap()).tape.time,parked.time);
        await click('#tape-pin');await screenshot('03-jog');
        assert.deepEqual((await snap()).evidence,start.evidence);assert.equal((await snap()).simulationTime,start.simulationTime);
        await read('window.dispatchEvent(new Event("blur"))');
        await tap('KeyJ');await until(()=>read('!!document.querySelector("#panel[open] .carbon-turn")'),'journal',2200);
        await click('.carbon-turn');await delay(600);
        const copy=await read(`({caption:document.querySelector('.carbon-print figcaption').textContent,second:document.querySelector('.carbon-strike').textContent})`);
        assert.ok(copy.caption.endsWith(String(Math.round(parked.time*24)).padStart(3,'0')));assert.match(copy.second,/17:59:59/);
        report.pin={time:parked.time,...copy};await screenshot('03-carbon');await tap('Escape');
      }else if(number==='02')await tap('Escape');else await click('#tape-eject');
      const returned=await snap();assert.equal(returned.tape,null);assert.equal(returned.mode,number==='03'?'paused':'playing');
      report.tapes.push({number,room,takes,held:start.simulationTime,after:end.simulationTime,returned:returned.mode});console.log(number,room,'passed');
      if(returned.mode==='playing')await tap('Escape');
    }
    const {saveMix}=await import('./record-browser-mix.mjs');
    report.stereo=await saveMix(send,out,29);
    assert.equal(report.stereo.nearClip,0);
    assert.equal(errors.length,0);report.passed=true;
  }else{
  if (!process.env.LIFECYCLE_ONLY) {
  await click('#choose-chapter');await click('[data-chapter-id="boiler"]');
  await until(async()=>(await snap()).mode==='playing','boiler');
  await delay(2200);await alignYaw();
  if(process.env.ROOM_WALK){
    // Stay on the spawn latitude; the canteen runs due west. Only keyboard input.
    await walk('x',6.05);
    assert.equal(await read('window.doorState.getInteraction()?.id'),'store-0');
    await tap('KeyE');
    await until(()=>read('doorDiagnostics.doors.find(d=>d.id==="store-0").progress>.98'),'canteen opens');
    await walk('x',1.24);
    await until(()=>read('doorDiagnostics.doors.find(d=>d.id==="store-3").progress>.98'),'inner latch releases');
    await key('ArrowLeft',true);
    try{await until(async()=> (await snap()).yaw< -1.50,'look west',2800);}finally{await key('ArrowLeft',false);}
    await delay(260);await screenshot('canteen');
    const straight=async(target,code)=>{
      const dir=code==='KeyW'?-1:1;
      await key(code,true);
      try{await until(async()=>((await snap()).x-target)*dir>=0,'west suite '+target,7200);}finally{await key(code,false);}
      await delay(240);
    };
    await straight(-4.5,'KeyW');await screenshot('store');
    await straight(-9.94,'KeyW');
    assert.equal(await read('doorState.getInteraction()?.type'),'trace');
    await tap('KeyE');await delay(840);await screenshot('clock');
    await straight(5.55,'KeyS');
    report.canteen={returned:await snap(),secret:'store-3',inspected:true};
    assert.equal(await read('doorState.insideRoom===undefined'),true);
    await key('ArrowRight',true);
    try{await until(async()=>(await snap()).yaw>-.055,'look north',2800);}finally{await key('ArrowRight',false);}
    await delay(220);await alignYaw();await walk('x',13.2);
  }
  // The control route follows the neutral halls and their phase bridges.
  await click('#phase-badge');
  for(const [axis,target] of [['z',22.8],['x',18],['z',18]])await walk(axis,target);
  await click('#phase-badge');
  for(const [axis,target] of [['x',30],['z',25.2],['x',39.6]])await walk(axis,target);
  const door=await read('window.doorDiagnostics.doors.find(d=>d.id==="duty-annex")');
  await walk('x',door.x);await walk('z',door.z-.92);
  await screenshot('boiler-closed');
  await key('KeyS',true);await delay(420);await key('KeyS',false);
  assert.ok((await snap()).z < door.z-.3,'closed shutter stops forward movement');
  const interaction=await read('window.doorState.getInteraction()?.id');
  assert.equal(interaction,'duty-annex','real nearby E target');
  await tap('KeyE');
  await until(()=>read('window.doorDiagnostics.doors[0].progress>=.99'),'shutter open');
  await walk('z',door.z+.65);await screenshot('boiler-open');
  await walk('z',door.z);await tap('KeyE');await delay(1200);
  const underDoor=await read('({door:window.doorDiagnostics.doors[0],blocked:window.doorState.blocks(window.doorState.x,window.doorState.z,.3)})');
  report.boilerInput={interaction,passedThroughOpen:true,closedWhileOccupied:underDoor};
  assert.equal(underDoor.blocked,false,'closing door must not trap the player');
  await walk('z',door.z+.8);
  await until(()=>read('window.doorDiagnostics.doors[0].progress<.1'),'door closes after leaving');
  await tap('Escape');
  }
  // Component lifecycle test: the isolated renderer is deliberately loaded in
  // alternating stages, independently of the gameplay simulation above.
  report.lifecycle=await read(`(async()=>{
    const [{Visual},{Simulation3D},{LEVELS,decodeLevel},{isSharedSourcedDoorGeometry},{sceneDoorFrame},THREE]=await Promise.all([
      import('./visual.js'),import('./simulation.js'),import('./levels.js'),import('./sourced-doors.js'),import('./scene-door-presentation.js'),import('three')]);
    const canvas=document.createElement('canvas');canvas.style.cssText='width:800px;height:450px';document.body.append(canvas);
    const view=new Visual(canvas),cycles=[];let oldTextures=[],oldMaterials=[],shared=[];
    const disposed={textures:0,materials:0,shared:0};
    const woodReady=h=>{const m=h.getObjectByName('Field_Registry_Veneer')?.material;return !!(m?.map?.image?.width&&m.normalMap?.image?.width&&m.roughnessMap?.image?.width);};
    for(const chapter of [0,1,0,1,0,1,0]){
      const expectedTextures=oldTextures.length,expectedMaterials=oldMaterials.length;
      const before={...disposed};
      view.load(LEVELS[chapter],decodeLevel(LEVELS[chapter]));
      const deadline=performance.now()+12000;
      while(performance.now()<deadline){
        const ready=view.sceneDoorHolders.every(h=>h.userData.kind==='shutter'?h.userData.curtainReady:woodReady(h));
        if(ready)break;
        await new Promise(r=>setTimeout(r,30));
      }
      const state=new Simulation3D({progress:{schema:1,chapter,work:{}}});
      state.quality='high';view.render(state,.016,.016);
      // Material.dispose is intentionally deferred briefly so the incoming
      // stage can reuse shader programs before the old owners are retired.
      // Wait (bounded) for that handoff before asserting the release counts.
      const retireBy=performance.now()+3500;
      while(disposed.materials-before.materials<expectedMaterials&&performance.now()<retireBy)await new Promise(r=>setTimeout(r,40));
      const doors=state.sceneDoors.map((door,i)=>{
        const h=view.sceneDoorHolders[i],frame=sceneDoorFrame(door),leaf=h.getObjectByName('leaf');
        const veneer=leaf.getObjectByName('Field_Registry_Veneer');
        if(veneer)veneer.geometry.computeBoundingBox();
        return{id:door.id,kind:h.userData.kind,axis:door.axis,x:door.x,z:door.z,holderX:h.position.x,holderZ:h.position.z,
          width:h.userData.leafWidth,expectedWidth:frame.width,
          yaw:h.rotation.y,expectedYaw:frame.yaw,leafX:leaf.position.x,expectedLeafX:h.userData.kind==='wood'?-frame.width/2:0,
          curtainWidth:h.userData.curtain?new THREE.Box3().setFromObject(h.userData.curtain).getSize(new THREE.Vector3()).x:null,
          slabWidth:veneer?veneer.geometry.boundingBox.getSize(new THREE.Vector3()).x*veneer.scale.x:null,
          ready:h.userData.kind==='shutter'?!!h.userData.curtainReady:woodReady(h)};
      });
      cycles.push({chapter,doors,retiredTextures:disposed.textures-before.textures,expectedTextures,
        retiredMaterials:disposed.materials-before.materials,expectedMaterials,sharedDisposed:disposed.shared});
      const textures=new Set(),materials=new Set(),geometries=new Set();
      for(const h of view.sceneDoorHolders)h.traverse(p=>{
        if(p.geometry&&isSharedSourcedDoorGeometry(p.geometry))geometries.add(p.geometry);
        for(const m of Array.isArray(p.material)?p.material:p.material?[p.material]:[]){materials.add(m);for(const t of [m.map,m.normalMap,m.roughnessMap])if(t&&view.localTextures.includes(t))textures.add(t);}
      });
      oldTextures=[...textures];oldMaterials=[...materials];shared=[...geometries];
      for(const t of oldTextures)t.addEventListener('dispose',()=>disposed.textures++);
      for(const m of oldMaterials)m.addEventListener('dispose',()=>disposed.materials++);
      for(const g of shared)g.addEventListener('dispose',()=>disposed.shared++);
    }
    view.clearStage();view.renderer.dispose();canvas.remove();
    return {cycles,disposed};
  })()`);
  for(const cycle of report.lifecycle.cycles){
    assert.equal(cycle.retiredTextures,cycle.expectedTextures,'retired wood textures released');
    assert.equal(cycle.retiredMaterials,cycle.expectedMaterials,'retired door materials released');
    assert.equal(cycle.sharedDisposed,0,'shared shutter geometry survives stage changes');
    for(const door of cycle.doors){
      assert.equal(door.x,door.holderX,door.id+' x');assert.equal(door.z,door.holderZ,door.id+' z');
      assert.equal(door.width,door.expectedWidth,door.id+' width');assert.equal(door.yaw,door.expectedYaw,door.id+' yaw');
      assert.ok(door.ready,door.id+' sourced textures/model ready');
      assert.equal(door.leafX,door.expectedLeafX,door.id+' hinge position');
      if(door.curtainWidth!==null)assert.ok(Math.abs(door.curtainWidth-door.width)<1e-5,door.id+' real shutter geometry width');
      if(door.kind==='wood')assert.ok(door.slabWidth!==null&&Math.abs(door.slabWidth-door.width)<1e-5,door.id+' measured wood leaf width');
    }
  }
  assert.equal(report.lifecycle.disposed.shared,0);
  assert.equal(errors.length,0);
  await click('#choose-chapter');await click('[data-chapter-id="office"]');
  await until(()=>read('window.doorDiagnostics?.scene==="office"&&window.doorDiagnostics.doors.every(d=>d.kind==="shutter"?d.curtainReady:d.textured)'), 'real office textured doors');
  await delay(1800);await screenshot('office-textures');
  report.liveOfficeDoorCount=(await read('window.doorDiagnostics.doors')).length;
  report.passed=true;
  }
}catch(error){report.passed=false;report.error=String(error);console.error(error);if(socket?.readyState===1)await screenshot('failure').catch(()=>{});process.exitCode=1;}
finally{
  report.errors=errors;await writeFile(join(out,'report.json'),JSON.stringify(report,null,2));
  if(socket?.readyState===1)await send('Browser.close').catch(()=>{});
  socket?.close();chrome.kill();server.close();
  await delay(300);await rm(profile,{recursive:true,force:true,maxRetries:3,retryDelay:100});
  console.log(JSON.stringify({passed:report.passed,error:report.error,cycles:report.lifecycle?.cycles.length,errors:errors.length}));
}
