// Isolated Google Chrome, no changes to the user's save or devtools session.
// Run from the project root. Fixed poses and menu chapter entries are not campaigns.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdir, mkdtemp, readFile, rm, writeFile, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { installMixTap, saveMix } from './record-browser-mix.mjs';
import { REEL } from '../dist/3d/last-minute.js';
import { tracePermanentFloor } from './trace-static-light.mjs';
import { measureCast, measureFilmBounds } from './measure-cast.mjs';

const root = resolve(process.env.TEST_DIST || 'dist');
const out = resolve(process.env.PROOF || 'outputs/film-lab');
const mode = process.argv[2] || 'tour';
const touch = process.env.MOBILE === '1';
const w = +(process.env.QA_WIDTH || 2560),
  h = +(process.env.QA_HEIGHT || 1440);
const profile = await mkdtemp(join(tmpdir(), 'last-light-film-chrome-'));
const entry = (await stat(join(root, '3d/index.html')).catch(() => null)) ? '/3d/' : '/';
const errors = [],
  warnings = [],
  events = [],
  report = { mode, viewport: [w, h], events, errors, warnings };
const mime = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.glb': 'model/gltf-binary',
  '.webp': 'image/webp',
  '.m4a': 'audio/mp4',
  '.jpg': 'image/jpeg',
  '.png': 'image/png'
};
const server = createServer(async (req, res) => {
  const name = new URL(req.url, 'http://localhost').pathname;
  if (name === '/__profile__')
    return res.setHeader('Content-Type', 'text/html').end('<title>Isolated film QA</title>');
  if (name === '/favicon.ico') return res.writeHead(204).end();
  try {
    const file = resolve(root, '.' + decodeURIComponent(name), name.endsWith('/') ? 'index.html' : '');
    assert.ok(file.startsWith(root + '/'));
    const payload = await readFile(file);
    if (process.env.BLOCK_ART && name.endsWith(process.env.BLOCK_ART)) return res.writeHead(404).end();
    res.setHeader('Content-Type', mime[extname(file)] || 'application/octet-stream');
    res.end(payload);
  } catch {
    errors.push('Missing ' + name);
    res.writeHead(404).end();
  }
});
await mkdir(out, { recursive: true });
const preview = process.env.QA_PREVIEW === '1';
if (preview) assert.ok(!process.env.TEST_DIST && !process.env.BLOCK_ART, 'Preview serves the current source without fault injection');
else await new Promise((r) => server.listen(0, '127.0.0.1', r));
const origin = 'http://127.0.0.1:' + (preview ? 8786 : server.address().port);
const profileURL = origin + (preview ? '/__qa_profile__' : '/__profile__');
const chrome = spawn(
  process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  [
    '--headless=new',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--no-first-run',
    '--no-default-browser-check',
    '--mute-audio',
    '--remote-debugging-port=0',
    '--user-data-dir=' + profile,
    'about:blank'
  ],
  { stdio: 'ignore' }
);
const exit = new Promise((r) => {
  chrome.once('exit', r);
  chrome.once('error', r);
});
const deadline = setTimeout(() => chrome.kill('SIGKILL'), Number(process.env.LIMIT || 195) * 1000);
let socket,
  seq = 0;
const pending = new Map();
const call = (method, params = {}) =>
  new Promise((yes, no) => {
    const id = ++seq;
    const limit = setTimeout(() => {
      pending.delete(id);
      no(Error('No CDP response: ' + method));
    }, 35000);
    pending.set(id, (v) => {
      clearTimeout(limit);
      if (v.error) no(Error(JSON.stringify(v.error)));
      else yes(v.result);
    });
    socket.send(JSON.stringify({ id, method, params }));
  });
async function read(expression) {
  const { result, exceptionDetails } = await call('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true
  });
  if (exceptionDetails) throw Error(exceptionDetails.exception?.description || exceptionDetails.text);
  return result.value;
}
const until = async (check, label, max = 20000) => {
  const end = Date.now() + max;
  do {
    const result = await check();
    if (result) return result;
    await wait(22);
  } while (Date.now() < end);
  throw Error('Timeout ' + label);
};
const snap = () => read('window.lastLight3D?.snapshot()');
async function shot(name) {
  const { data } = await call('Page.captureScreenshot', { format: 'jpeg', quality: 94 });
  await writeFile(join(out, name + '.jpg'), Buffer.from(data, 'base64'));
}
async function click(selector) {
  const q = JSON.stringify(selector);
  const coords = await read(
    '(()=>{const el=document.querySelector(' +
      q +
      ');if(!el) return null;el.scrollIntoView({block:"center",behavior:"instant"});const r=el.getBoundingClientRect();const x=r.x+r.width/2,y=r.y+r.height/2;return {x,y,ok:el.contains(document.elementFromPoint(x,y))};})()'
  );
  assert.ok(coords?.ok, 'Can click ' + selector + ' ' + JSON.stringify(coords));
  if (touch) {
    await call('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: coords.x, y: coords.y, id: 1 }]
    });
    await wait(59);
    await call('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    return;
  }
  for (const type of ['mousePressed', 'mouseReleased'])
    await call('Input.dispatchMouseEvent', { type, x: coords.x, y: coords.y, button: 'left', clickCount: 1 });
}
async function key(code, down) {
  const value = { Space: ' ', KeyW: 'w', KeyD: 'd', KeyM: 'm', KeyE: 'e' }[code] || code;
  await call('Input.dispatchKeyEvent', { type: down ? 'keyDown' : 'keyUp', code, key: value });
}
async function tap(code) {
  if (code === 'MouseRight') {
    for (const type of ['mousePressed', 'mouseReleased'])
      await call('Input.dispatchMouseEvent', {
        type,
        x: w * 0.5,
        y: h * 0.5,
        button: 'right',
        buttons: type === 'mousePressed' ? 2 : 0,
        clickCount: 1
      });
  } else {
    await key(code, true);
    await wait(34);
    await key(code, false);
  }
}
async function load(ending) {
  await call('Page.navigate', { url: profileURL });
  await until(() => read('document.title===' + JSON.stringify(preview ? 'Private test profile' : 'Isolated film QA')), 'setup');
  if (ending) {
    const fixture = {
      schema: 1,
      chapter: 2,
      finished: true,
      powered: ending === 'complete',
      work: { 0: ['A', 'B', 'C'], 1: ['A', 'B', 'C'], 2: ['A', 'B', 'C'] },
      evidence: ending === 'complete' ? ['0/1', '0/2', '1/1', '1/2', '2/1', '2/2'] : []
    };
    await read('localStorage.setItem("last-light-3d-v1",' + JSON.stringify(JSON.stringify(fixture)) + ')');
  }
  await read(
    'localStorage.setItem("last-light-3d-v1-settings",JSON.stringify(' +
      JSON.stringify({
        lang: process.env.QA_LANG || 'en',
        quality: 'high',
        adaptive: false,
        reduced: !!process.env.REDUCED
      }) +
      '))'
  );
  await call('Page.navigate', { url: origin + entry });
  await until(async () => (await snap())?.webgl, 'WebGL ready');
  await read(
    `import("./visual.js").then(({Visual}) => {
      const draw = Visual.prototype.render;
      window.frames = [];
      Visual.prototype.render = function(s,dt,...args) {
        const start = performance.now();
        const result = draw.call(this,s,dt,...args);
        window.view = this;
        window.play = s;
        if (window.collect && frames.length < 1600) frames.push({
          start, scene:s.level.id, dt:args[0]??dt, night:s.night, cpu:performance.now()-start,
          yaw:s.yaw, life:s.life, fw:this.frameTarget.width, fh:this.frameTarget.height,
          quality:this.renderQuality, scale:this.frameBudget.scale, sim:s.time
        });
        return result;
      };
      return true;
    })`
  );
  await until(() => read('!!window.view'), 'observing frames');
  report.renderer = await read(
    '(()=>{const gl=view.renderer.getContext(),dbg=gl.getExtension("WEBGL_debug_renderer_info");return dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):"WebGL2"})()'
  );
}
async function sample(id) {
  if (process.env.PROFILE) {
    await call('Profiler.enable');
    await call('Profiler.setSamplingInterval', { interval: 250 });
    await call('Profiler.start');
  }
  if (process.env.TRACE_MESH)
    await read(`(()=>{
    const r=view.renderer, draw=r.renderBufferDirect;
    window.breakdown={};
    r.renderBufferDirect=function(cam,scene,geo,mat,object,group){
      if(window.collect && frames.length%20===2){
        const key=frames.length, b=breakdown[key]??={tris:0,draws:0,shadow:0,groups:{}};
        const n=(object.isInstancedMesh?object.count:1)*(group?.count||geo.index?.count||geo.attributes.position?.count||0)/3;
        const name=object.parent?.name||object.userData.shellProfile||object.name||mat.name||'generic';
        if(mat.isMeshDepthMaterial)b.shadow+=n;
        b.tris+=n;b.draws++;b.groups[name]=(b.groups[name]||0)+n;
      }
      return draw.apply(this,arguments)
    };
    window.releaseTrace=()=>{r.renderBufferDirect=draw};return true;
  })()`);
  await read('window.frames=[];window.collect=true');
  await key('ArrowRight', true);
  await wait(950);
  const toggle = await read('frames.length');
  const before = await snap();
  if (id !== 'crimson') await tap('MouseRight');
  await wait(1450);
  await key('ArrowRight', false);
  await wait(380);
  const fs = await read('window.collect=false;frames');
  if (process.env.PROFILE) {
    const { profile: cpu } = await call('Profiler.stop');
    await call('Profiler.disable');
    await writeFile(join(out, id + '.cpuprofile'), JSON.stringify(cpu));
  }
  if (process.env.TRACE_MESH) {
    const info = await read('releaseTrace();breakdown');
    await writeFile(join(out, id + '-draws.json'), JSON.stringify({ fs, info }, null, 2));
  }
  const ticks = fs.slice(1).map((f) => 1000 * f.dt);
  const render = fs.map((f) => f.cpu);
  const after = await snap();
  // The archive stays dark. A turn alone cannot measure a phase change.
  if (id === 'crimson') assert.deepEqual([before.phase, after.phase], ['night', 'night']);
  else assert.notEqual(after.phase, before.phase, 'Did not shift in ' + id);
  assert.ok(
    fs.length > 35 && fs.every((f) => f.fw === w && f.fh === h && f.scale === 1 && f.quality === 'high')
  );
  const pct = (list, n) => {
    const sorted = list.slice().sort((a, b) => a - b);
    return +sorted[Math.floor((list.length - 1) * n)].toFixed(2);
  };
  const row = {
    id,
    frames: fs.length,
    p50: pct(ticks, 0.5),
    p95: pct(ticks, 0.95),
    p99: pct(ticks, 0.99),
    max: pct(ticks, 1),
    over33: ticks.filter((x) => x > 33.5).length,
    cpuP95: pct(render, 0.95),
    phase: [before.phase, after.phase],
    peakNearShift: id === 'crimson' ? null : pct(ticks.slice(toggle - 1, toggle + 12), 1),
    life: after.life,
    deaths: after.deaths,
    rotation: Math.abs(fs.at(-1).yaw - fs[0].yaw),
    width: w,
    height: h
  };
  events.push(row);
  console.log(JSON.stringify(row));
}
async function tour() {
  await load();
  if (process.env.TIMINGS)
    await read(`import('./audio.js').then(({HorrorAudio})=>{
    window.parallelCompile=view.renderer.extensions.has('KHR_parallel_shader_compile');
    const draw=view.renderer.renderBufferDirect;
    window.costs=[];
    for(const k of ['start','initialize','loadRecordings']) {
      const f = HorrorAudio.prototype[k];
      HorrorAudio.prototype[k] = function(...args) {
        const start = performance.now(), result = f.apply(this,args);
        costs.push([Math.round(start), Math.round(performance.now()-start),'sound.'+k]);
        return result;
      };
    }
    view.renderer.renderBufferDirect=function(cam,scene,geo,mat,obj,group){
      const start=performance.now(),result=draw.apply(this,arguments),ms=performance.now()-start;
      if(ms>=3&&costs.length<300)costs.push([Math.round(start),Math.round(ms),mat.name||mat.type,obj.name||geo.name||obj.parent?.name]);
      return result;
    };
    const proto=Object.getPrototypeOf(view);
    for(const k of ['load','clearStage','makeMaterials','makeSceneDoors','makeArrivalLift','makeSkyline','makePropClusters','bakeLight','makeParticles','resize','linkIncomingMaterials']){
      const f=proto[k];proto[k]=function(){
        const start=performance.now(),result=f.apply(this,arguments),ms=performance.now()-start;
        if(ms>=2)costs.push([Math.round(start),Math.round(ms),k]);
        return result;
      }
    }
    return true;
  })`);
  report.entries = [];
  for (const name of (process.env.FLOORS || 'boiler,office,crimson,roof,annex').split(',')) {
    await click('#choose-chapter');
    if (process.env.ENTRY_PROFILE) {
      await call('Profiler.enable');
      await call('Profiler.setSamplingInterval', { interval: 250 });
      await call('Profiler.start');
    }
    await read(
      'window.addEventListener("pointerdown",()=>{window.frames=[];window.collect=true;window.confirmAt=performance.now()},{capture:true,once:true});true'
    );
    await click('[data-chapter-id="' + name + '"]');
    await until(async () => {
      const s = await snap();
      return s?.mode === 'playing' && s.creatureAssets?.status === 'ready';
    }, 'practising ' + name);
    await wait(2750);
    if (process.env.ENTRY_PROFILE) {
      const { profile } = await call('Profiler.stop');
      await call('Profiler.disable');
      await writeFile(join(out, name + '-cold.cpuprofile'), JSON.stringify(profile));
    }
    const entry = await read('window.collect=false;({at:confirmAt,frames})');
    const destination = { crimson: 'crimson-archive', annex: 'backrooms' }[name] || name;
    const draws = entry.frames.filter((f) => f.scene === destination);
    assert.ok(draws.length, 'First draw must belong to ' + destination);
    const firstTick = draws.find((f) => f.sim > 0);
    report.entries.push({
      name,
      at: Math.round(entry.at),
      firstDrawMS: Math.round(draws[0].start - entry.at + draws[0].cpu),
      firstSimulationMS: firstTick ? Math.round(firstTick.start - entry.at) : null,
      slow: entry.frames
        .filter((f) => f.dt > 0.0335)
        .map((f) => [Math.round(f.start - entry.at), Math.round(f.dt * 1000), Math.round(f.cpu)])
    });
    await shot(name + '-entry');
    if (process.env.SURVEY) {
      const sites = await read(`import('three').then(T=>{
        const pieces=[],g=view.stage, origin=view.decoded.spawn;
        g.updateMatrixWorld(true);
        const relative=p=>[p.x-origin.x,p.y,p.z-origin.z].map(n=>+n.toFixed(3));
        const box=new T.Box3(),m=new T.Matrix4(),n=new T.Matrix4();
        g.traverse(mesh=>{
          if(!mesh.isMesh||mesh.isSkinnedMesh||mesh.material.transparent)return;
          const geo=mesh.geometry;if(!geo.boundingBox)geo.computeBoundingBox();
          const key=[mesh.parent.name,mesh.name,mesh.material.name].filter(Boolean).join('/');
          if(!key)return;
          for(let j=0;j<(mesh.isInstancedMesh?mesh.count:1);j++){
            if(mesh.isInstancedMesh){mesh.getMatrixAt(j,m);n.multiplyMatrices(mesh.matrixWorld,m)}
            else n.copy(mesh.matrixWorld);
            box.copy(geo.boundingBox).applyMatrix4(n);
            if(box.min.x>origin.x+9||box.max.x<origin.x-9||box.max.z<origin.z-8||box.min.z>origin.z+5)continue;
            pieces.push([key,relative(box.min),relative(box.max)]);
          }
        });
        return pieces;
      })`);
      await writeFile(join(out, name + '-fittings.json'), JSON.stringify(sites));
    }
    if (!['annex'].includes(name)) {
      await wait(250);
      await sample(name);
      await shot(name + '-turn');
      if (name === 'roof' && process.env.RAIN_SURVEY) {
        await key('ArrowDown', true);
        await wait(537);
        await key('ArrowDown', false);
        for (let i = 0; i < 9; i++) {
          await shot('reflection-' + i);
          await key('ArrowRight', true);
          await wait(83);
          await key('ArrowRight', false);
          await wait(81);
        }
      }
    }
    await tap('Escape');
    await until(async () => (await snap()).mode === 'paused', 'pause practice');
  }
  if (process.env.TIMINGS) {
    report.costs = await read('window.costs');
    report.parallelCompile = await read('window.parallelCompile');
  }
}
// Render the same state twice in the same JavaScript task. Only the static
// batch flags change. Both samples include an updated PCF shadow map and
// the final fog, atmospheric shafts and colour grade.
function compareInterior(pose) {
  const { view, play } = window;
  const { renderer, interiorBatches } = view;
  const state = { ...play, ...pose, mode: 'playing', life: 'alive', shiftFx: 0 };
  const { info } = renderer;
  const gl = renderer.getContext(),
    w = gl.drawingBufferWidth,
    h = gl.drawingBufferHeight;
  const size = w * h;
  const pixels = new Uint32Array(size);
  const reference = new Uint32Array(size);
  function draw(buffer) {
    info.reset();
    renderer.shadowMap.needsUpdate = true;
    view.drawScene(state, state.time, true);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(buffer.buffer));
    return { triangles: info.render.triangles, calls: info.render.calls };
  }
  view.render(state, 1 / 60);
  const hidden = interiorBatches.batches.flatMap((batch) => batch.instances.filter((mesh) => !mesh.visible));
  const reset = info.autoReset;
  info.autoReset = false;
  let live, all;
  try {
    live = draw(pixels);
    for (const mesh of hidden) mesh.visible = true;
    all = draw(reference);
  } finally {
    for (const mesh of hidden) mesh.visible = false;
    info.autoReset = reset;
  }
  let different = 0;
  let hash = 0x811c9dc5;
  for (let i = 0; i < size; i++) {
    const a = pixels[i],
      b = reference[i];
    hash = Math.imul(hash ^ a, 0x1000193);
    if (a !== b) different++;
  }
  return {
    pose,
    w,
    h,
    live,
    all,
    hidden: hidden.length,
    hash: (hash >>> 0).toString(16),
    different,
    gl: gl.getError()
  };
}

async function interiors() {
  // Feed in a campaign recorded by browser-3d-shortcuts.mjs. Sample both
  // phases at the same positions, plus oblique views across lift sockets.
  assert.ok(process.env.CAMPAIGN, 'Set CAMPAIGN to the recorded frames.json');
  await load();
  const data = JSON.parse(await readFile(process.env.CAMPAIGN, 'utf8'));
  const points = data.frames.map((row) => Object.fromEntries(data.columns.map((k, i) => [k, row[i]])));
  const stride = 3;
  for (const name of ['boiler', 'office']) {
    await click('#choose-chapter');
    await click('[data-chapter-id="' + name + '"]');
    await until(async () => {
      const s = await snap();
      return s?.mode === 'playing' && s.creatureAssets?.status === 'ready';
    }, 'practising ' + name);
    await wait(3380);
    await read(
      'Promise.all([view.environmentReady,view.surfacesReady,view.sourcedDoorsReady,view.phasePrograms,view.workstationsReady]).then(()=>true)'
    );
    await tap('Escape');
    await until(async () => (await snap()).mode === 'paused', 'pause practice');
    const marked = new Set();
    const poses = [];
    for (const { scene, ride, x, z, yaw, life } of points) {
      if (scene !== name || ride || life !== 'alive') continue;
      const cell = [Math.floor(x / stride), Math.floor(z / stride)].join('/');
      if (marked.has(cell)) continue;
      marked.add(cell);
      const turn = marked.size * Math.PI * (3 - Math.sqrt(5));
      const pitch = ((marked.size % 3) - 1) * 0.16;
      for (const night of [false, true]) poses.push({ x, z, yaw: yaw + turn, pitch, night });
    }
    assert.ok(marked.size > 10, 'Need a full traversal of ' + name);
    const lifts = await read(
      'view.liftPortals.map(({tile:{x,z}, face:[dx,dz]})=>({x,z,yaw:Math.atan2(dx,-dz)}))'
    );
    for (const pose of lifts)
      for (const night of [false, true])
        for (const turn of [0, 0.46, -0.46, Math.PI]) {
          poses.push({ ...pose, yaw: pose.yaw + turn, night, pitch: 0 });
        }
    const results = [];
    for (const pose of poses) {
      const row = await read('(' + compareInterior.toString() + ')(' + JSON.stringify(pose) + ')');
      assert.equal(row.gl, 0);
      assert.deepEqual([row.w, row.h], [w, h]);
      assert.ok(row.live.triangles > 1000 && row.live.triangles <= row.all.triangles);
      results.push(row);
    }
    events.push({ name, results });
    assert.ok(
      results.some((row) => row.live.triangles < row.all.triangles),
      'No hidden geometry in ' + name
    );
    console.log(name, results.length, 'poses', results.filter((r) => r.different).length, 'mismatches');
  }
  assert.equal(events.flatMap((e) => e.results).filter((r) => r.different).length, 0);
}

async function bake() {
  await load();
  for (const name of (process.env.FLOORS || 'boiler,office,crimson,roof').split(',')) {
    assert.ok(['boiler', 'office', 'crimson', 'roof'].includes(name));
    await click('#choose-chapter');
    await click('[data-chapter-id="' + name + '"]');
    await until(async () => {
      const s = await snap();
      return s?.mode === 'playing' && s.creatureAssets.status === 'ready';
    }, 'mounted');
    await wait(1600);
    const { url, ...stats } = await read('(' + tracePermanentFloor.toString() + ')()');
    assert.ok(url.startsWith('data:image/webp;base64,') && stats.faces > 100000);
    await writeFile(join(out, name + '-occlusion.webp'), Buffer.from(url.split(',')[1], 'base64'));
    events.push({ name, ...stats });
    console.log(name, stats);
    await tap('Escape');
    await until(async () => (await snap()).mode === 'paused', 'pause bake');
  }
}
async function pixelScreening() {
  const prefix = entry === '/3d/' ? '/' : '/classic/';
  const language = process.env.QA_LANG || 'zh';
  report.scope = 'Chrome canvas proofs, isolated story time samples';
  await call('Page.navigate', { url: profileURL });
  await until(() => read('document.title===' + JSON.stringify(preview ? 'Private test profile' : 'Isolated film QA')), 'setup');
  const proof = await read(`(async()=>{
    document.documentElement.lang=${JSON.stringify(language)};
    const base=${JSON.stringify(prefix)};
    const [{Art},{Simulation},{freshSave},{SCENES},{beginScene,updateScene}]=await Promise.all(
      ['art','simulation','save','chapters','cinema'].map(name=>import(base+name+'.js')));
    const el=document.createElement('canvas');el.width=480;el.height=270;
    const g=el.getContext('2d',{alpha:false});document.body.append(el);
    g.font='13px monospace';
    const glyph=word=>{g.fillStyle='#10253c';g.fillRect(0,0,40,20);
      g.fillStyle='#ffe6ac';g.fillText(word,1,16);return el.toDataURL()};
    const fonts=glyph('留')!==glyph('班')&&glyph('夜')!==glyph('间');
    const art=new Art(el);art.sheet=new Image();art.sheet.src=base+'classic-castings.png';await art.sheet.decode();
    const sim=new Simulation(freshSave());sim.mode='playing';sim.lang=document.documentElement.lang;
    sim.reducedEffects=${!!process.env.REDUCED};
    window.generate=(id,beat,at)=>{
      if(id==='room'){
        sim.loadSector(Math.floor(beat/6),beat%6);sim.mode='playing';sim.time=1.51;sim.night=!!at;sim.phaseMix=at;
      }else{
        const full=id==='ending-complete';
        sim.progress.evidence=full?['fire-order','gary-lamp','public-list','handover','evacuation','emergency-circuit']:[];
        sim.events=full?['record-corrected','emergency-light']:[];
        beginScene(sim,id);
        const limit=Math.ceil(SCENES[id].length*4.2*120)+1;
        for(let i=0;i<limit&&sim.scene&&(sim.scene.beat<beat||sim.scene.time<at);i++)updateScene(sim,{},1/120);
        if(!sim.scene||sim.scene.beat!==beat)throw Error('story seek failed');
      }
      art.render(sim,1/60);
      return el.toDataURL().split(',')[1];
    };
    return {fonts,counts:Object.fromEntries(Object.entries(SCENES).map(([k,v])=>[k,v.length]))};
  })()`);
  assert.ok(proof.fonts, 'CJK glyphs are distinct');
  report.glyphs = proof.fonts;
  const times = (process.env.TIMES || '1.43,2.94').split(',').map(Number);
  for (const [id, count] of Object.entries({ ...proof.counts, room: 18 })) {
    for (let beat = 0; beat < count; beat++) {
      for (const t of id === 'room' ? [0, 1] : times) {
        const base64 = await read('generate(' + JSON.stringify(id) + ',' + beat + ',' + t + ')');
        await writeFile(join(out, id + '-' + beat + '-' + t + '.png'), Buffer.from(base64, 'base64'));
      }
    }
    events.push({ id, count });
  }
}
// Capture the *first* live frame too. The playhead has already been detached
// at this point, so film-only timing would miss a hitch as input returns.
async function handoff() {
  await load();
  await read(`(()=>{
    window.handoffFrames=[];window.slowDraws=[];
    const renderer=view.renderer,draw=renderer.renderBufferDirect;
    const original=view.render;
    let prior,cut=false;
    requestAnimationFrame(function track(t){
      const snap=lastLight3D.snapshot(), f=snap.film;
      if(f)cut=true;
      if(cut&&prior&&handoffFrames.length<4200)
        handoffFrames.push([Math.round(t),+(t-prior).toFixed(2),f?.shot||f?.status||'game',+snap.simulationTime.toFixed(3)]);
      prior=t;
      if(handoffFrames.length<4200)requestAnimationFrame(track);
    });
    if(${Boolean(process.env.TIMINGS)}){
      renderer.renderBufferDirect=function(...args){
        const start=performance.now();
        const result=draw.apply(this,args);
        const ms=performance.now()-start;
        if(ms>1.1&&slowDraws.length<90){
          slowDraws.push([Math.round(start),+ms.toFixed(2),args[4].name||args[4].parent?.name,
            args[3].name,args[3].type,args[3].map?.image?.width,args[2].attributes.position.count]);
        }
        return result;
      };
      for(const key of ['render','prepareLanding','linkIncomingMaterials','updateLights','updateProps','resize','preparePhasePrograms']){
        const fn=view[key];
        if(!fn)continue;
        view[key]=function(...args){
          const start=performance.now(),out=fn.apply(this,args),ms=performance.now()-start;
          if(ms>3)reviewTimes.push([key,Math.round(start),+ms.toFixed(1)]);
          return out;
        }
      }
    }
    return true;
  })()`);
  await click('#start');
  await until(async () => (await snap()).film?.time > 0.08, 'first shot');
  if (process.env.EARLY_SKIP) await tap('Enter');
  await until(async () => !(await snap()).film, 'end of opening', 32000);
  await until(async () => (await snap()).simulationTime > 0.18, 'game advances');
  await tap('MouseRight');
  await until(async () => (await snap()).phase === 'night', 'night handoff');
  await wait(900);
  report.frames = await read('handoffFrames');
  report.draws = await read('slowDraws');
  assert.ok(report.frames.some((r) => r[2] === 'game'));
  for (const phase of ['loading', 'story', 'game']) {
    const times = report.frames
      .filter((f) => (['game', 'loading'].includes(f[2]) ? f[2] : 'story') === phase)
      .map((f) => f[1])
      .sort((a, b) => a - b);
    if (times.length)
      report.events.push({
        phase,
        frames: times.length,
        p95: times[Math.floor(times.length * 0.95)],
        max: times.at(-1)
      });
  }
  console.log(report.events);
}
async function classicSpeech() {
  report.scope = 'Classic boiler recording fixture, real pause and resume controls';
  await installMixTap(call);
  await call('Page.navigate', { url: origin + (entry === '/3d/' ? '/' : '/classic/') });
  await until(() => read('!!window.lastLight'), 'Classic menu');
  await read(`import('./audio.js').then(({ Sound }) => {
    const start = Sound.prototype.start;
    Sound.prototype.start = function(...args) {
      window.reviewSound = this;
      return start.apply(this, args);
    };
  })`);
  await click('#start');
  const playing = () => read('lastLight.snapshot().mode === "playing"');
  await until(playing, 'Classic play');
  await read('reviewSound.playGuidance("boiler")');
  await until(() => read('!!reviewSound.officeVoice?.source'), 'Classic instructions');
  const seconds = await read('reviewSound.officeVoice.source.buffer.duration');
  let pauseTime = 0;
  for (const fraction of [0.25, 0.61]) {
    const target = seconds * fraction;
    await until(
      () =>
        read(`!!reviewSound.officeVoice && reviewSound.ctx.currentTime - reviewSound.officeVoice.at +
        reviewSound.officeVoice.offset >= ${target}`),
      'Classic reached spoken cue',
      6000
    );
    await tap('Escape');
    await until(() => read('lastLight.snapshot().mode === "paused"'), 'Classic pause');
    const cursor = await read('reviewSound.pausedVoice?.offset');
    assert.ok(cursor >= target && cursor < target + 0.25);
    const pauseAt = await read('reviewSound.ctx.currentTime');
    await wait(475);
    await click('#start');
    await until(playing, 'Classic resume');
    const offset = await read('reviewSound.officeVoice?.offset');
    assert.equal(offset, cursor);
    pauseTime += (await read('reviewSound.officeVoice.at')) - pauseAt;
    events.push(offset);
  }
  assert.ok(events[1] > events[0] + 1.15);
  await until(() => read('!reviewSound.officeVoice'), 'Classic guide complete');
  await wait(250);
  report.speech = { seconds, pauseTime };
  report.mix = await saveMix(call, out, seconds + pauseTime);
}

async function resumeSpeech() {
  await installMixTap(call);
  await load();
  await read(`import('./audio.js').then(({ HorrorAudio }) => {
    const start = HorrorAudio.prototype.playDialogue;
    const stop = HorrorAudio.prototype.stopDialogue;
    window.speech = [];
    HorrorAudio.prototype.playDialogue = function(...args) {
      const source = start.apply(this, args);
      if (source) speech.push({ at: this.dialogueStartedAt, offset: args[3], channel: args[1] });
      return source;
    };
    HorrorAudio.prototype.stopDialogue = function(source) {
      if (source && speech.length) speech.at(-1).stop = this.context.currentTime;
      return stop.call(this, source);
    };
  })`);
  await click('#start');
  await until(async () => (await snap()).film?.time > 0.2, 'opening');
  await tap('Enter');
  for (const [index, ms] of [850, 1120].entries()) {
    await until(() => read('speech.length === ' + (index + 1)), 'boiler voice');
    await wait(ms);
    await tap('Escape');
    await until(async () => (await snap()).mode === 'paused', 'pause');
    assert.equal(await read('document.querySelector("#dialogue").hidden'), true);
    await wait(545);
    await click('#start');
  }
  await until(() => read('speech.length === 3'), 'second resume');
  await until(async () => !(await snap()).dialogue.id, 'finished guide');
  const list = await read('speech');
  assert.equal(list.length, 3);
  assert.equal(list[0].offset, 0);
  for (const [i, next] of list.slice(1).entries()) {
    const previous = list[i];
    const spoken = previous.offset + previous.stop - previous.at;
    assert.ok(Math.abs(spoken - next.offset) < 0.01);
    assert.ok(next.at > previous.stop + 0.44);
  }
  report.events.push(...list);
  report.mix = await saveMix(call, out, 5);
  console.log(JSON.stringify(list));
}

async function playback(kind) {
  const intro = kind === 'opening';
  report.scope = intro
    ? 'Fresh profile opening'
    : 'Reopening an isolated completed-save fixture, not a campaign';
  await installMixTap(call);
  await load(intro ? null : kind);
  const original = await read('localStorage.getItem("last-light-3d-v1")');
  if (!intro) assert.equal((await snap()).ending, kind);
  await read(`window.movieFrames=[];
    requestAnimationFrame(function collect(t){
      const s=lastLight3D.snapshot(),film=s.film;
      if(film&&movieFrames.length<5000)movieFrames.push([t,film.time,film.shot,s.simulationTime,s.life,s.dialogue.id,s.dialogue.playing,s.mode,s.phase]);
      requestAnimationFrame(collect);
    });`);
  await click(intro ? (process.env.MOBILE ? '#play-mobile' : '#start') : '#replay-ending');
  if (process.env.BLOCK_ART) {
    await until(async () => {
      const s = await snap();
      return !s.film && s.mode === 'playing' && s.simulationTime > 0.15;
    }, 'fallback started');
    assert.equal((await snap()).life, 'alive');
    return;
  }
  await until(async () => (await snap()).film?.time > 0.11, 'story playing');
  if (touch) {
    await wait(545);
    await shot('touch-first');
    if (process.env.ROTATE) {
      await call('Emulation.setDeviceMetricsOverride', {
        width: h,
        height: w,
        deviceScaleFactor: 1,
        mobile: true
      });
      await wait(423);
      await shot('touch-rotated');
      assert.ok((await snap()).film?.time > 0.61, 'rotation keeps the story running');
    }
    if (process.env.SKIP) {
      await click('#memory-skip');
      await until(async () => !(await snap()).film, 'touch skip');
      assert.equal((await snap()).life, 'alive');
      await wait(720);
      if (intro) {
        await click('#touch-shift');
        await until(async () => (await snap()).phase === 'night', 'touch Shift after skipping');
        await shot('touch-shift');
      }
      report.skippedByTouch = true;
      return;
    }
  }
  if (process.env.INTERRUPT) {
    await tap('Escape');
    await until(async () => (await snap()).mode === 'paused', 'pause');
    const stopped = await snap();
    await wait(351);
    assert.equal(stopped.film.time, (await snap()).film.time);
    await click('#start');
    await until(async () => (await snap()).film?.time > stopped.film.time + 0.1, 'resume');
    await tap('Enter');
    await until(async () => !(await snap()).film, 'skipped film');
    await tap('MouseRight');
    await until(
      async () => (await snap()).phase === 'night',
      'first post-skip simulation tick switches phase',
      1400
    );
    assert.equal((await snap()).deaths, 0);
    report.interrupt = true;
    return;
  }
  const stills = (process.env.SAMPLES || '').split(',').filter(Boolean).map(Number);
  await until(
    async () => {
      const s = await snap();
      if (!s.film) return true;
      if (stills.length && s.film.time > stills[0]) {
        const stamp = stills.shift();
        await shot(kind + '-' + s.film.shot + '-' + stamp);
      }
      return false;
    },
    'movie completed',
    45000
  );
  const frames = await read('movieFrames');
  const last = frames.at(-1);
  assert.ok(last[1] > REEL[kind] - 0.15);
  const shots = [...new Set(frames.map((f) => f[2]).filter(Boolean))];
  const spoken = [...new Set(frames.filter((f) => f[6]).map((f) => f[5]))];
  const gaps = frames
    .slice(1)
    .map((f, i) => f[0] - frames[i][0])
    .sort((a, b) => a - b);
  assert.ok(frames.every((f) => f[3] === last[3] && f[4] === 'alive' && f[8] === last[8]));
  assert.equal(original, await read('localStorage.getItem("last-light-3d-v1")'));
  const summary = {
    kind,
    shots,
    spoken,
    frames: frames.length,
    readyAfterMS: Math.round(frames.find((f) => f[2])[0] - frames[0][0]),
    slow: frames
      .map((f, i) => [f[1], f[2], f[0] - (frames[i - 1]?.[0] ?? f[0])])
      .filter((r) => r[2] > 33.5)
      .slice(0, 24),
    p50: gaps[Math.floor(0.5 * gaps.length)],
    p95: gaps[Math.floor(0.95 * gaps.length)],
    max: gaps.at(-1)
  };
  console.log(JSON.stringify(summary));
  events.push(summary);
  if (process.env.TIMINGS) report.timings = await read('window.reviewTimes');
  assert.ok(spoken.includes('film-' + (intro ? 'evacuate' : kind === 'complete' ? 'recovered' : 'farewell')));
  await wait(intro ? 4450 : 2510);
  report.mix = await saveMix(call, out, REEL[kind] - 0.25);
  await shot(kind + '-after');
  if (intro) {
    const s = await snap();
    assert.ok(s.life === 'alive' && s.simulationTime > 1);
    if (touch) await click('#touch-shift');
    else await tap('MouseRight');
    await until(async () => (await snap()).phase === 'night', 'game controls restored');
  } else {
    assert.equal((await snap()).ending, kind);
    await click('#replay-ending');
    await until(async () => (await snap()).film?.time > 0.14, 'replay');
    await click('#memory-skip');
    await until(async () => !(await snap()).film, 'skip ending');
    await click('#reenter-building');
    await until(async () => (await snap()).mode === 'playing', 're-entry');
  }
}
// Feed both finishing shaders the same authored HDR frames and depth.
// Read immediately, before the browser can discard the drawing buffer.
async function readExposure(kind, time, phase) {
  const { view, selectTake } = window;
  const { renderer, grade, frameTarget } = view;
  const gl = renderer.getContext();
  const { width, height } = frameTarget;
  async function capture() {
    const rgba = new Uint8Array(width * height * 4);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
    if (gl.getError() !== gl.NO_ERROR) throw Error('Frame readback failed');
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', rgba));
    return Array.from(digest, value => value.toString(16).padStart(2, '0')).join('');
  }
  const { shot } = selectTake(kind, time);
  const print = capture();
  const finalSamples = gl.getParameter(gl.SAMPLES);
  renderer.setRenderTarget(frameTarget);
  const sceneSamples = gl.getParameter(gl.SAMPLES);
  renderer.setRenderTarget(null);
  // Exercise night, an injury and a shift. Exclude shafts from a different,
  // still moving room so both visits have identical inputs.
  const u = grade.uniforms;
  u.effects.value = 1;
  u.night.value = u.blood.value = u.bloodMoon.value = phase;
  u.shift.value = phase === 0.5 ? 0.55 : 0;
  u.life.value = phase === 0.25 ? 0.36 : 0;
  u.lifeJitter.value = u.life.value * 0.012;
  u.bloodEdge.value = phase === 0.25 ? 0.6 : 0;
  u.hitPulse.value = u.bloodEdge.value * 0.3;
  u.shafts.value = 0;
  renderer.render(view.postScene, view.postCamera);
  const screen = capture();
  return {
    kind, time, phase, shot, sceneSamples, finalSamples, pixels: width * height,
    requestedSamples: frameTarget.samples, print: await print, grade: await screen
  };
}

async function stills() {
  await load();
  // Art inspection: evaluate the same render code at particular times.
  // There is no game input or story progress in this mode.
  await read(`(async()=>{
    const {stageLastMinute}=await import('./film-stage.js');
    const {lastMinute}=await import('./last-minute.js');
    document.querySelector('#stage').querySelectorAll(':scope > :not(canvas)').forEach(el=>el.style.setProperty('display','none','important'));
    const stage=await stageLastMinute(view);
    window.filmStage=stage;
    let contact=null;
    if (${!!process.env.PIN_FRAME}) {
      const [{drawScene},{drawSignal},{tapes}]=await Promise.all(['tape-door','tape-signal','tape-log'].map(n=>import('./'+n+'.js')));
      const image=document.createElement('canvas');image.width=640;image.height=360;
      const frame=${Number(process.env.PIN_FRAME || 0)}, c=image.getContext('2d'), tape=tapes.get('Screening');
      c.save();drawScene(c,frame/24,false);c.restore();drawSignal(c,frame/24,false,tape,'zh',true);
      contact={image,frame,tape};
    }
    window.selectTake=(kind,time,reduced=false)=>{
      const f=lastMinute(kind,time,reduced,${JSON.stringify(process.env.QA_LANG || 'en')},${process.env.POWER === '1'},${Number(process.env.RECORDS || 0)},contact);
      view.render=()=>stage.render(f,'high');
      view.render();
      const {head,group}=stage.cast.players[0];
      const [,one,two]=stage.cast.players;
      const joint=(who,j)=>who.sides[j].knuckle.getWorldPosition(head.position.clone());
      const hold=one.group.visible&&two.group.visible?
        joint(one,1).distanceTo(joint(two,0)):null;
      return {shot:f.shot,camera:stage.camera.position.toArray(),resolution:[view.frameTarget.width,view.frameTarget.height],
        hold,gary:group.visible?{face:head.getWorldPosition(head.position.clone()).toArray(),
          direction:head.getWorldDirection(head.position.clone()).toArray()}:null};
    };
    return true;
  })()`);
  if (mode === 'resolve') {
    report.context = await read('view.renderer.getContext().getContextAttributes()');
    assert.equal(await read('view.renderQuality'), 'high');
    const takes = [
      ['opening', 1.25, 0], ['opening', 8.75, 0.5], ['opening', 11.9, 1],
      ['normal', 7.6, 0.25], ['complete', 4.25, 1], ['complete', 11.125, 0]
    ];
    for (const take of takes) {
      const exposure = await read('(' + readExposure + ')(...' + JSON.stringify(take) + ')');
      assert.equal(exposure.pixels, w * h);
      assert.ok(exposure.sceneSamples >= exposure.requestedSamples);
      events.push(exposure);
    }
    return;
  }
  report.models = await read(`performance.getEntriesByType('resource')
    .filter(e=>e.name.endsWith('.glb') && e.responseStatus === 200)
    .map(e=>new URL(e.name).pathname.split('/').pop()).sort()`);
  if (preview) for (const model of ['last-minute.glb', 'portrait-kit.glb'])
    assert.ok(report.models.includes(model), 'Missing film asset: ' + model);
  const spec = process.env.SHOTS ||
    'opening:1,3.1,5.4,8.2,11.3,14.4;complete:2.1,4.7,7.7,8.53,9.6,11.6,14.5,16.92,18.1,20.3;normal:2.6,5.12,12.9';
  for (const block of spec.split(';')) {
    const [kind, ts] = block.split(':');
    for (const time of ts.split(',').map(Number)) {
      const info = await read(
        'selectTake(' + JSON.stringify(kind) + ',' + time + ',' + !!process.env.REDUCED + ')'
      );
      await read('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))');
      const name = kind + '-' + info.shot + '-' + time;
      await shot(name);
      events.push({ name, ...info });
      console.log(name);
      assert.deepEqual(errors, []);
    }
  }
}
try {
  const port = await until(
    async () => (await readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(() => '')).split('\n')[0],
    'Chrome port'
  );
  const tabs = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
  socket = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl);
  socket.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) {
      pending.get(m.id)?.(m);
      pending.delete(m.id);
      return;
    }
    const p = m.params;
    if (m.method === 'Runtime.exceptionThrown')
      errors.push(p.exceptionDetails.exception?.description || p.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(p.type)) {
      (p.type === 'error' ? errors : warnings).push(
        p.args
          .map((x) => x.description || x.value)
          .join(' ')
          .slice(0, 1800)
      );
    }
    if (m.method === 'Log.entryAdded' && p.entry.level === 'error') {
      if (process.env.BLOCK_ART && p.entry.url?.endsWith(process.env.BLOCK_ART) && p.entry.text.includes('404'))
        report.injected404 = process.env.BLOCK_ART;
      else if (preview && p.entry.url === origin + '/favicon.ico' && p.entry.text.includes('404'))
        report.previewIcon = '404 /favicon.ico (browser default, not part of the film)';
      else errors.push([p.entry.url, p.entry.text].filter(Boolean).join(' ').slice(0, 1800));
    }
  };
  await new Promise((r, j) => {
    socket.onopen = r;
    socket.onerror = j;
  });
  for (const method of ['Runtime.enable', 'Page.enable', 'Log.enable']) await call(method);
  if (process.env.NO_WASM) {
    report.noWasm = true;
    await call('Page.addScriptToEvaluateOnNewDocument', {
      source: 'Object.defineProperty(window,"WebAssembly",{value:undefined})'
    });
  }
  await call('Emulation.setDeviceMetricsOverride', {
    width: w,
    height: h,
    deviceScaleFactor: 1,
    mobile: touch
  });
  if (touch) await call('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await call('Page.bringToFront');
  if (process.env.TIMINGS)
    await call('Page.addScriptToEvaluateOnNewDocument', {
      source: `(()=>{
    const now=()=>Math.round(performance.now());
    const list=window.reviewTimes=[];
    window.slowFrames=[];
    if(PerformanceObserver.supportedEntryTypes.includes('long-animation-frame'))
      new PerformanceObserver(entries=>{
        for(const f of entries.getEntries())if(slowFrames.length<100)
          slowFrames.push([Math.round(f.startTime),Math.round(f.duration),f.scripts.filter(s=>s.duration>9)
            .map(s=>[s.sourceURL.split('/').at(-1),s.sourceFunctionName,s.sourceCharPosition,Math.round(s.duration)])]);
      }).observe({type:'long-animation-frame',buffered:true});
    function hook(proto,k){
      const original=proto[k];
      proto[k]=function(...args){
        const a=now(),result=original.apply(this,args),b=now();
        if(b-a>6&&list.length<460)list.push([k,a,b-a,this.canvas?.width,args[0]?.width||args[5]?.width||args.at(-1)?.width||null]);
        return result;
      }
    }
    for(const k of ['texImage2D','texSubImage2D','texStorage2D','generateMipmap','bufferData','drawElements','getProgramInfoLog','getProgramParameter','linkProgram','compileShader','getUniformLocation','renderbufferStorageMultisample','useProgram'])hook(WebGL2RenderingContext.prototype,k);
    new PerformanceObserver(entry=>{for(const task of entry.getEntries())if(list.length<75)list.push(['task',Math.round(task.startTime),Math.round(task.duration)])}).observe({type:'longtask'});
  })()`
    });
  if (mode === 'interiors') await interiors();
  else if (mode === 'tour') await tour();
  else if (mode === 'handoff') await handoff();
  else if (mode === 'classic') await pixelScreening();
  else if (mode === 'resume') await resumeSpeech();
  else if (mode === 'classic-resume') await classicSpeech();
  else if (mode === 'bake') await bake();
  else if (REEL[mode]) await playback(mode);
  else if (mode === 'stills' || mode === 'resolve') await stills();
  else if (mode === 'bounds') {
    await load();
    const parts = new Set();
    for (const kind of ['opening', 'normal', 'complete']) {
      const run = '(' + measureFilmBounds.toString() + ')';
      const result = await read(run + '(' + JSON.stringify(kind) + ',' + !!process.env.REDUCED + ')');
      for (const name of Object.keys(result.counts)) parts.add(name);
      assert.ok(result.poses > 0 && result.vertices > 0);
      events.push(result);
      console.log(kind, result.poses, result.vertices);
    }
    assert.equal(parts.size, 28);
  } else if (mode === 'performance') {
    await load();
    report.performance = await read('(' + measureCast.toString() + ')()');
    console.log(report.performance);
    const { rates, crossRateError, contacts, approach } = report.performance;
    assert.equal(contacts.length, 20);
    for (const c of contacts) {
      assert.ok(c.hits > 0 && Number.isFinite(c.mm) && Math.abs(c.mm) < 2, JSON.stringify(c));
      assert.ok(c.wristDegrees < 80, 'wrist overextended at ' + c.kind + ' ' + c.time);
    }
    assert.equal(approach.poses, 217);
    for (const section of ['lid', 'hook', 'grip']) {
      assert.ok(Number.isFinite(approach[section]) && approach[section] >= 0, 'intersects ' + section);
    }
    assert.ok(crossRateError < 0.00001, 'pose changes with replay rate');
    for (const rate of rates) {
      assert.ok(rate.footSamples > 100 && rate.holdSamples > 60);
      assert.ok(rate.slipMax < 0.004, 'ankle drift');
      assert.ok(rate.gripRange[0] > 0.018 && rate.gripRange[1] < 0.035, 'sisters lose hand contact');
      assert.ok(rate.maxWristTravel < 2.1, 'grip teleports');
      assert.ok(rate.maxWristTwist < 35, 'twist collapses the wrist');
    }
  } else throw Error('Unknown review mode ' + mode);
  if (process.env.TIMINGS) {
    report.timings = await read('window.reviewTimes');
    report.longFrames = await read('window.slowFrames');
  }
  if (process.env.BLOCK_ART) assert.equal(report.injected404, process.env.BLOCK_ART);
  if (!process.env.BLOCK_ART)
    assert.deepEqual(
      warnings.filter((msg) =>
        /unavailable|could not load|failed to load|TypeError|ReferenceError|GL_INVALID_/i.test(msg)
      ),
      []
    );
  assert.deepEqual(errors, []);
  report.passed = true;
} catch (e) {
  report.failure = e.message;
  if (socket?.readyState === 1) await shot('failure').catch(() => {});
  throw e;
} finally {
  await writeFile(join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
  socket?.close();
  chrome.kill();
  await exit;
  clearTimeout(deadline);
  if (!preview) {
    server.closeAllConnections();
    server.close();
  }
  await rm(profile, { force: true, recursive: true, maxRetries: 3, retryDelay: 75 });
}
