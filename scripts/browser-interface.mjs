import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createServer} from 'node:http';
import {mkdtemp, mkdir, readFile, writeFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve, join, extname} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';

const root = resolve(process.env.TEST_DIST ?? 'dist');
const out = resolve(process.env.EVIDENCE_DIR ?? 'docs/evidence/rc47/interface');
const editions = process.env.INTERFACE_EDITION ? [process.env.INTERFACE_EDITION] : ['3d', 'classic'];
assert.ok(editions.every(edition => ['3d', 'classic'].includes(edition)), 'Unknown interface edition');
await mkdir(out, {recursive:true});
const profile = await mkdtemp(join(tmpdir(), 'last-light-interface-'));
const types = {'.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.m4a':'audio/mp4'};
const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url, 'http://localhost').pathname;
    const file = resolve(root, '.' + path, path.endsWith('/') ? 'index.html' : '');
    assert.ok(file.startsWith(root + '/'));
    res.setHeader('Content-Type', types[extname(file)] ?? 'application/octet-stream');
    res.end(await readFile(file));
  } catch { res.writeHead(404).end(); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const origin = 'http://127.0.0.1:' + server.address().port;
const chrome = spawn(process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ['--headless=new','--mute-audio','--no-first-run','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'], {stdio:'ignore'});
const exited = new Promise(done => chrome.once('exit',done));
let socket, sequence=0;
const pending = new Map(), errors=[], checks=[], launches=[];
function send(method, params={}) {
  return new Promise((accept,reject) => {
    const id=++sequence;
    const timer=setTimeout(()=>{pending.delete(id);reject(Error('CDP timeout '+method));},15000);
    pending.set(id,{accept,reject,timer});
    socket.send(JSON.stringify({id,method,params}));
  });
}
async function read(expression) {
  const result=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
  assert.equal(result.exceptionDetails,undefined,JSON.stringify(result.exceptionDetails));
  return result.result.value;
}
async function until(expression) {
  for(let attempt=0;attempt<180;attempt++) {
    if(await read(expression))return;
    await delay(100);
  }
  throw Error('Not ready '+expression);
}
async function click(selector) {
  const point=await read(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()`);
  await send('Input.dispatchMouseEvent',{type:'mousePressed',...point,button:'left',clickCount:1});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',...point,button:'left',clickCount:1});
}
async function screenshot(name) {
  const image=await send('Page.captureScreenshot',{format:'png'});
  await writeFile(join(out,name+'.png'),Buffer.from(image.data,'base64'));
}
async function assertClassicOverlayHidden(label) {
  const overlay = await read(`(() => {
    const element = document.getElementById('overlay');
    return {
      mode: window.lastLight.snapshot().mode,
      scene: window.lastLight.snapshot().scene?.id ?? null,
      hiddenClass: element.classList.contains('hidden'),
      display: getComputedStyle(element).display,
      boxes: element.getClientRects().length,
      titleBoxes: document.getElementById('start').getClientRects().length,
      menuLayout: document.body.matches('.classic-mobile:has(#overlay[data-mode=menu]:not(.hidden))')
    };
  })()`);
  assert.equal(overlay.mode, 'playing', label);
  assert.equal(overlay.hiddenClass, true, label);
  assert.equal(overlay.display, 'none', label + JSON.stringify(overlay));
  assert.equal(overlay.boxes, 0, label);
  assert.equal(overlay.titleBoxes, 0, label);
  assert.equal(overlay.menuLayout, false, label);
  return overlay;
}

async function assertPointerTarget(selector) {
  const target = await read(`(() => {
    const element = document.querySelector(${JSON.stringify(selector)});
    element.scrollIntoView({block: 'center'});
    const rect = element.getBoundingClientRect();
    const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
    return { selector: ${JSON.stringify(selector)},
      width: rect.width, height: rect.height,
      hit: hit?.id || hit?.tagName,
      reachable: hit === element || element.contains(hit)
    };
  })()`);
  assert.ok(target.width > 0 && target.height > 0 && target.reachable, JSON.stringify(target));
  return target;
}

async function verifyClassicLaunch(entry, launch, width, height) {
  // Unload first so an old page cannot save again after clearing the private
  // profile's authoritative IndexedDB slot and its localStorage mirror.
  await send('Page.navigate', {url: 'about:blank'});
  await until("location.href==='about:blank'");
  await send('Storage.clearDataForOrigin', {origin, storageTypes: 'local_storage,indexeddb'});
  await send('Emulation.setDeviceMetricsOverride', {width, height, deviceScaleFactor: 1, mobile: false});
  await send('Page.navigate', {url: origin + entry});
  await until("window.lastLight?.snapshot().mode==='menu'");
  await click(launch === 'mobile' ? '#play-mobile' : '#start');
  await until("window.lastLight.snapshot().mode==='playing'");
  const opening = await assertClassicOverlayHidden(launch + ' opening ' + width);
  assert.equal(opening.scene, 'clock', 'Every launch must exercise the fresh opening');
  await until("!window.lastLight.snapshot().scene");
  const playing = await assertClassicOverlayHidden(launch + ' playing ' + width);
  const controls = [];
  if (launch === 'mobile') {
    for (const action of ['left', 'right', 'jump', 'shift', 'interact']) {
      controls.push(await assertPointerTarget('[data-action=' + action + ']'));
    }
  } else {
    controls.push(await assertPointerTarget('#game'));
  }
  const shift = launch === 'mobile' ? '[data-action=shift]' : '#shift-button';
  const before = await read('window.lastLight.snapshot().phase');
  await assertPointerTarget(shift);
  await click(shift);
  await until(`window.lastLight.snapshot().phase!==${JSON.stringify(before)}`);
  await read("document.querySelector('.cabinet').scrollIntoView({block:'center'})");
  await screenshot('classic-playing-' + launch + '-' + width);
  await click('#pause-button');
  await until("window.lastLight.snapshot().mode==='paused'");
  const paused = await read(`(() => {
    const overlay = document.getElementById('overlay');
    return {display: getComputedStyle(overlay).display,
      mode: overlay.dataset.mode, story: document.getElementById('card-copy').getClientRects().length};
  })()`);
  assert.notEqual(paused.display, 'none');
  assert.equal(paused.mode, 'paused');
  assert.ok(paused.story > 0, 'Pause narrative remains accessible');
  await click('#start');
  await until("window.lastLight.snapshot().mode==='playing'");
  await assertClassicOverlayHidden(launch + ' resumed ' + width);
  if (launch === 'mobile') {
    // Pause preserves the remaining 0.24 s phase cooldown. Let it expire in simulation time.
    const resumedAt = await read('window.lastLight.snapshot().time');
    await until(`window.lastLight.snapshot().time>=${resumedAt + .25}`);
    const phase = await read('window.lastLight.snapshot().phase');
    await read("document.querySelector('[data-action=shift]').focus()");
    await send('Input.dispatchKeyEvent', {type:'keyDown', code:'Space', key:' ', windowsVirtualKeyCode:32, text:' '});
    await send('Input.dispatchKeyEvent', {type:'keyUp', code:'Space', key:' ', windowsVirtualKeyCode:32});
    await until(`window.lastLight.snapshot().phase!==${JSON.stringify(phase)}`);
  }
  launches.push({launch, width, height, opening, playing, controls, paused});
}

try {
  let port;
  for(let attempt=0;attempt<80;attempt++) {
    try {port=Number((await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]);break;} catch {await delay(100);}
  }
  assert.ok(port,'Chrome startup');
  const tabs=await(await fetch('http://127.0.0.1:'+port+'/json')).json();
  socket=new WebSocket(tabs.find(tab=>tab.type==='page').webSocketDebuggerUrl);
  await new Promise((done,fail)=>{socket.onopen=done;socket.onerror=fail;});
  socket.onmessage=event=>{
    const message=JSON.parse(event.data), request=pending.get(message.id);
    if(request){clearTimeout(request.timer);pending.delete(message.id);message.error?request.reject(Error(JSON.stringify(message.error))):request.accept(message.result);}
    else if(message.method==='Runtime.exceptionThrown')errors.push(message.params.exceptionDetails);
  };
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Emulation.setFocusEmulationEnabled',{enabled:true});
  for(const edition of editions) {
    const sourceTree=await readFile(join(root,'3d/index.html')).then(()=>true,()=>false);
    const entry=edition==='3d'?(sourceTree?'/3d/':'/'):(sourceTree?'/':'/classic/');
    await send('Page.navigate',{url:origin+entry});
    await until(edition==='3d'?'Boolean(window.lastLight3D?.snapshot)':'Boolean(window.lastLight?.snapshot)');
    if(edition==='classic') {
      const sample="({time:window.lastLight.snapshot().time,image:document.getElementById('game').toDataURL()})";
      const before=await read(sample);
      await delay(600);
      const after=await read(sample);
      assert.equal(after.time,before.time,'Menu preview must not advance gameplay');
      assert.notEqual(after.image,before.image,'Classic menu scenery must animate');
    }
    for(const [width,height] of [[1440,900],[390,844],[844,390],[320,568]]) {
      await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
      await delay(180);
      const menu=edition==='3d'?'.menu-actions':'.title-actions';
      const layout=await read(`(()=>{const buttons=[...document.querySelectorAll('${menu} button,${menu} a')].filter(e=>e.getClientRects().length);return{viewport:innerWidth,width:document.documentElement.scrollWidth,buttons:buttons.map(e=>{const r=e.getBoundingClientRect();return{id:e.id,left:r.left,right:r.right,width:r.width,height:r.height}})}})()`);
      assert.ok(layout.width<=width+1,JSON.stringify({edition,width,layout}));
      for(const button of layout.buttons){assert.ok(button.left>=-1&&button.right<=width+1&&button.width>=44&&button.height>=40,JSON.stringify({edition,width,button}));}
      await screenshot(edition+'-menu-'+width);
      await click(edition==='3d'?'#settings-button':'#settings-menu');
      const dialog=edition==='3d'?'#panel':'#settings';
      await until(`document.querySelector('${dialog}').open`);
      const panel=await read(`(()=>{const e=document.querySelector('${dialog}'),r=e.getBoundingClientRect();return{left:r.left,right:r.right,top:r.top,bottom:r.bottom,client:e.clientWidth,scroll:e.scrollWidth}})()`);
      assert.ok(panel.left>=-1&&panel.right<=width+1&&panel.top>=-1&&panel.bottom<=height+1&&panel.scroll<=panel.client+1,JSON.stringify({edition,width,panel}));
      await screenshot(edition+'-settings-'+width);
      await click(edition==='3d'?'#close-panel':'#settings-close');
      checks.push({edition,width,height,menu:layout.buttons,panel});
    }
    if(edition==='classic') {
      for (const [width, height] of [[1440,900],[390,844],[844,390],[320,568]]) {
        for (const launch of ['desktop', 'mobile']) {
          await verifyClassicLaunch(entry, launch, width, height);
        }
      }
    }
  }
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({passed:true,layouts:checks.length,launches:launches.length,errors}));
} finally {
  await writeFile(join(out,'report.json'),JSON.stringify({checks,launches,errors},null,2));
  socket?.close();chrome.kill();server.close();
  await exited;
  await rm(profile,{recursive:true,force:true,maxRetries:3,retryDelay:100});
}
