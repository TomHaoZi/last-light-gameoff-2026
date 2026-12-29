// Bounded real-input rehearsal for either source tree or the unpacked zip.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createServer} from 'node:http';
import {mkdtemp, mkdir, readFile, writeFile, rm, access} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve, join, extname} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {playDuct} from './play-duct.mjs';
import {installMixTap,saveMix} from './record-browser-mix.mjs';

const env=process.env, classic=env.EDITION==='2d', touch=env.TOUCH==='1';
const root=resolve(env.TEST_DIST||'dist'),out=resolve(env.EVIDENCE_DIR||join(tmpdir(),'last-light-duct-qa'));
const width=Number(env.QA_WIDTH||(touch?844:classic?1440:2560)),height=Number(env.QA_HEIGHT||(touch?390:classic?900:1440));
const profile=await mkdtemp(join(tmpdir(),'duct-browser-'));
const player=env.LOCAL_PLAYER==='1';
const packaged=player||await access(join(root,'classic','index.html')).then(()=>true,()=>false);
assert.ok(!(player&&env.RESUME_FROM),'Seed fixtures only on the private test server');
const path=classic?(packaged?'/classic/':'/'):(packaged?'/':'/3d/');
const server=createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://localhost');
    if(url.pathname==='/__private__'){
      res.setHeader('Content-Type','text/html');res.end('<!doctype html><title>Fresh QA profile</title>');return;
    }
    if(url.pathname==='/favicon.ico'){res.writeHead(204).end();return;}
    const file=resolve(root,'.'+url.pathname,url.pathname.endsWith('/')?'index.html':'');
    assert.ok(file.startsWith(root+'/'));
    const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.webp':'image/webp','.m4a':'audio/mp4','.glb':'model/gltf-binary','.svg':'image/svg+xml'};
    res.setHeader('Content-Type',mime[extname(file)]??'application/octet-stream');
    res.end(await readFile(file));
  } catch {res.writeHead(404).end();}
});
await mkdir(out,{recursive:true});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const origin='http://127.0.0.1:'+(player?18756:server.address().port);
const chrome=spawn(env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',[
  '--headless=new','--mute-audio','--no-first-run','--disable-sync','--disable-background-networking',
  '--disable-component-update','--disable-gpu-shader-disk-cache',
  '--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'
],{stdio:'ignore'});
const exited=new Promise(done=>{chrome.once('exit',done);chrome.once('error',done);});
let socket,seq=0;
const pending=new Map(),failures=[];
function send(method,params={}){
  return new Promise((ok,no)=>{
    const id=++seq;
    const alarm=setTimeout(()=>{pending.delete(id);no(Error('CDP timeout '+method));},method==='Page.navigate'?60000:26000);
    pending.set(id,{ok,no,alarm});socket.send(JSON.stringify({method,params,id}));
  });
}
async function read(expression){
  const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
  if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
  return r.result.value;
}
async function until(expression,timeout=16000){
  const end=Date.now()+timeout;
  while(Date.now()<end){
    if(await read(expression))return;
    assert.deepEqual(failures,[]);
    await delay(37);
  }
  throw Error('Timed out waiting for '+expression);
}
const ref='window.'+(classic?'lastLight':'lastLight3D');
const snapshot=()=>read(ref+'.snapshot()');
const activeTouches=new Map();
const custom=env.REBIND==='1' && !touch;
const remapped=custom?{KeyA:'KeyZ',KeyD:'KeyX',Space:'KeyV',MouseRight:'KeyQ',ShiftLeft:'KeyQ'}:{};
let touchId=1,multi=0;
async function point(selector,offset=0) {
  const p=await read(`(()=>{
    const el=document.querySelector(${JSON.stringify(selector)});
    el?.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
    const b=el?.getBoundingClientRect();
    if(!b?.width||!b.height)return null;
    const x=b.x+b.width*(.5+${offset}),y=b.y+b.height*.5;
    const top=document.elementFromPoint(x,y);
    return {x,y,reachable:el.contains(top),over:top?.id||top?.className};
  })()`);
  assert.ok(p?.reachable,'obscured '+selector+' '+JSON.stringify(p));
  return {x:p.x,y:p.y};
}
async function finger(name,down,pos){
  if(down)activeTouches.set(name,{...pos,id:touchId++});
  else activeTouches.delete(name);
  multi=Math.max(multi,activeTouches.size);
  await send('Input.dispatchTouchEvent',{type:down?'touchStart':'touchEnd',touchPoints:[...activeTouches.values()]});
}
async function click(selector) {
  const pos=await point(selector);
  if(touch){await finger('tap',true,pos);await delay(49);await finger('tap',false);}
  else for(const type of ['mousePressed','mouseReleased'])
    await send('Input.dispatchMouseEvent',{type,...pos,button:'left',buttons:type==='mousePressed'?1:0,clickCount:1});
  await delay(117);
}
async function input(code,down) {
  if(touch){
    const action=({KeyA:'left',KeyD:'right',KeyE:'interact',KeyC:'walk',Space:'jump',ShiftLeft:'shift',MouseRight:'shift'})[code];
    const axis=!classic && (code==='KeyA'||code==='KeyD');
    const select=axis?'#mobile-stick':classic?'[data-action='+action+']':'[data-touch='+action+']';
    const p=down?await point(select,axis?(code==='KeyA'?-.32:.32):0):null;
    return finger(code,down,p);
  }
  code=remapped[code]??code;
  if(code==='MouseRight')return send('Input.dispatchMouseEvent',{
    type:down?'mousePressed':'mouseReleased',x:width/2,y:height/2,
    button:'right',buttons:down?2:0,clickCount:1
  });
  const key=({Space:' ',ShiftLeft:'Shift',Escape:'Escape'})[code]??code.slice(-1).toLowerCase();
  await send('Input.dispatchKeyEvent',{type:down?'keyDown':'keyUp',key,code});
}
// Read the warm strip in a screen capture, including actual lens, grading,
// motion and text. Do not inspect 3D material values or the ground truth.
async function screenChoice(i) {
  const began=performance.now();
  const area=await read('document.querySelector("canvas").getBoundingClientRect().toJSON()');
  const pic=await send('Page.captureScreenshot',{format:'jpeg',quality:94});
  const jpeg=Buffer.from(pic.data,'base64');
  const {createCanvas,loadImage}=await import('@napi-rs/canvas');
  const photo=await loadImage(jpeg);
  const c=createCanvas(640,360).getContext('2d');
  c.drawImage(photo,area.x,area.y,area.width,area.height,0,0,640,360);
  function amber(x) {
    const {data}=c.getImageData(x-46,classic?61:82,92,54);
    let score=0;
    for(let j=0;j<data.length;j+=4) {
      const r=data[j],g=data[j+1],b=data[j+2];
      if(r>183&&g>107&&b<g+4)score+=Math.max(0,r-b-4);
    }
    return score;
  }
  const left=amber(226),right=amber(414);
  (summary.optical??=[]).push({i,left,right,readMs:Math.round(performance.now()-began)});
  if(env.NO_SHOTS!=='1')shots.set('sign-'+(1+i),jpeg);
  assert.ok(Math.max(left,right)>1.5*Math.min(left,right),
    'ambiguous junction '+(i+1)+' '+left+' vs '+right);
  return left>right?-1:1;
}
// The external volume can stall on a large flush. Keep at most one JPEG
// per named shot in RAM and write them only after controls have stopped.
const shots=new Map();
async function shot(name) {
  if(shots.has(name)||env.NO_SHOTS==='1')return;
  const jpg=await send('Page.captureScreenshot',{format:'jpeg',quality:93});
  shots.set(name,Buffer.from(jpg.data,'base64'));
}
async function size(w,h) {
  await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:touch});
}
const summary={edition:classic?'Classic':'3D',width,height,touch,packaged,player,failures};
const saveKey=classic?'last-light-v3':'last-light-3d-v1';
const save=()=>read('localStorage.getItem("'+saveKey+'")');
try{
  let port;
  for(let i=0;i<90;i++){
    try{port=Number((await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]);break;}
    catch{await delay(90);}
  }
  assert.ok(port);
  const tabs=await(await fetch('http://127.0.0.1:'+port+'/json')).json();
  socket=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
  await new Promise((ok,no)=>{socket.onopen=ok;socket.onerror=no;});
  socket.onmessage=({data})=>{
    const msg=JSON.parse(data),r=pending.get(msg.id);
    if(r){clearTimeout(r.alarm);pending.delete(msg.id);msg.error?r.no(Error(msg.error.message)):r.ok(msg.result);}
    if(msg.method==='Runtime.exceptionThrown')failures.push(msg.params.exceptionDetails);
    if(msg.method==='Runtime.consoleAPICalled'&&msg.params.type==='error')failures.push(msg.params.args.map(a=>a.value));
    if(msg.method==='Network.responseReceived'&&msg.params.response.status>=400)failures.push(msg.params.response.url);
  };
  for(const domain of ['Runtime','Page','Network'])await send(domain+'.enable');
  await send('Emulation.setFocusEmulationEnabled',{enabled:true});
  if(touch)await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
  await size(width,height);
  let fixture;
  if(env.RESUME_FROM){
    fixture=JSON.parse(await readFile(env.RESUME_FROM,'utf8'));
    assert.ok(!fixture.finished&&fixture.duct?.mark===4);
    await send('Page.navigate',{url:origin+'/__private__'});
    await until('document.title==="Fresh QA profile"');
    await read('localStorage.setItem("'+saveKey+'",'+JSON.stringify(JSON.stringify(fixture))+')');
  }
  if(env.RECORD_MIX)await installMixTap(send);
  await send('Page.navigate',{url:origin+path+(touch?'?mobile=1':'')});
  await until('!!'+ref,48000);await delay(900);
  if(env.QA_LANG && !await read('document.documentElement.lang.startsWith('+JSON.stringify(env.QA_LANG)+')'))await click('#language');
  if(custom||env.DIFFICULTY && env.DIFFICULTY!=='normal'){
    await click(classic?'#settings-menu':'#settings-button');
    if(env.DIFFICULTY && env.DIFFICULTY!=='normal'){
      const radio='[name=last-light-difficulty][value='+env.DIFFICULTY+']';
      await until('!!document.querySelector('+JSON.stringify(radio)+')');
      await click(radio);
    }
    if(custom){
      await click('#player-tab-controls');
      for(const [action,code] of Object.entries({left:'KeyZ',right:'KeyX',jump:'KeyV',shift:'KeyQ'})){
        const slot='[data-bind-action='+action+'][data-bind-slot="0"]';
        await click(slot);
        await input(code,true);await input(code,false);
        await until('document.querySelector('+JSON.stringify(slot)+').textContent==="'+code.slice(-1)+'"');
      }
    }
    await click(classic?'#settings-close':'#close-panel');
  }
  const original=await save();
  if(fixture)assert.equal((await snapshot()).duct?.mark,fixture.duct.mark);
  const choice='[data-chapter-id=duct]';
  if(!classic && !touch && env.CHECK_PREVIEW==='1'){
    // Dismiss once during assembly and once after linking, then reopen.
    const initial=await snapshot();
    summary.cancelledPreviews=0;
    for(const dwell of [51,900]){
      await click('#choose-chapter');
      await until("document.getElementById('chapter-picker').open");
      const {x,y}=await point(choice);
      await send('Input.dispatchMouseEvent',{type:'mouseMoved',x,y});
      await delay(dwell);
      await click('#chapter-close');
      await until("!document.getElementById('chapter-picker').open");
      const parked=await snapshot();
      assert.equal(parked.mode,initial.mode);
      assert.equal(parked.scene,initial.scene);
      assert.equal(parked.duct?.age,initial.duct?.age);
      assert.equal(await save(),original);
      summary.cancelledPreviews++;
    }
  }
  await click(classic?'#chapters':'#choose-chapter');
  await until("!!document.querySelector('[data-chapter-id=duct]')");
  await point(choice);
  if(!touch){
    const {x,y}=await point(choice);
    await send('Input.dispatchMouseEvent',{type:'mouseMoved',x,y});await delay(570);
  }
  await shot('01-menu');
  const requested=Date.now();
  await click(choice);
  await until(ref+'.snapshot().duct?.age>.03');
  summary.chapterStartMs=Date.now()-requested;
  await delay(1740);await shot('02-drop');
  await until(ref+'.snapshot().duct?.mode==="ready"');
  await delay(350);await shot('03-ready');
  const initial=await snapshot();
  assert.equal(initial.difficulty,env.DIFFICULTY||'normal');
  assert.ok(initial.duct.practice);
  if(custom){
    summary.customPrompt=await read('document.querySelector(".duct-sub span").textContent');
    for(const label of ['Z','X','V','Q'])assert.ok(summary.customPrompt.includes(label),summary.customPrompt);
  }
  if(touch){
    await size(height,width);await delay(392);await shot('04-portrait');
    await point(classic?'[data-action=jump]':'[data-touch=jump]');
    await point(classic?'[data-action=interact]':'[data-touch=interact]');
    await point(classic?'[data-action=shift]':'[data-touch=shift]');
    if(!classic)await point('#touch-quiet');
    await size(width,height);await delay(520);
  }
  if(!touch){
    await input('Escape',true);await input('Escape',false);
    await until(ref+'.snapshot().mode==="paused"');
    const a=await snapshot();await delay(316);assert.equal((await snapshot()).duct.age,a.duct.age);
    await shot('05-paused');await click('#start');
    await until(ref+'.snapshot().mode==="playing"');
  }
  summary.frame=await read(`(()=>{
    const canvas=document.querySelector('canvas');
    const a=[],m={last:0};window.ductFrames=a;
    window.ductRaster={minWidth:canvas.width,minHeight:canvas.height,minScale:1};
    // If Chrome exposes long-animation-frame timing, separate slow JS
    // from gaps in presentation during viewport changes or capture.
    if(${env.TRACE_STALLS==='1'}&&PerformanceObserver.supportedEntryTypes.includes('long-animation-frame')){
      window.ductTasks=[];
      const watch=new PerformanceObserver(list=>{
        for(const item of list.getEntries()){
          if(window.ductTasks.length>=40){watch.disconnect();break;}
          const d=${ref}.snapshot()?.duct;
          if(d?.mode!=='run')continue;
          window.ductTasks.push({distance:d.distance,duration:item.duration,
            scripts:item.scripts.map(s=>[s.sourceURL.split('/').pop(),s.sourceFunctionName,s.duration,s.forcedStyleAndLayoutDuration])});
        }
      });
      watch.observe({type:'long-animation-frame'});
    }
    function frame(t){
      const state=${ref}.snapshot(),d=state.duct;
      if (!d)return;
      const r=window.ductRaster;
      r.minWidth=Math.min(r.minWidth,canvas.width);
      r.minHeight=Math.min(r.minHeight,canvas.height);
      r.minScale=Math.min(r.minScale,state.resolutionScale??1);
      if(m.last && d.mode==='run')a.push([t-m.last,d.distance,d.cool,d.next,d.x]);
      m.last=t;
      if(d.mode!=='clear') requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    return {w:canvas.width,h:canvas.height,difficulty:${ref}.snapshot().difficulty,lang:document.documentElement.lang,quality:document.getElementById('quality')?.value};
  })()`);
  if(!classic&&!touch){
    assert.equal(summary.frame.quality,'high');
    assert.equal(summary.frame.w,width);
    assert.equal(summary.frame.h,height);
  }
  summary.run=await playDuct({snapshot,input,classic,shift:'MouseRight',lookBack:true,wrong:Number(env.WRONG??2),
    readLamp:env.OPTICAL==='1'?screenChoice:null,
    observe:async d=>{
      const z=d.distance;
      if(d.mode==='capture'&&d.age>.79)await shot('09-capture');
      if(d.mode==='ready'&&d.attempts&&d.age>.24)await shot('10-retry');
      if(d.mode==='run'){
        if(z>3.3&&z<5.9)await shot('06-chase');
        if(z>13&&z<16)await shot('07-lamps');
        if(z>45.4&&z<46.7)await shot('08-pipe');
        // Turn upright in free space, choose a fork with the new layout,
        // then turn back before the next pipe while travel continues.
        if(touch && z>=54 && !summary.rotation){
          assert.equal(activeTouches.size,0);
          await size(height,width);
          summary.rotation=[z];
        }
        if(touch && z>61.9 && z<65)await shot('08b-upright');
        if(touch && z>=81 && summary.rotation?.length===1){
          assert.equal(activeTouches.size,0);
          await size(width,height);
          summary.rotation.push(z);
        }
        if(z>207&&z<210)await shot('11-blind');
        if(z>210.9&&z<213)await shot('11b-intercept');
        if(z>351&&z<354)await shot('12-eject');
      }
      if(d.mode==='release'){
        if(d.age>1.17)await shot('13-brake');
        if(d.age>2.67)await shot('14-retract');
        if(d.age>3.75)await shot('15-seal');
      }
    }});
  assert.equal(summary.run.shifts.length,5);
  summary.performance=await read(`(()=>{
   const a=window.ductFrames.map(f=>f[0]).sort((x,y)=>x-y);
   return {stalls:window.ductFrames.filter(f=>f[0]>34.5).slice(0,10),frames:a.length,meanFPS:1000*a.length/a.reduce((x,y)=>x+y,0),median:a[Math.floor(.5*a.length)],p95:a[Math.floor(.95*a.length)],p99:a[Math.floor(.99*a.length)],worst:a.at(-1),over33:a.filter(v=>v>33.5).length,over50:a.filter(v=>v>50.5).length};
  })()`);
  if(env.TRACE_STALLS==='1')summary.longFrames=await read('window.ductTasks||[]');
  summary.raster=await read('window.ductRaster');
  if(!classic&&!touch)assert.deepEqual(summary.raster,{minWidth:width,minHeight:height,minScale:1});
  await shot('16-result');
  assert.equal((await snapshot()).mode,'paused');
  if(env.RECORD_MIX)summary.audio=await saveMix(send,env.RECORD_MIX,35);
  await click(classic?'#leave-duct':'#leave-practice');
  assert.equal(await save(),original,'practice left save untouched');
  if(fixture){
    const parked=(await snapshot()).duct;
    assert.equal(parked.mark,fixture.duct.mark);
    assert.ok(!parked.practice && parked.mode==='ready');
    await send('Page.reload',{ignoreCache:true});
    await until('performance.getEntriesByType("navigation")[0].type==="reload" && !!'+ref+'?.snapshot()?.duct',48000);
    const reloaded=(await snapshot()).duct;
    assert.deepEqual(reloaded,parked,'F5 resumes the same lamp, side, phase and checkpoint');
    assert.equal(await save(),original,'authoritative save survived practice and reload');
    await delay(670);
    await click('#start');
    await until(ref+'.snapshot().mode==="playing"');
    await shot('17-resume');
    summary.resume=await playDuct({snapshot,input,classic,resumeAt:parked.distance});
    await until(ref+'.snapshot().mode==="won"',52000);
    await until('JSON.parse(localStorage.getItem("'+saveKey+'"))?.finished===true',10000);
    const win=await snapshot(),saved=JSON.parse(await save());
    assert.equal(win.ending,env.EXPECT_ENDING||'complete');
    assert.ok(!saved.duct);
    summary.reloadedEnding=win.ending;
    if(!classic) {
      // Winning is committed just before the projector lights up. Observe
      // the actual reel and the usable end screen after a resumed game.
      const shotsSeen=new Set();
      const max=Date.now()+52000;
      let last=0;
      do{
        const {film}=await snapshot();
        if(!film && shotsSeen.size)break;
        if(film){
          assert.equal(film.kind,win.ending);
          assert.ok(film.time>=last);
          last=film.time;
          if(film.shot)shotsSeen.add(film.shot);
        }
        await delay(62);
      }while(Date.now()<max);
      summary.resumedFilm=[...shotsSeen];
      assert.equal(summary.resumedFilm.length,win.ending==='complete'?11:7);
      await until('!'+ref+'.snapshot().film');
      await point('#replay-ending');
    }
    await delay(classic?360:1900);
    await shot('18-ending');
  }else assert.ok(!(await snapshot()).duct,'restore campaign');
  summary.multi=multi;
  if(touch){assert.equal(summary.rotation?.length,2);assert.ok(multi>=2,'two fingers at the third junction');}
  assert.deepEqual(failures,[]);
  summary.result='passed';console.log(JSON.stringify(summary));
}catch(error){
  summary.issue=String(error.stack);
  if(socket?.readyState===1){
    await shot('failed').catch(()=>{});
    summary.state=await read(ref+'?.snapshot()?.duct').catch(()=>{});
  }
  console.error(JSON.stringify(summary));process.exitCode=1;
}finally{
  socket?.close();server.close();chrome.kill();
  await Promise.race([exited,delay(2800)]);
  await rm(profile,{force:true,recursive:true,maxRetries:3,retryDelay:175});
  await writeFile(join(out,'duct-report.json'),JSON.stringify(summary,null,2));
  for(const [name,bytes] of shots)await writeFile(join(out,name+'.jpg'),bytes);
}
