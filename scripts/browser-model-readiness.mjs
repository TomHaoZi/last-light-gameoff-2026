import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, join, extname } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

// Real Chrome and the shipped textured GLBs. Only the HTTP server injects
// transfer faults; chapter selection and all gameplay use ordinary CDP input.
const root = resolve(process.env.TEST_DIST ?? 'dist');
const out = resolve(process.env.EVIDENCE_DIR ?? 'docs/evidence/rc49/model-readiness');
const sourceTree = await readFile(join(root, '3d/index.html')).then(() => true, () => false);
const entry = sourceTree ? '/3d/' : '/';
const gameFile = join(root, sourceTree ? '3d/game.js' : 'game.js');
const profile = await mkdtemp(join(tmpdir(), 'last-light-model-readiness-'));
await mkdir(out, { recursive: true });
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.m4a': 'audio/mp4' };
const deferred = () => { let resolve; const promise = new Promise(done => { resolve = done; }); return { promise, resolve }; };
let fault = null;
const requests = [];
const observer = `
import { Visual } from './visual.js';
const original = Visual.prototype.updateGhosts;
Visual.prototype.updateGhosts = function (...args) {
  const result = original.apply(this, args);
  const actors = [...this.ghosts.entries()].map(([key, actor]) => {
    let meshes=0, skins=0, culledSkins=0, textured=0, visibleMeshes=0;
    actor.group.traverse(mesh => {
      if (!mesh.isMesh) return;
      meshes++;
      if (mesh.isSkinnedMesh) { skins++; if(mesh.frustumCulled)culledSkins++; }
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      if (materials.some(material => material.map?.image?.width > 0)) textured++;
      let visible = true;
      for(let object=mesh;object;object=object.parent) if(!object.visible) visible=false;
      if(visible) visibleMeshes++;
    });
    return {key,crimson:actor.crimson,authored:!!actor.group.userData.authoredCreature,
      pose:!!actor.pose,meshes,skins,culledSkins,textured,visibleMeshes,visible:actor.group.visible,
      error:actor.assetError?.message??null};
  });
  window.__modelReadinessProbe = {scene:args[0]?.level?.id,actors};
  return result;
};
`;
const server = createServer(async (req, res) => {
  try {
    const pathname = new URL(req.url, 'http://localhost').pathname;
    if (pathname === entry + '__model_observer__.js') {
      res.setHeader('Content-Type', 'text/javascript'); res.end(observer); return;
    }
    const file = resolve(root, '.' + pathname, pathname.endsWith('/') ? 'index.html' : '');
    assert.ok(file.startsWith(root + '/'));
    res.setHeader('Content-Type', mime[extname(file)] ?? 'application/octet-stream');
    res.setHeader('Cache-Control', 'no-store');
    if (pathname.endsWith('.glb') && pathname.includes('/assets/creature/')) {
      const active = fault;
      const name = pathname.split('/').at(-1);
      const record = { scenario: active?.name, file: name, at: Date.now(), status: 200 };
      requests.push(record);
      if (active && name === active.file) {
        active.attempts++;
        record.attempt = active.attempts;
        if (!active.recovered && (active.kind === 'permanent' || active.kind === 'first503' && active.attempts === 1)) {
          record.status = 503;
          res.writeHead(503).end('Injected model transfer failure'); return;
        }
        if (!active.recovered) await active.gate.promise;
      }
    }
    if (res.destroyed) return;
    let content = await readFile(file);
    if (file === gameFile) content = Buffer.concat([Buffer.from("import './__model_observer__.js';\n"), content]);
    res.end(content);
  } catch (error) { if (!res.destroyed) res.writeHead(404).end(String(error.message)); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const origin = 'http://127.0.0.1:' + server.address().port;
const chrome = spawn(process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
  '--headless=new', '--mute-audio', '--no-first-run', '--no-default-browser-check',
  '--enable-webgl', '--ignore-gpu-blocklist', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'
], { stdio: 'ignore' });
const exited = new Promise(done => { chrome.once('exit', done); chrome.once('error', done); });
let socket, sequence = 0, failure = null;
const pending = new Map(), errors = [], shaderErrors = [], cases = [];
function send(method, params = {}) {
  return new Promise((accept, reject) => {
    const id = ++sequence;
    const timer = setTimeout(() => { pending.delete(id); reject(Error('CDP timeout ' + method)); }, 20000);
    pending.set(id, { accept, reject, timer });
    socket.send(JSON.stringify({ id, method, params }));
  });
}
async function read(expression) {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  assert.equal(result.exceptionDetails, undefined, JSON.stringify(result.exceptionDetails));
  return result.result.value;
}
async function until(check, title, timeout = 20000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    const result = typeof check === 'string' ? await read(check) : await check();
    if (result) return result;
    await delay(50);
  }
  throw Error('Timed out: ' + title);
}
const snapshot = () => read('window.lastLight3D?.snapshot()');
async function click(selector) {
  const point = await until(`(() => { const e=document.querySelector(${JSON.stringify(selector)});
    if(!e)return null;e.scrollIntoView({block:'center'});
    const r=e.getBoundingClientRect();if(!r.width||!r.height)return null;
    const x=r.x+r.width/2,y=r.y+r.height/2,hit=document.elementFromPoint(x,y);
    return hit===e||e.contains(hit)?{x,y}:null;})()`, 'click target ' + selector, 5000);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', ...point, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...point, button: 'left', clickCount: 1 });
}
const keys = { KeyW: 'w', KeyS: 's', KeyD: 'd', KeyA: 'a', KeyE: 'e', Space: ' ', Escape: 'Escape', ArrowLeft:'ArrowLeft', ArrowRight:'ArrowRight', ArrowDown:'ArrowDown', ArrowUp:'ArrowUp' };
async function input(code, down) {
  if (code !== 'MouseRight') return send('Input.dispatchKeyEvent', { type: down ? 'keyDown' : 'keyUp', code, key: keys[code] });
  await send('Input.dispatchMouseEvent', { type: down ? 'mousePressed' : 'mouseReleased', x: 640, y: 360, button: 'right', buttons: down ? 2 : 0, clickCount: 1 });
}
async function tap(code) { await input(code, true); await delay(40); await input(code, false); }
async function screenshot(name) {
  const jpeg=process.env.EVIDENCE_JPEG==='1';
  const image = await send('Page.captureScreenshot', jpeg ? { format:'jpeg', quality:85 } : { format:'png' });
  await writeFile(join(out, name + (jpeg ? '.jpg' : '.png')), Buffer.from(image.data, 'base64'));
}
function frozenPart(state) {
  return { time:state.simulationTime,x:state.x,y:state.y,z:state.z,phase:state.phase,hp:state.hp,
    deaths:state.deaths,life:state.life,figures:state.gaze?.figures.map(({key,x,y,z})=>({key,x,y,z})) };
}
async function coldChapter(chapter) {
  await send('Page.navigate', { url: 'about:blank' });
  await send('Network.clearBrowserCache');
  await send('Storage.clearDataForOrigin', { origin, storageTypes: 'local_storage' });
  await send('Page.navigate', { url: origin + entry });
  await until('Boolean(window.lastLight3D?.snapshot)', 'game module');
  await click('#choose-chapter');
  await until("document.querySelector('#chapter-picker').open", 'chapter picker');
  await click(`[data-chapter-id="${chapter}"]`);
  await until(async () => (await snapshot())?.mode === 'playing', 'practice launched');
  assert.equal((await snapshot()).scene,chapter==='crimson'?'crimson-archive':chapter);
}
async function verifyWaiting(record, kind) {
  await until(async () => (await snapshot())?.creatureAssets?.status === (kind === 'permanent' ? 'error' : 'loading'), 'model readiness gate');
  assert.equal(await read("!document.getElementById('model-loading').hidden && getComputedStyle(document.getElementById('model-loading')).display!=='none'"), true);
  const before = await snapshot();
  assert.equal(typeof before.simulationTime, 'number', 'diagnostics expose actual simulation time');
  await read("document.querySelector('canvas').focus()");
  await input('KeyW', true);
  for (const code of ['Space','KeyE','MouseRight']) await tap(code);
  await delay(350);
  const waiting = await snapshot();
  assert.deepEqual(frozenPart(waiting), frozenPart(before), 'loading cannot advance time, movement, phase, HP or ghosts');
  assert.equal(waiting.mode, 'playing');
  record.frozenBefore = frozenPart(before); record.frozenAfterInput = frozenPart(waiting);
  record.waitingAssets = waiting.creatureAssets;
  await screenshot(record.name + '-waiting');
  if (kind === 'permanent') {
    assert.equal(fault.attempts, 2, 'automatic retries are bounded');
    await input('KeyW', false);
    await click('#model-back');
    await until(async () => (await snapshot()).mode === 'paused', 'model error back button');
    assert.deepEqual(frozenPart(await snapshot()), frozenPart(before));
    await click('#start');
    await until(async () => (await snapshot()).mode === 'playing', 'return to model error gate');
    await input('KeyW', true);
    fault.recovered = true;
    await click('#model-retry');
  } else {
    fault.recovered = true;
    fault.gate.resolve();
  }
  await until(async () => (await snapshot())?.creatureAssets?.status === 'ready', 'model retry became ready', 30000);
  // The normal chapter reveal deliberately holds simulation for its first
  // 0.40 s. That presentation resumes only after loading, and is not a stall.
  await until(async () => (await snapshot()).simulationTime > before.simulationTime + .05, 'simulation resumes after the reveal', 4000);
  const resumed = await snapshot();
  await input('KeyW', false);
  for (const field of ['x','y','z','phase','hp','deaths']) assert.equal(resumed[field], before[field], 'waiting input must not queue: ' + field);
  assert.equal(resumed.life, 'alive');
  assert.equal(resumed.mode, 'playing');
  assert.ok(resumed.simulationTime > before.simulationTime, 'simulation resumes after the model is ready');
  assert.equal(await read("document.getElementById('model-loading').hidden"), true);
  record.resumed = resumed;
  record.attempts = fault.attempts;
}
async function modelProof(record) {
  await until("window.__modelReadinessProbe?.actors.some(a=>a.authored&&a.skins>0&&a.textured>0)", 'real textured skeleton');
  let model = await read('window.__modelReadinessProbe');
  assert.ok(model.actors.every(a => a.authored && a.skins > 0 && a.textured > 0 && !a.error), JSON.stringify(model));
  // Office spawn is behind partitions. Walk the existing first corridor with
  // ordinary controls before requiring a live visible model, preserving culling.
  if (record.chapter === 'office' && (!model.actors.some(a=>a.visibleMeshes>0) || record.kind === 'delay')) {
    for (const [axis,target] of [['z',34.8],['x',27.6],['z',6]]) {
      const start = await snapshot();
      const sign = Math.sign(target - start[axis]);
      if (Math.abs(target-start[axis]) < .1) continue;
      const code = axis === 'x' ? (sign > 0 ? 'KeyD' : 'KeyA') : (sign > 0 ? 'KeyS' : 'KeyW');
      await input(code, true);
      try {
        await until(async () => {
          const s=await snapshot();assert.equal(s.life,'alive','normal Office corridor stays safe');
          return (target-s[axis])*sign<.08;
        },'Office corridor '+axis+' '+target,12000);
      } finally { await input(code,false); }
    }
    const player=await snapshot();
    const ghost=player.gaze.figures.filter(g=>g.active).sort((a,b)=>Math.hypot(a.x-player.x,a.z-player.z)-Math.hypot(b.x-player.x,b.z-player.z))[0];
    const yaw=Math.atan2(ghost.x-player.x,player.z-ghost.z);
    const initial=Math.atan2(Math.sin(yaw-player.yaw),Math.cos(yaw-player.yaw));
    const key=initial>0?'ArrowRight':'ArrowLeft';
    await input(key,true);
    try {
      await until(async()=>{
        const s=await snapshot();
        return Math.atan2(Math.sin(yaw-s.yaw),Math.cos(yaw-s.yaw))*Math.sign(initial)<.04;
      },'look toward visible Office figure',3500);
    } finally { await input(key,false); }
    model=await read('window.__modelReadinessProbe');
  }
  assert.ok(model.actors.some(a=>a.visibleMeshes>0),'at least one active textured model is visible in the scene');
  record.models = model;
  await screenshot(record.name + '-ready');
}

try {
  let port;
  for (let attempt = 0; attempt < 80; attempt++) {
    try { port = Number((await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]); break; }
    catch { await delay(100); }
  }
  assert.ok(port, 'Chrome started');
  const tabs = await (await fetch('http://127.0.0.1:' + port + '/json')).json();
  socket = new WebSocket(tabs.find(tab => tab.type === 'page').webSocketDebuggerUrl);
  await new Promise((done, fail) => { socket.onopen = done; socket.onerror = fail; });
  socket.onmessage = event => {
    const message = JSON.parse(event.data), request = pending.get(message.id);
    if (request) {
      clearTimeout(request.timer); pending.delete(message.id);
      message.error ? request.reject(Error(JSON.stringify(message.error))) : request.accept(message.result);
    } else if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails);
    else if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
      const text = message.params.args.map(arg => arg.value ?? arg.description ?? '').join(' ');
      if (/THREE|shader|WebGLProgram|GL_INVALID/i.test(text)) shaderErrors.push(text.slice(0, 2000));
    }
  };
  await send('Runtime.enable'); await send('Page.enable'); await send('Network.enable');
  await send('Network.setCacheDisabled', { cacheDisabled: true });
  await send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  const selected = process.env.MODEL_SCENARIO?.split(',');
  // The roof has six workers in two phases. A slow response should fit
  // exactly six imported rigs. A failed one must expose six local rigs.
  for (const kind of ['delay', 'permanent']) {
    const name = 'roof-' + kind;
    if (selected && !selected.includes(name)) continue;
    fault = { name, kind, file: 'late-worker-shift.glb', attempts: 0, recovered: false, gate: deferred() };
    const record = { name, chapter: 'roof', kind, passed: false };
    cases.push(record);
    await coldChapter('roof');
    if (kind === 'delay') await verifyWaiting(record, kind);
    await until(async () => (await snapshot()).simulationTime > .3, 'workers ready for active play');
    await until('window.__modelReadinessProbe?.actors.length === 6', 'all six workers present');
    const visible = async () => {
      const model = await read('window.__modelReadinessProbe');
      assert.ok(model.actors.every(a => a.skins && a.authored === (kind === 'delay') && !a.error));
      const keys = model.actors.filter(a => a.visibleMeshes > 0).map(a => a.key);
      assert.ok(keys.length > 0, 'activated workers have visible geometry');
      return keys;
    };
    record.day = await visible();
    await tap('MouseRight');
    await until(async () => (await snapshot()).phase === 'night', 'the other workers appear');
    await delay(280);
    record.night = await visible();
    assert.equal(new Set([...record.day, ...record.night]).size, 6);
    record.models = await read('window.__modelReadinessProbe');
    record.attempts = fault.attempts;
    assert.equal(record.attempts, 1);
    assert.deepEqual(errors, []);
    assert.deepEqual(shaderErrors, []);
    await screenshot(name + '-night');
    record.passed = true;
    console.log(JSON.stringify({ name, passed: true, day: record.day, night: record.night }));
  }
  for (const chapter of ['office','crimson']) for (const kind of ['delay','first503','permanent']) {
    const name = chapter + '-' + kind;
    if (selected && !selected.includes(name)) continue;
    fault = { name, kind, file: 'archive-nurse-rounds.glb', attempts: 0, recovered: false, gate: deferred() };
    const record = { name, chapter, kind, passed: false };
    cases.push(record);
    await coldChapter(chapter);
    await verifyWaiting(record, kind);
    await modelProof(record);
    assert.equal(fault.attempts, kind === 'delay' ? 1 : kind === 'first503' ? 2 : 3);
    assert.deepEqual(errors, []); assert.deepEqual(shaderErrors, []);
    record.passed = true;
    console.log(JSON.stringify({name,passed:true,attempts:fault.attempts,models:record.models.actors}));
  }
  for (const chapter of ['office','crimson']) {
    const name=chapter+'-unrelated503';
    if(selected&&!selected.includes(name))continue;
    // The two nurses share one asset. A department-worker failure, not a
    // deliberately failed request for that same nurse, is the unrelated case.
    fault={name,kind:'permanent',file:'late-worker-shift.glb',attempts:0,recovered:false,gate:deferred()};
    const record={name,chapter,kind:'unrelated503',passed:false};cases.push(record);
    await coldChapter(chapter);
    await until(async()=> (await snapshot()).creatureAssets?.status==='ready','active chapter independent of the other model');
    assert.equal(await read(`import(${JSON.stringify(entry+'creature.js')}).then(m=>m.preloadCreatureAsset())`),false);
    assert.equal(fault.attempts,1,'department worker preload failed once without consuming the nurse retry budget');
    const before=await snapshot();
    await until(async()=> (await snapshot()).simulationTime>before.simulationTime+.05,'unrelated failure leaves simulation running',4000);
    const after=await snapshot();
    assert.equal(after.creatureAssets.status,'ready');assert.equal(after.hp,before.hp);assert.equal(after.life,'alive');
    assert.ok(after.simulationTime>before.simulationTime,'unrelated failure does not freeze this chapter');
    assert.equal(await read("document.getElementById('model-loading').hidden"),true);
    await modelProof(record);
    record.activeAssets=after.creatureAssets;record.attempts=fault.attempts;record.passed=true;
    assert.deepEqual(errors,[]);assert.deepEqual(shaderErrors,[]);
    console.log(JSON.stringify({name,passed:true,unrelatedAttempts:fault.attempts}));
  }
} catch (error) {
  failure = { message: error.message, stack: error.stack };
  try { failure.snapshot = await snapshot(); failure.models = await read('window.__modelReadinessProbe'); await screenshot('failure'); } catch {}
  process.exitCode = 1;
} finally {
  fault?.gate.resolve();
  await writeFile(join(out, 'report.json'), JSON.stringify({ passed: !failure && cases.length > 0 && cases.every(c=>c.passed), cases, requests, errors, shaderErrors, failure }, null, 2));
  if (!failure) for(const extension of ['png','jpg']) await rm(join(out, 'failure.'+extension), { force:true });
  socket?.close(); chrome.kill(); server.closeAllConnections(); server.close();
  await exited;
  await rm(profile, { recursive:true, force:true, maxRetries:3, retryDelay:100 });
}
if (failure) console.error(failure.message);
