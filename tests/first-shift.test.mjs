import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test, { after } from 'node:test';

const vendor = new URL('../dist/3d/vendor/three.module.js', import.meta.url).href;
const hooks = registerHooks({
  resolve(name, context, next) {
    return name === 'three' ? { url: vendor, shortCircuit: true } : next(name, context);
  }
});
const T = await import(vendor);
const { compileForView, makeOfficeProgramWarmup } = await import('../dist/3d/office-phase-programs.js');
const { prepareOpening, prepareScenery } = await import('../dist/3d/opening-pass.js');
const { TextureBatch } = await import('../dist/3d/texture-transfer.js');
after(() => hooks.deregister());

function room() {
  const actor = Promise.withResolvers();
  const uploads = [];
  const programs = new WeakMap();
  let target = null;
  const renderer = {
    getRenderTarget: () => target,
    setRenderTarget: (value) => {
      target = value;
    },
    getContext: () => ({ isContextLost: () => false }),
    properties: { get: (key) => programs.get(key) ?? {} },
    initTexture(map) {
      programs.set(map, { __webglTexture: true });
      uploads.push(map);
    },
    compileAsync: async (group) => group
  };
  const view = {
    renderer,
    camera: new T.PerspectiveCamera(),
    scene: new T.Scene(),
    stage: new T.Group(),
    frameTarget: {},
    lamp: { shadow: {} },
    rig: new T.Group(),
    air: { mesh: new T.Mesh() },
    ghosts: new Map([['boiler', { ready: actor.promise }]]),
    firstShiftModels: () => new T.Group()
  };
  return { view, renderer, actor, uploads };
}

test('the HDR target is restored before a driver reply and on a synchronous error', async () => {
  const { view, renderer } = room();
  const linked = Promise.withResolvers();
  const target = {};
  const group = new T.Group();
  renderer.setRenderTarget(target);
  renderer.compileAsync = (root, camera, scene) => {
    assert.equal(root, group);
    assert.equal(camera, view.camera);
    assert.equal(scene, view.scene);
    assert.equal(renderer.getRenderTarget(), view.frameTarget);
    return linked.promise;
  };
  const result = compileForView(view, group);
  assert.equal(renderer.getRenderTarget(), target);
  linked.resolve(group);
  assert.equal(await result, group);
  renderer.compileAsync = () => {
    throw Error('context lost');
  };
  assert.throws(() => compileForView(view, group), /context lost/);
  assert.equal(renderer.getRenderTarget(), target);
});

test('a late costume or prop cannot be installed into a replacement chapter', async (t) => {
  const { view, actor, uploads } = room();
  const frame = Promise.withResolvers();
  const original = globalThis.requestAnimationFrame;
  globalThis.requestAnimationFrame = (fn) => frame.resolve(fn);
  t.after(() => {
    if (original) globalThis.requestAnimationFrame = original;
    else delete globalThis.requestAnimationFrame;
  });
  view.firstShiftModels = () => assert.fail('stale cast');
  const opening = prepareOpening(view);
  const group = new T.Group();
  view.stage.add(group);
  const pending = opening.fit(group, new Set([new T.Texture()]));
  const paint = await frame.promise;
  assert.equal(opening.pending, true);
  assert.equal(group.visible, false);
  view.stage = new T.Group();
  actor.resolve();
  paint();
  await Promise.all([pending, opening.ready]);
  assert.deepEqual(uploads, []);
  assert.equal(opening.pending, false);
  assert.equal(group.visible, true);
  assert.equal(view.stage.children.length, 0);
});

test('a renderer which never completes its warmup cannot keep the actor gate closed', async (t) => {
  const { view, renderer, actor } = room();
  const link = Promise.withResolvers();
  renderer.compileAsync = () => link.promise;
  const opening = prepareOpening(view);
  actor.resolve();
  await opening.ready;
  assert.equal(opening.pending, false);
  link.resolve();
  t.assert.equal(renderer.getRenderTarget(), null);
});

test('a failed prop does not hold later maps and a hidden replacement stays hidden', async (t) => {
  const { view, actor, renderer, uploads } = room();
  const original = globalThis.requestAnimationFrame;
  globalThis.requestAnimationFrame = (fn) => setImmediate(fn);
  t.after(() => {
    if (original) globalThis.requestAnimationFrame = original;
    else delete globalThis.requestAnimationFrame;
  });
  const warning = t.mock.method(console, 'warn', () => {});
  const opening = prepareOpening(view);
  actor.resolve();
  const bad = new T.Texture();
  const good = new T.Texture();
  const send = renderer.initTexture;
  renderer.initTexture = (texture) => {
    if (texture === bad) throw Error('unsupported transfer');
    send(texture);
  };
  const prop = new T.Group(),
    hidden = new T.Group();
  hidden.visible = false;
  await Promise.all([
    opening.ready,
    opening.fit(prop, new Set([bad])),
    opening.fit(hidden, new Set([good])),
    opening.fit(new T.Group(), new Set([good]))
  ]);
  assert.equal(warning.mock.callCount(), 1);
  assert.equal(prop.visible, true);
  assert.equal(hidden.visible, false);
  assert.deepEqual(uploads, [good]);
});

test('a shared skin streams once and switches all live slots atomically, preserving a later edit', async (t) => {
  const { uploads, renderer } = room();
  const saved = { ImageBitmap: globalThis.ImageBitmap, createImageBitmap: globalThis.createImageBitmap };
  class Bitmap {
    width = 2048;
    height = 811;
  }
  globalThis.ImageBitmap = Bitmap;
  const closed = [];
  globalThis.createImageBitmap = async (image, x, y, w, h) => ({
    width: w,
    height: h,
    close() {
      closed.push([y, h]);
    }
  });
  t.after(() => {
    for (const [k, v] of Object.entries(saved))
      if (v) globalThis[k] = v;
      else delete globalThis[k];
  });
  const batch = new TextureBatch(),
    source = new T.Texture(new Bitmap());
  const slot = { material: { map: source, normalMap: source } };
  const model = { material: { map: source, normalMap: new T.Texture(new Bitmap()) } };
  const late = { material: { map: source } };
  const edit = new T.Texture();
  batch.collect(slot);
  batch.collect(slot);
  batch.collect(late);
  batch.follow(model);
  const rows = [];
  renderer.copyTextureToTexture = (strip, target, box, offset) => {
    assert.equal(slot.material.map, source);
    assert.equal(model.material.map, source);
    rows.push(offset.y);
    late.material.map = edit;
  };
  await batch.upload(
    renderer,
    () => true,
    async () => {}
  );
  assert.deepEqual(rows, [0, 384, 768]);
  assert.deepEqual(closed, [
    [0, 384],
    [384, 384],
    [768, 43]
  ]);
  assert.equal(uploads.length, 1);
  assert.notEqual(uploads[0], source);
  assert.equal(uploads[0].image, source.image);
  assert.equal(slot.material.map, uploads[0]);
  assert.equal(slot.material.normalMap, uploads[0]);
  assert.equal(model.material.map, uploads[0]);
  assert.equal(late.material.map, edit);
});

test('the title links a hidden worker shadow and waits for both driver replies before reflection', async () => {
  const { view, renderer, actor } = room();
  const group = new T.Group();
  const worker = new T.SkinnedMesh(new T.BoxGeometry(), new T.MeshStandardMaterial());
  worker.visible = false;
  worker.castShadow = true;
  group.add(worker);
  view.firstShiftModels = () => group;
  view.lamp.shadow = { map: {}, camera: new T.Camera() };
  const colour = Promise.withResolvers();
  const depth = Promise.withResolvers();
  const observed = [];
  const programs = new WeakMap();
  renderer.properties.get = material => ({ programs: programs.get(material) });
  renderer.compileAsync = node => {
    const pass = node === group ? 'colour' : 'depth';
    const material = pass === 'colour' ? worker.material : node.material;
    const program = { program: {}, isReady: () => true, getUniforms: () => observed.push(pass) };
    programs.set(material, new Map([['layout', program]]));
    return pass === 'colour' ? colour.promise : depth.promise;
  };
  const title = prepareOpening(view);
  actor.resolve();
  await new Promise(setImmediate);
  assert.equal(renderer.getRenderTarget(), null);
  depth.resolve();
  await new Promise(setImmediate);
  assert.deepEqual(observed, []);
  assert.equal(title.pending, true);
  colour.resolve();
  await title.ready;
  assert.deepEqual(observed, ['colour', 'depth']);
  assert.equal(worker.visible, false);
  assert.equal(worker.parent, group);
});

test('direct rooftop scenery shares one reflection slot for the colour and headlamp variants', async () => {
  const { view, renderer } = room();
  const surface = new T.MeshStandardMaterial();
  const group = new T.Group();
  const unit = new T.Mesh(new T.BoxGeometry(), surface);
  unit.castShadow = true;
  group.add(unit);
  const shadow = { map: {}, camera: new T.Camera() };
  const log = [];
  const programs = new WeakMap();
  renderer.properties.get = material => ({ programs: programs.get(material) });
  function register(material, kind) {
    const variant = { program: {}, isReady: () => true, getUniforms: () => log.push(kind) };
    programs.set(material, new Map([['layout', variant]]));
  }
  register(surface, 'colour');
  renderer.compileAsync = async object => {
    assert.equal(renderer.getRenderTarget(), shadow.map);
    register(object.material, 'depth');
  };
  const schedule = async () => log.push('frame');
  const finish = makeOfficeProgramWarmup(renderer, view.stage, view.rig, shadow, () => true,
    schedule, { pairDepth: true });
  await finish(group);
  await finish(group);
  assert.deepEqual(log, ['frame', 'colour', 'depth']);
  assert.equal(renderer.getRenderTarget(), null);
});

test('direct rooftop entry stages late props independently of the title cast and aborts on room change', async () => {
  const { view, renderer } = room();
  view.theme = 2;
  const decor = prepareScenery(view);
  assert.equal(decor.pending, undefined);
  const ready = Promise.withResolvers();
  renderer.compileAsync = () => ready.promise;
  const group = new T.Group();
  const upload = decor.fit(group, []);
  assert.equal(group.visible, false);
  view.stage = new T.Group();
  ready.resolve();
  await upload;
  assert.equal(decor.current(), false);
  assert.equal(group.visible, true);
  assert.equal(renderer.getRenderTarget(), null);
});

for (const [chapter, theme] of [['office', 1], ['roof', 2]]) {
  test(`the ${chapter} replacement waits for both GPU links in either order`, async () => {
    for (const order of [['depth', 'colour'], ['colour', 'depth']]) {
      const { view, renderer } = room();
      view.theme = theme;
      view.lamp.shadow = { map: {}, camera: new T.Camera() };
      const links = { colour: Promise.withResolvers(), depth: Promise.withResolvers() };
      const submitted = [];
      renderer.compileAsync = (_, camera) => {
        const pass = camera === view.camera ? 'colour' : 'depth';
        submitted.push(pass);
        return links[pass].promise;
      };
      const group = new T.Group();
      const panel = new T.Mesh(new T.BoxGeometry(), new T.MeshStandardMaterial());
      panel.castShadow = true;
      group.add(panel);
      const shown = prepareScenery(view).fit(group, []);
      assert.deepEqual(submitted, ['colour', 'depth']);
      assert.equal(renderer.getRenderTarget(), null);
      links[order[0]].resolve();
      await new Promise(resolve => setImmediate(resolve));
      assert.equal(group.visible, false);
      links[order[1]].resolve();
      await shown;
      assert.equal(group.visible, true);
    }
  });
}

test('skipping the loading caption suspends the street set until the next film needs it', async () => {
  const { FilmPlayer } = await import('../dist/3d/film-player.js');
  const film = Object.assign(Object.create(FilmPlayer.prototype), {
    detach: () => 'opening', status: 'loading', set: null
  });
  assert.equal(film.close({}, 'en'), 'opening');
  const pending = film.previewWait;
  assert.ok(pending instanceof Promise);
  let released = false;
  pending.then(() => { released = true; });
  await Promise.resolve();
  assert.equal(released, false);
  film.prepare({});
  await Promise.resolve();
  assert.equal(released, true);
  assert.equal(film.previewWait, null);
  film.status = 'ready';
  film.set = {};
  assert.equal(film.close({}, 'zh'), 'opening');
  assert.equal(film.previewWait, null);
});

test('practice parks one pending street set until campaign return or an ending needs it', async () => {
  const { FilmPlayer } = await import('../dist/3d/film-player.js');
  const film = Object.create(FilmPlayer.prototype);
  film.status = 'loading';
  for (const resume of [() => film.holdPreview(false), () => film.prepare({})]) {
    film.holdPreview(true);
    let ticks = 0;
    const first = film.previewWait;
    const work = first.then(() => ++ticks);
    film.holdPreview(true);
    await Promise.resolve();
    assert.equal(first, film.previewWait);
    assert.equal(ticks, 0);
    resume();
    assert.equal(await work, 1);
    assert.equal(film.previewWait, null);
    assert.equal(film.resumePreview, null);
  }
  film.status = 'ready';
  film.holdPreview(true);
  assert.equal(film.previewWait, null);
});

test('the private cast draw never leaves the menu on its target or shadow settings', async () => {
  const { bindFilmSet } = await import('../dist/3d/film-stage.js');
  const { view, renderer } = room();
  const original = {}, film = new T.Scene(), lens = new T.Camera();
  view.bindingTarget = { width: 1, height: 1 };
  renderer.setRenderTarget(original);
  renderer.shadowMap = { enabled: false, needsUpdate: false };
  for (const quality of ['high', 'ultra', 'medium', 'low']) {
    view.renderQuality = quality;
    let calls = 0;
    renderer.render = (scene, camera) => {
      calls++;
      assert.equal(scene, film);
      assert.equal(camera, lens);
      assert.equal(renderer.getRenderTarget(), view.bindingTarget);
      assert.deepEqual(renderer.shadowMap, { enabled: ['high', 'ultra'].includes(quality), needsUpdate: true });
    };
    bindFilmSet(view, film, lens);
    assert.equal(calls, 1);
    assert.equal(renderer.getRenderTarget(), original);
    assert.deepEqual(renderer.shadowMap, { enabled: false, needsUpdate: false });
  }
  renderer.shadowMap = { enabled: true, needsUpdate: false };
  renderer.render = () => { throw new Error('interrupted render'); };
  assert.throws(() => bindFilmSet(view, film, lens), /interrupted render/);
  assert.equal(renderer.getRenderTarget(), original);
  assert.deepEqual(renderer.shadowMap, { enabled: true, needsUpdate: false });
  renderer.getContext = () => ({ isContextLost: () => true });
  bindFilmSet(view, film, lens);
  view.bindingTarget = null;
  renderer.getContext = () => ({ isContextLost: () => false });
  bindFilmSet(view, film, lens);
});

test('booth shots bind each wrist and worker layout once and restore the live room even on interruption', async () => {
  const { ArrivalPass } = await import('../dist/3d/arrival-pass.js');
  const { view, renderer } = room();
  const worker = new T.Group(), hands = new T.Group();
  const distant = new T.Mesh(), watch = new T.Mesh();
  worker.add(new T.Mesh(), distant);
  hands.add(watch);
  hands.visible = distant.visible = false;
  watch.frustumCulled = false;
  view.ghosts.get('boiler').group = worker;
  view.janitorHands = { group: hands };
  view.camera.add(hands);
  view.stage.add(worker, ...Array.from({ length: 32 }, () => new T.Mesh()));
  const pass = new ArrivalPass();
  const original = {};
  renderer.setRenderTarget(original);
  renderer.shadowMap = { needsUpdate: true };
  pass.bindOpening(view);
  view.bindingTarget = {};
  renderer.getContext = () => ({ isContextLost: () => true });
  pass.bindOpening(view);
  assert.equal(pass.pendingMeshes, null);
  renderer.getContext = () => ({ isContextLost: () => false });
  const seen = new Set();
  renderer.render = (scene, lens) => {
    assert.equal(lens, view.camera);
    assert.equal(scene.children[0], view.rig);
    assert.equal(renderer.getRenderTarget(), view.bindingTarget);
    assert.equal(renderer.shadowMap.needsUpdate, false);
    assert.ok(scene.children.length <= 13);
    for (const mesh of scene.children.slice(1)) {
      assert.ok(mesh.visible && !mesh.frustumCulled && !seen.has(mesh));
      seen.add(mesh);
    }
    if (seen.size === 12) throw new Error('interrupted draw');
  };
  assert.throws(() => pass.bindOpening(view), /interrupted draw/);
  assert.equal(renderer.getRenderTarget(), original);
  assert.ok(renderer.shadowMap.needsUpdate);
  assert.ok(!hands.visible && !watch.frustumCulled && watch.visible);
  assert.ok(!distant.visible && distant.frustumCulled);
  assert.equal(distant.parent, worker);
  assert.equal(watch.parent, hands);
  assert.equal(pass.bindingScene.children.length, 0);
  for (let i = 0; i < 4; i++) pass.bindOpening(view);
  assert.ok(seen.has(distant) && seen.has(watch));
  assert.equal(seen.size, 35);
  pass.collect(view.stage, true);
  renderer.compile = () => new Set();
  renderer.render = () => {};
  pass.bindOpening(view);
  assert.ok(pass.pendingMeshes.length > 0);
  pass.open(view);
  assert.equal(pass.links.length, 0);
  assert.equal(pass.pendingMeshes, null);
  assert.equal(pass.bindingScene, null);
});
