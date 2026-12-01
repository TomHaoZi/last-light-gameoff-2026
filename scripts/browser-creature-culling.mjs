import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, join, extname } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

// Component rendering proof with the shipped textured GLBs, not a playthrough.
// TEST_DIST accepts either source dist/ (3d/) or the extracted release root.
const root = resolve(process.env.TEST_DIST ?? 'dist');
const out = resolve(process.env.EVIDENCE_DIR ?? 'docs/evidence/rc49/culling');
const nested = await readFile(join(root, '3d/index.html')).then(() => true, () => false);
const entry = nested ? '/3d/' : '/';
await readFile(join(root, nested ? '3d/mourning-figure.js' : 'mourning-figure.js'));
await mkdir(out, { recursive: true });
const profile = await mkdtemp(join(tmpdir(), 'last-light-creature-culling-'));
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.png': 'image/png' };
const server = createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (pathname === '/__culling.html') {
      res.setHeader('Content-Type', 'text/html');
      res.end(`<!doctype html><meta charset="utf-8"><title>LAST LIGHT creature culling regression</title><script type="importmap">${JSON.stringify({ imports: { three: entry + 'vendor/three.module.js' } })}</script>`);
      return;
    }
    const file = resolve(root, '.' + pathname, pathname.endsWith('/') ? 'index.html' : '');
    assert.ok(file.startsWith(root + '/'));
    res.setHeader('Content-Type', mime[extname(file)] ?? 'application/octet-stream');
    res.setHeader('Cache-Control', 'no-store');
    res.end(await readFile(file));
  } catch (error) { res.writeHead(404).end(error.message); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const origin = 'http://127.0.0.1:' + server.address().port;
const chrome = spawn(process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
  '--headless=new', '--disk-cache-size=1048576', '--mute-audio', '--no-first-run', '--no-default-browser-check',
  '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'
], { stdio: 'ignore' });
const exited = new Promise(done => { chrome.once('exit', done); chrome.once('error', done); });
let socket, sequence = 0, report, failure;
const pending = new Map(), errors = [], shaderErrors = [];
function send(method, params = {}) {
  return new Promise((accept, reject) => {
    const id = ++sequence;
    const timer = setTimeout(() => { pending.delete(id); reject(Error('CDP timeout ' + method)); }, 45000);
    pending.set(id, { accept, reject, timer });
    socket.send(JSON.stringify({ id, method, params }));
  });
}
async function read(expression) {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  assert.equal(result.exceptionDetails, undefined, JSON.stringify(result.exceptionDetails));
  return result.result.value;
}

try {
  let port;
  for (let attempt = 0; attempt < 80; attempt++) {
    try { port = Number((await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]); break; }
    catch { await delay(100); }
  }
  assert.ok(port, 'Chrome startup');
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
      shaderErrors.push(message.params.args.map(arg => arg.value ?? arg.description).join(' '));
    }
  };
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Page.navigate', { url: origin + '/__culling.html' });
  for (let attempt = 0; attempt < 80; attempt++) {
    if (await read("document.title==='LAST LIGHT creature culling regression'")) break;
    await delay(50);
  }
  const audit = await read(`(async () => {
    const THREE = await import('three');
    const { preloadMourningFigure, createMourningFigure, poseMourningFigure } = await import(${JSON.stringify(entry + 'mourning-figure.js')});
    await Promise.all([preloadMourningFigure(undefined, false), preloadMourningFigure(undefined, true)]);
    const reports = [];
    for (const crimson of [false, true]) {
      const group = new THREE.Group();
      const actor = createMourningFigure(group, 0, 1, null, crimson);
      await actor.ready;
      if (!actor.pose) throw Error('Missing authored model: ' + crimson);
      for (const surface of crimson ? ['floor', 'wall', 'ceiling'] : ['floor']) {
        group.position.set(0, surface === 'ceiling' ? 3.13 : surface === 'wall' ? 1.8 : 0, 0);
        group.rotation.set(surface === 'ceiling' ? Math.PI : surface === 'wall' ? Math.PI / 2 : 0, 0, 0);
        poseMourningFigure(actor, { time: 1, gaze: 0, watching: false, charging: false, attack: 0,
          reduced: false, travel: .01, moving: true, dt: 1 / 60,
          surface: surface === 'floor' ? null : surface, surfaceWeight: 1,
          surfaceContact: surface === 'floor' ? null : surface === 'wall'
            ? { normal: [0, 0, 1], offset: -.4 } : { normal: [0, -1, 0], offset: -3.265 }
        });
        group.updateMatrixWorld(true);
        const models = [];
        actor.pose.figure.traverse(mesh => {
          if (!mesh.isSkinnedMesh) return;
          mesh.skeleton.update();
          const points = [], bound = new THREE.Box3(), vertex = new THREE.Vector3();
          const count = mesh.geometry.attributes.position.count;
          for (let i = 0; i < count; i++) {
            mesh.getVertexPosition(i, vertex).applyMatrix4(mesh.matrixWorld);
            bound.expandByPoint(vertex);
            if (i % Math.max(1, Math.floor(count / 600)) === 0) points.push(vertex.clone());
          }
          const sphere = mesh.boundingSphere.clone().applyMatrix4(mesh.matrixWorld);
          const center = bound.getCenter(new THREE.Vector3());
          const actual = bound.getBoundingSphere(new THREE.Sphere());
          const camera = new THREE.PerspectiveCamera(68, 16 / 9, .065, 60);
          const frustum = new THREE.Frustum(), matrix = new THREE.Matrix4();
          const oldFalseCulls = [], currentFalseCulls = [];
          let views = 0;
          for (const distance of [1.2, 2, 4, 8]) for (const azimuth of [0, .8, 1.6, 2.4, 3.2, 4.8]) for (const aimOffset of [-1, 0, 1]) {
            camera.position.copy(center).add(new THREE.Vector3(Math.sin(azimuth) * distance, aimOffset * .5, Math.cos(azimuth) * distance));
            camera.lookAt(center.clone().add(new THREE.Vector3(aimOffset * .9, aimOffset * .5, 0)));
            camera.updateMatrixWorld(true);
            matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
            frustum.setFromProjectionMatrix(matrix);
            if (!frustum.intersectsObject(mesh) && points.some(point => frustum.containsPoint(point))) {
              const view = { distance, azimuth, aimOffset };
              oldFalseCulls.push(view);
              if (mesh.frustumCulled) currentFalseCulls.push(view);
            }
            views++;
          }
          models.push({ name: mesh.name, vertices: count, views, frustumCulled: mesh.frustumCulled,
            worldSphere: { center: sphere.center.toArray(), radius: sphere.radius },
            actual: { center: actual.center.toArray(), radius: actual.radius },
            outOfBounds: points.filter(point => !sphere.containsPoint(point)).length, samples: points.length,
            meshScale: mesh.getWorldScale(new THREE.Vector3()).toArray(), oldFalseCulls, currentFalseCulls });
        });
        let pixels;
        if (crimson) {
          const chosen = models[0].oldFalseCulls[0];
          if (!chosen) throw Error('No original faulty camera reproduced for ' + surface);
          const center = new THREE.Vector3().fromArray(models[0].actual.center);
          const camera = new THREE.PerspectiveCamera(68, 16 / 9, .065, 60);
          camera.position.copy(center).add(new THREE.Vector3(Math.sin(chosen.azimuth) * chosen.distance, chosen.aimOffset * .5, Math.cos(chosen.azimuth) * chosen.distance));
          camera.lookAt(center.clone().add(new THREE.Vector3(chosen.aimOffset * .9, chosen.aimOffset * .5, 0)));
          const scene = new THREE.Scene(); scene.add(group);
          scene.add(new THREE.HemisphereLight(0xffffff, 0x998877, 2));
          const key = new THREE.DirectionalLight(0xffffff, 3); key.position.set(-2, 4, 3); scene.add(key);
          const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
          renderer.setSize(640, 360); renderer.setClearColor(0x17232a);
          const gl = renderer.getContext(), rgba = new Uint8Array(640 * 360 * 4);
          renderer.render(new THREE.Scene(), camera);
          gl.readPixels(0, 0, 640, 360, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
          const clear = Array.from(rgba.slice(0, 3));
          const renderPixels = enabled => {
            group.traverse(mesh => { if (mesh.isSkinnedMesh) mesh.frustumCulled = enabled; });
            renderer.render(scene, camera);
            gl.readPixels(0, 0, 640, 360, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
            let count = 0;
            for (let i = 0; i < rgba.length; i += 4) if (rgba[i] !== clear[0] || rgba[i + 1] !== clear[1] || rgba[i + 2] !== clear[2]) count++;
            return { count, image: renderer.domElement.toDataURL('image/png') };
          };
          const old = renderPixels(true), fixed = renderPixels(false);
          pixels = { oldCulling: old.count, fixedCulling: fixed.count, view: chosen,
            oldImage: old.image, fixedImage: fixed.image };
          renderer.dispose(); renderer.forceContextLoss();
        }
        reports.push({ crimson, surface, models, pixels });
      }
    }
    return reports;
  })()`);
  for (const record of audit) {
    if (record.pixels) {
      for (const variant of ['old', 'fixed']) {
        const data = record.pixels[variant + 'Image'];
        const name = 'crimson-' + record.surface + '-' + variant + '.png';
        await writeFile(join(out, name), Buffer.from(data.split(',')[1], 'base64'));
        record.pixels[variant + 'Image'] = name;
      }
    }
  }
  report = { testDist: root, scope: 'Shipped-model component render; not a gameplay capture or performance benchmark', audit, errors, shaderErrors };
  for (const record of audit) {
    assert.ok(record.models.length > 0);
    for (const model of record.models) {
      assert.equal(model.views, 72);
      assert.deepEqual(model.currentFalseCulls, [], record.surface + ' ' + model.name);
    }
    if (record.crimson) {
      assert.equal(record.pixels.oldCulling, 0, 'original faulty culling must reproduce blank output');
      assert.ok(record.pixels.fixedCulling > 1000, 'textured figure must produce visible pixels');
    } else assert.ok(record.models.every(model => model.frustumCulled), 'Office retains normal culling');
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(shaderErrors, []);
  report.passed = true;
  console.log(JSON.stringify({ passed: true, poses: audit.length, currentFalseCulls: 0,
    pixels: audit.filter(record => record.crimson).map(record => ({ surface: record.surface, old: record.pixels.oldCulling, fixed: record.pixels.fixedCulling })) }));
} catch (error) {
  failure = error;
  report ??= { testDist: root, errors, shaderErrors };
  report.passed = false; report.failure = error.stack;
} finally {
  try {
    await writeFile(join(out, 'culling-audit.json'), JSON.stringify(report, null, 2));
  } finally {
    socket?.close(); chrome.kill(); server.close();
    await exited;
    await rm(profile, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
  }
}
if (failure) throw failure;
