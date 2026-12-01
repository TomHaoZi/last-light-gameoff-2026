import assert from 'node:assert/strict';
import test from 'node:test';
import { registerHooks } from 'node:module';
import { readFile } from 'node:fs/promises';

registerHooks({ resolve(specifier, context, next) {
  if (specifier === 'three') return { url: new URL('../dist/3d/vendor/three.module.js', import.meta.url).href, shortCircuit: true };
  return next(specifier, context);
} });

// Keep the actual shipped meshes and rigs. Node cannot decode image textures,
// so only those entries are removed; the GLTF parser and actor assembly are real.
async function geometryFixture(name) {
  const bytes = await readFile(new URL(`../dist/3d/assets/creature/${name}.glb`, import.meta.url));
  const length = bytes.readUInt32LE(12);
  const json = JSON.parse(bytes.subarray(20, 20 + length));
  json.images = [];
  json.textures = [];
  json.materials = (json.materials ?? []).map(material => ({ name: material.name }));
  const text = Buffer.from(JSON.stringify(json));
  const chunk = Buffer.alloc(Math.ceil(text.length / 4) * 4, 32);
  text.copy(chunk);
  const binary = bytes.subarray(20 + length);
  const result = Buffer.alloc(20 + chunk.length + binary.length);
  result.writeUInt32LE(0x46546c67, 0);
  result.writeUInt32LE(2, 4);
  result.writeUInt32LE(result.length, 8);
  result.writeUInt32LE(chunk.length, 12);
  result.writeUInt32LE(0x4e4f534a, 16);
  chunk.copy(result, 20);
  binary.copy(result, 20 + chunk.length);
  return result;
}

const fixtures = new Map(await Promise.all(['archive-nurse', 'kuntilanak-merah'].map(async name => [name, await geometryFixture(name)])));
const { Box3, Frustum, Group, Matrix4, PerspectiveCamera, Vector3 } = await import('three');
let instance = 0;
const fresh = () => import(`../dist/3d/mourning-figure.js?loading-test=${++instance}`);
const deferred = () => { let resolve; const promise = new Promise(done => { resolve = done; }); return { promise, resolve }; };
async function bounded(promise) {
  let timer;
  try {
    return await Promise.race([promise, new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('A separate model or warmup blocked this actor')), 2000);
    })]);
  } finally { clearTimeout(timer); }
}
function fetchModels(t, intercept = async () => {}) {
  const calls = new Map();
  t.mock.method(globalThis, 'fetch', async (request, options) => {
    const url = typeof request === 'string' ? request : request.url;
    const name = [...fixtures.keys()].find(file => url.endsWith(`/${file}.glb`));
    assert.ok(name, 'only a selected creature file should be requested');
    const attempt = (calls.get(name) ?? 0) + 1;
    calls.set(name, attempt);
    await intercept(name, attempt, options);
    return new Response(fixtures.get(name));
  });
  return calls;
}
const actor = (module, crimson) => module.createMourningFigure(new Group(), 1, 1, null, crimson);

test('a delayed Red Archive model cannot hide the successfully loaded Office actor', async t => {
  const held = deferred();
  const calls = fetchModels(t, name => name === 'kuntilanak-merah' ? held.promise : undefined);
  const module = await fresh();
  const preload = module.preloadMourningFigure();
  const office = actor(module, false);
  try {
    assert.equal(await bounded(office.ready), true);
    assert.equal(office.body.group.children.length, 1);
    assert.equal(office.group.userData.authoredCreature, true);
    assert.equal(module.isMourningFigureReady(false), true);
    assert.equal(module.isMourningFigureReady(true), false);
    assert.equal(module.mourningFigureLoadState(true).status, 'loading');
  } finally { held.resolve(); }
  assert.equal(await bounded(preload), true);
  assert.equal(await actor(module, true).ready, true);
  assert.deepEqual([...calls.values()], [1, 1]);
});

test('one cold-start network failure retries only that file and attaches without a render tick', async t => {
  const calls = fetchModels(t, (name, attempt) => {
    if (name === 'archive-nurse' && attempt === 1) throw new TypeError('Injected offline transfer');
  });
  const module = await fresh();
  const office = actor(module, false);
  const red = actor(module, true);
  assert.deepEqual(await bounded(Promise.all([office.ready, red.ready])), [true, true]);
  assert.equal(calls.get('archive-nurse'), 2);
  assert.equal(calls.get('kuntilanak-merah'), 1);
  assert.equal(office.group.userData.authoredCreature, true);
  assert.equal(red.group.userData.authoredCreature, true);
  assert.equal(module.mourningFigureLoadState(false).attempts, 2);
});

test('permanent failure is bounded, preserves the other model and recovers the original actor on explicit retry', async t => {
  let online = false;
  const calls = fetchModels(t, name => {
    if (name === 'kuntilanak-merah' && !online) throw new TypeError('Injected repeated network failure');
  });
  t.mock.method(console, 'warn', () => {});
  const module = await fresh();
  const office = actor(module, false);
  const red = actor(module, true);
  assert.deepEqual(await bounded(Promise.all([office.ready, red.ready])), [true, false]);
  assert.equal(calls.get('kuntilanak-merah'), 2);
  assert.equal(red.pose, undefined);
  assert.equal(module.mourningFigureLoadState(true).status, 'error');
  assert.match(module.mourningFigureLoadState(true).error, /Injected/);
  assert.equal(module.isMourningFigureReady(false), true);
  for (let index = 0; index < 4; index++) assert.equal(await module.preloadMourningFigure(undefined, true), false);
  assert.equal(calls.get('kuntilanak-merah'), 2, 'background warmups cannot restart the retry budget');
  online = true;
  assert.equal(await module.retryMourningFigure(true), true);
  assert.equal(red.group.userData.authoredCreature, true);
  assert.equal(red.body.group.children.length, 1);
  assert.equal(await red.ready, true);
  assert.equal(calls.get('archive-nurse'), 1);
  assert.equal(calls.get('kuntilanak-merah'), 3);
});

test('a paused idle warmup never delays model availability or actor assembly', async t => {
  const calls = fetchModels(t);
  const held = deferred();
  const module = await fresh();
  let warmStarted = false;
  const preload = module.preloadMourningFigure(() => { warmStarted = true; return held.promise; }, false);
  const office = actor(module, false);
  try {
    assert.equal(await bounded(preload), true);
    assert.equal(await bounded(office.ready), true);
    assert.equal(warmStarted, true);
    assert.equal(calls.has('kuntilanak-merah'), false);
  } finally { held.resolve(); }
});

test('HTTP errors and corrupt model bytes fail explicitly after two attempts', async t => {
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => ++calls === 1
    ? new Response('unavailable', { status: 503 }) : new Response('not a GLB'));
  t.mock.method(console, 'warn', () => {});
  const module = await fresh();
  const figure = actor(module, false);
  assert.equal(await bounded(figure.ready), false);
  assert.equal(calls, 2);
  assert.equal(figure.pose, undefined);
  assert.equal(module.isMourningFigureReady(false), false);
  assert.equal(module.mourningFigureLoadState(false).status, 'error');
});

test('a never-ending transfer aborts before retry instead of leaving an invisible actor pending forever', async t => {
  const set = globalThis.setTimeout;
  t.mock.method(globalThis, 'setTimeout', (callback, ms, ...args) => set(callback, ms === 30000 ? 10 : ms, ...args));
  let aborted = 0;
  const calls = fetchModels(t, (name, attempt, options) => {
    if (attempt === 1) return new Promise((_, reject) => {
      options.signal.addEventListener('abort', () => { aborted++; reject(new Error('aborted fixture transfer')); }, { once: true });
    });
  });
  const module = await fresh();
  const figure = actor(module, false);
  assert.equal(await bounded(figure.ready), true);
  assert.equal(aborted, 1);
  assert.equal(calls.get('archive-nurse'), 2);
  assert.equal(figure.group.userData.authoredCreature, true);
});

test('the centimetre-scale Crimson rig remains drawable when its old tiny bounds leave the camera', async t => {
  fetchModels(t);
  const module = await fresh();
  const office = actor(module, false), red = actor(module, true);
  assert.deepEqual(await bounded(Promise.all([office.ready, red.ready])), [true, true]);
  office.pose.figure.traverse(mesh => {
    if (mesh.isSkinnedMesh) assert.equal(mesh.frustumCulled, true, 'Office keeps normal culling');
  });
  let sampledMeshes = 0;
  for (const surface of ['floor', 'wall', 'ceiling']) {
    red.group.position.set(0, surface === 'ceiling' ? 3.13 : surface === 'wall' ? 1.8 : 0, 0);
    red.group.rotation.set(surface === 'ceiling' ? Math.PI : surface === 'wall' ? Math.PI / 2 : 0, 0, 0);
    module.poseMourningFigure(red, { time: 1, gaze: 0, watching: false, charging: false, attack: 0,
      reduced: false, travel: .01, moving: true, dt: 1 / 60,
      surface: surface === 'floor' ? null : surface, surfaceWeight: 1,
      surfaceContact: surface === 'floor' ? null : surface === 'wall'
        ? { normal: [0, 0, 1], offset: -.4 } : { normal: [0, -1, 0], offset: -3.265 }
    });
    red.group.updateMatrixWorld(true);
    red.pose.figure.traverse(mesh => {
      if (!mesh.isSkinnedMesh) return;
      sampledMeshes++;
      mesh.skeleton.update();
      const points = [], bounds = new Box3(), point = new Vector3();
      const count = mesh.geometry.attributes.position.count;
      for (let i = 0; i < count; i += Math.max(1, Math.floor(count / 600))) {
        mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld);
        points.push(point.clone()); bounds.expandByPoint(point);
      }
      const sphere = mesh.boundingSphere.clone().applyMatrix4(mesh.matrixWorld);
      assert.ok(sphere.radius < .03, 'real imported rig reproduces the old centimetre bounds');
      assert.ok(bounds.getSize(new Vector3()).length() > 1, 'the real skinned body is metre-sized');
      const center = bounds.getCenter(new Vector3());
      const camera = new PerspectiveCamera(68, 16 / 9, .065, 60), frustum = new Frustum(), matrix = new Matrix4();
      let originalFalseCulls = 0, currentFalseCulls = 0;
      for (const distance of [1.2, 2, 4, 8]) for (const azimuth of [0, .8, 1.6, 2.4, 3.2, 4.8]) for (const aimOffset of [-1, 0, 1]) {
        camera.position.copy(center).add(new Vector3(Math.sin(azimuth) * distance, aimOffset * .5, Math.cos(azimuth) * distance));
        camera.lookAt(center.clone().add(new Vector3(aimOffset * .9, aimOffset * .5, 0)));
        camera.updateMatrixWorld(true);
        frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
        if (!frustum.intersectsObject(mesh) && points.some(vertex => frustum.containsPoint(vertex))) {
          originalFalseCulls++;
          if (mesh.frustumCulled) currentFalseCulls++;
        }
      }
      assert.ok(originalFalseCulls > 0, surface + ' reproduces actual visible vertices outside the old culling sphere');
      assert.equal(currentFalseCulls, 0, surface + ' remains drawable in every sampled camera');
    });
  }
  assert.equal(sampledMeshes, 3, 'one authored Crimson mesh for each surface');
});
