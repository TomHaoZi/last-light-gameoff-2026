import {clickVisible} from './browser-click.mjs';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createServer} from 'node:http';
import {mkdtemp, mkdir, readFile, writeFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve, join, extname} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';

const root = resolve(process.env.TEST_DIST ?? 'dist');
const out = resolve(process.env.EVIDENCE_DIR ?? 'outputs/checks/interface');
const editions = process.env.INTERFACE_EDITION ? [process.env.INTERFACE_EDITION] : ['3d', 'classic'];
assert.ok(editions.every(edition => ['3d', 'classic'].includes(edition)), 'Unknown interface edition');
await mkdir(out, {recursive:true});
const profile = await mkdtemp(join(tmpdir(), 'last-light-interface-'));
const types = {'.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.m4a':'audio/mp4','.webp':'image/webp','.svg':'image/svg+xml'};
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
  ['--headless=new','--disable-component-update','--disable-background-networking','--disable-sync','--mute-audio','--no-first-run','--disable-gpu-shader-disk-cache','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'], {stdio:'ignore'});
const exited = new Promise(done => chrome.once('exit',done));
let socket, sequence=0;
const pending = new Map(), errors=[], checks=[], launches=[];
function send(method, params={}) {
  return new Promise((accept,reject) => {
    const id=++sequence;
    const timer=setTimeout(()=>{pending.delete(id);reject(Error('CDP timeout '+method));},method==='Page.navigate'?60000:15000);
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
const click=selector=>clickVisible(read,send,selector);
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

async function press(code,vk) {
  for (const type of ['keyDown','keyUp']) {
    // Chrome activates a focused button on a carriage return keypress.
    const text=code==='Enter' && type==='keyDown' ? '\r' : '';
    await send('Input.dispatchKeyEvent',{type,code,key:code,windowsVirtualKeyCode:vk,text});
  }
}
async function view(edition,language,width,height) {
  const first=edition==='3d';
  const menu=first?'.menu-actions':'.title-actions';
  const id=[edition,language,width,height].join('-');
  await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
  await delay(160);
  const home = await read(`(()=>{
    const rect=e=>{
      const {left,top,width,height}=e.getBoundingClientRect();
      const hit=document.elementFromPoint(left+width/2,top+height/2);
      return {id:e.id,left,top,width,height,clickable:e.contains(hit),extra:e.scrollWidth-e.clientWidth};
    };
    const surface=document.querySelector('${first?'#intro':'#overlay'}');
    const selector='${menu} button,${menu} a,#language,#mute,#sound,.tools button';
    return {
      buttons:[...document.querySelectorAll(selector)].filter(e=>e.getClientRects().length).map(rect),
      extraX:surface.scrollWidth-surface.clientWidth,
      extraY:surface.scrollHeight-surface.clientHeight,
      watch:getComputedStyle(document.querySelector('.relic')).backgroundImage.includes('watch.webp'),
      artwork:[...document.querySelectorAll('.press,.cover-art')].every(e=>getComputedStyle(e).pointerEvents==='none')
    };
  })()`);
  assert.ok(home.extraX<=1 && home.extraY<=1 && home.artwork && home.watch,id+JSON.stringify(home));
  for (const b of home.buttons) {
    assert.ok(b.left>=-1&&b.top>=-1&&b.left+b.width<=width+1&&b.top+b.height<=height+1&&
      b.width>=40&&b.height>=40&&b.clickable&&b.extra<=1,id+JSON.stringify(b));
  }
  await press('Home',36);
  assert.equal(await read('document.activeElement.id'),'start');
  if(width===1440||width===390)await screenshot(id+'-home');
  const checkPanels=[1440,390,844,320].includes(width);
  const panels=[];
  if (checkPanels) {
    if (width===1440) {
      const row=await read(`(()=>{const b=document.getElementById('play-mobile').getBoundingClientRect();return{x:b.x+b.width/2,y:b.y+b.height/2}})()`);
      await send('Input.dispatchMouseEvent',{type:'mouseMoved',...row});
      await until("document.getElementById('play-mobile').hasAttribute('data-hand')");
      await press('ArrowUp',38);
      assert.equal(await read('document.activeElement.id'),first?'classic-link':'play-3d');
    }
    await press('End',35);
    assert.equal(await read('document.activeElement.id'),first?'settings-button':'settings-menu');
    await press('Enter',13);
    const dialog=first?'#panel':'#settings';
    await until("document.querySelector('"+dialog+"').open");
    for (const tab of ['difficulty','controls']) {
      await click(dialog+' .player-settings-tab:'+(tab==='difficulty'?'first':'last')+'-child');
      await delay(130);
      const r=await read(`(()=>{
        const e=document.querySelector('${dialog}'),box=e.getBoundingClientRect();
        return {left:box.left,right:box.right,top:box.top,bottom:box.bottom,extra:e.scrollWidth-e.clientWidth};
      })()`);
      panels.push({tab,...r});
      assert.ok(r.left>=-1&&r.right<=width+1&&r.top>=-1&&r.bottom<=height+1&&r.extra<=1,id+JSON.stringify(r));
      if(width===1440||width===390)await screenshot(id+'-'+tab);
    }
    await click(first?'#close-panel':'#settings-close');
    await click(first?'#choose-chapter':'#chapters');
    const book=first?'#chapter-picker':'#visit-dialog';
    await until("document.querySelector('"+book+"').open");
    const hand=()=>read("Array.from(document.querySelectorAll('dialog[open] [data-hand]'),el=>el.dataset.chapterId)");
    await press('Home',36);
    assert.deepEqual(await hand(),['boiler']);
    if(first){
      for(const chapter of ['office','crimson','annex','roof','duct']){
        await press('ArrowDown',40);
        assert.deepEqual(await hand(),[chapter]);
        if(width===1440&&language==='en')await screenshot(id+'-'+chapter);
      }
      await press('ArrowDown',40);
      assert.deepEqual(await hand(),['boiler']);
      await press('ArrowUp',38);
      assert.deepEqual(await hand(),['duct']);
    }
    if(width===1440||width===390)await screenshot(id+'-chapter');
    await click(first?'#chapter-close':'#visit-close');
    await until("!document.querySelector('dialog[open]')");
  }
  checks.push({edition,language,width,height,home,panels});
}

async function verifyClassicLaunch(entry, launch, width, height) {
  // Unload first so an old page cannot save again after clearing the private
  // profile's authoritative IndexedDB slot and its localStorage mirror.
  await send('Page.navigate', {url: 'about:blank'});
  await until("location.href==='about:blank'");
  await send('Storage.clearDataForOrigin', {origin, storageTypes: 'local_storage,indexeddb'});
  await send('Emulation.setDeviceMetricsOverride', {width, height, deviceScaleFactor: 1, mobile: false});
  await send('Page.navigate', {url: origin + entry});
  await until("document.readyState==='complete' && window.lastLight?.snapshot().mode==='menu'");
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
    const card = overlay.querySelector('.postcard');
    const hasBar = node => ['auto','scroll'].includes(getComputedStyle(node).overflowX)
        && node.scrollWidth > node.clientWidth;
    return {display: getComputedStyle(overlay).display, horizontalBar:hasBar(card)||hasBar(overlay),
      nestedScroll: getComputedStyle(card).overflowY !== 'visible',
      mode: overlay.dataset.mode, story: document.getElementById('card-copy').getClientRects().length};
  })()`);
  assert.notEqual(paused.display, 'none');
  assert.equal(paused.mode, 'paused');
  assert.equal(paused.horizontalBar, false, 'The choice underline should not produce a scrollbar');
  assert.equal(paused.nestedScroll, false, 'Short screens scroll as a single page');
  assert.ok(paused.story > 0, 'Pause narrative remains accessible');
  for(const button of ['#start','#settings-menu','#journal','#chapters','#restart'])await assertPointerTarget(button);
  await screenshot('classic-paused-' + launch + '-' + width);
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
    for(const language of ['en','zh']) {
      if(!await read("document.documentElement.lang.startsWith('"+language+"')"))await click('#language');
      await until("document.documentElement.lang.startsWith('"+language+"')");
      for (const [width,height] of [[1440,900],[960,540],[320,568],[390,844],[844,390],
          [568,320],[1280,640],[768,1024],[1024,768],[2560,1440]]) {
        await view(edition,language,width,height);
      }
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
} catch(error) {
  if(socket?.readyState===1){
    await screenshot('stopped').catch(()=>{});
    console.error(await read('({width:innerWidth,height:innerHeight,mode:window.lastLight?.snapshot()?.mode,focus:document.activeElement?.id})').catch(()=>null));
  }
  throw error;
} finally {
  await writeFile(join(out,'report.json'),JSON.stringify({checks,launches,errors},null,2));
  socket?.close();chrome.kill();server.close();
  await exited;
  await rm(profile,{recursive:true,force:true,maxRetries:3,retryDelay:100});
}
