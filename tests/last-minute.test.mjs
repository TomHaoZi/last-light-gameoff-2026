import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFile } from 'node:fs/promises';
import { lastMinute, REEL, reelCues } from '../dist/3d/last-minute.js';
import {
  BodyMotion,
  Suspension,
  handAction,
  durations,
  stepLength,
  gestureFor
} from '../dist/3d/body-motion.js';
import {
  selectSockets,
  stepSocket,
  bakePracticalField,
  practicalPasses,
  developField
} from '../dist/3d/practical-field.js';
import { underPlant, districts } from '../dist/3d/district-sites.js';
import { BACKROOMS_TRACK } from '../dist/3d/backrooms-track.js';

const base = new URL('../dist/3d/', import.meta.url);
const vendor = new URL('vendor/three.module.js', base).href;
const hooks = registerHooks({
  resolve(s, c, next) {
    return s === 'three' ? { url: vendor, shortCircuit: true } : next(s, c);
  }
});
const T = await import(vendor);
const { GLTFLoader } = await import(new URL('vendor/loaders/GLTFLoader.js', base));
const { galleryStations } = await import('../dist/3d/transfer-gallery.js');
const { preparePanes } = await import('../dist/3d/district-glass.js');
const { limb, forearmRoll } = await import('../dist/3d/film-rig.js');
const { setLens } = await import('../dist/3d/film-lens.js');
const { uploadTexture } = await import('../dist/3d/texture-transfer.js');
after(() => hooks.deregister());

test('a hidden phase links only the mounted deck, keeping its fallback available until it is replaced', async () => {
  const { phaseAssemblies } = await import('../dist/3d/arrival-pass.js');
  const night = new T.Group();
  const fallback = new T.Group();
  const deck = new T.Group();
  night.visible = false;
  night.add(fallback);
  assert.deepEqual(phaseAssemblies(night).children, [fallback]);

  night.add(deck);
  fallback.visible = false;
  assert.deepEqual(phaseAssemblies(night).children, [deck]);
  assert.deepEqual(night.children, [fallback, deck]);
  assert.equal(deck.parent, night);
  assert.equal(fallback.parent, night);
  assert.equal(night.visible, false);
});

test('a retired room never fits workers after a late transfer and active workers retain a local rig', async (t) => {
  const { createCreature, updateCreature } = await import('../dist/3d/creature.js?worker-transfer');
  let requests = 0,
    release;
  const transfer = new Promise((resolve) => {
    release = resolve;
  });
  t.mock.method(globalThis, 'fetch', async () => {
    requests++;
    await transfer;
    return new Response(null, { status: 503 });
  });
  const warn = t.mock.method(console, 'warn', () => {});
  const old = createCreature(0, 0);
  const fresh = createCreature(3, 2);
  assert.equal(requests, 1);
  assert.equal(old.group.children.length + fresh.group.children.length, 0);
  assert.doesNotThrow(() => updateCreature(fresh, { time: 0 }));
  old.retired = true;
  release();
  assert.equal(await old.ready, false);
  assert.equal(await fresh.ready, true);
  assert.equal(warn.mock.callCount(), 1);
  assert.equal(old.group.children.length, 0);
  assert.equal(fresh.group.userData.authoredCreature, false);
  assert.equal(fresh.group.children.length, 1);
  assert.ok(fresh.head && fresh.body.arms.length === 2);
  assert.doesNotThrow(() => updateCreature(fresh, { time: 0.46, moving: true, dt: 1 / 60, travel: 0.03 }));
});

test('a stalled creature request releases its network resources', async (t) => {
  const { loadCreatureModel } = await import('../dist/3d/creature-load.js');
  let aborted = false;
  t.mock.method(
    globalThis,
    'fetch',
    (_url, { signal }) =>
      new Promise((_resolve, reject) =>
        signal.addEventListener('abort', () => {
          aborted = true;
          reject(new Error('Aborted pending transfer'));
        })
      )
  );
  await assert.rejects(loadCreatureModel('late-worker-shift', { timeout: 15 }), /timed out/);
  assert.ok(aborted);
});

test('split wrist roll preserves hand contact and orientation after turns, reaches and a replay', () => {
  const joints = new Map();
  let parent = new T.Group();
  parent.position.set(0.75, 1.12, -0.85);
  parent.rotation.y = 0.84;
  for (const [name, length] of [
    ['arm', 0],
    ['elbow', 0.31],
    ['sleeve', 0.12],
    ['wrist', 0.15]
  ]) {
    const bone = new T.Bone();
    bone.position.y = -length;
    joints.set(name + '.L', bone);
    parent.add(bone);
    parent = bone;
  }
  const arm = limb(joints, 'L', ['arm', 'elbow', 'wrist']);
  const roll = forearmRoll(arm);
  const shoulder = arm.top.getWorldPosition(new T.Vector3());
  const hand = arm.tip;
  const point = new T.Vector3(),
    rotation = new T.Quaternion();
  for (let i = 0; i <= 240; i++) {
    const u = (i * Math.PI) / 120;
    const offset = new T.Vector3(0.31 * Math.cos(u), -0.17, 0.33 * Math.sin(u));
    const target = shoulder.clone().add(offset);
    const pole = i % 30 ? new T.Vector3(0, -1, -0.06) : offset;
    roll.reset();
    arm.solve(target, pole);
    hand.rotation.set(0.47, 1.39 * Math.sin(u), -0.27);
    const before = hand.getWorldQuaternion(rotation).clone();
    assert.ok(hand.getWorldPosition(point).distanceTo(target) < 1e-6);
    roll.relax();
    assert.ok(hand.getWorldPosition(point).distanceTo(target) < 1e-6);
    assert.ok(before.angleTo(hand.getWorldQuaternion(rotation)) < 1e-6);
  }
  roll.reset();
  arm.solve(shoulder, new T.Vector3());
  assert.ok(hand.getWorldPosition(point).toArray().every(Number.isFinite));
});

const shotNames = {
  opening: ['second', 'receipt', 'return', 'decision', 'hold', 'kept'],
  normal: ['shut', 'left', 'time', 'street', 'calls', 'busy', 'waiting'],
  complete: ['unlatch', 'evacuate', 'take', 'relief', 'home', 'time', 'corrected', 'street', 'calls', 'clear', 'dawn']
};

test('reduced motion fixes the lens and camera between cuts, including portrait and ultrawide', () => {
  const camera = new T.PerspectiveCamera();
  const mark = new T.Matrix4();
  const projection = new T.Matrix4();
  for (const [kind, duration] of Object.entries(REEL)) {
    for (const aspect of [16 / 9, 64 / 27, 5 / 4, 390 / 844, 3 / 4]) {
      let shot, distance;
      for (let i = 0; i <= Math.ceil(duration * 60); i++) {
        const pose = lastMinute(kind, i / 60, true);
        const focus = setLens(camera, pose, aspect);
        if (pose.shot !== shot) {
          shot = pose.shot;
          distance = focus;
          mark.copy(camera.matrixWorld);
          projection.copy(camera.projectionMatrix);
        } else {
          assert.ok(camera.matrixWorld.equals(mark), shot);
          assert.ok(camera.projectionMatrix.equals(projection), shot);
          assert.equal(focus, distance, shot);
        }
      }
    }
  }
});

for (const [kind, shots] of Object.entries(shotNames)) {
  test(kind + ' edit delivers both sides of the exchange once at mixed refresh rates', () => {
    const camera = new T.PerspectiveCamera();
    const all = reelCues(kind, 0, REEL[kind]);
    const exchange = {
      opening: ['!evacuate', '!keep-open'],
      normal: ['!farewell', '!window'],
      complete: ['!recovered', '!return']
    };
    assert.deepEqual(all.filter((c) => c.startsWith('!')), exchange[kind]);
    for (const step of [1 / 30, 1 / 144, 0.0971]) {
      const angles = new Set(),
        cues = [];
      for (let time = 0; time < REEL[kind]; time += step) {
        const pose = lastMinute(kind, time, false, 'en');
        const calm = lastMinute(kind, time, true, 'zh');
        angles.add(pose.shot);
        assert.equal(calm.travel, 0.5);
        assert.equal(calm.alarm, 0);
        assert.equal(calm.leaf, pose.leaf);
        assert.equal(calm.stamp, pose.stamp);
        assert.equal(calm.shot, pose.shot);
        for (const n of Object.values(pose)) if (typeof n === 'number') assert.ok(Number.isFinite(n));
        const x = setLens(camera, pose, time % 1 > 0.5 ? 390 / 844 : 16 / 9);
        assert.ok(Number.isFinite(x) && x > 0);
        assert.ok(camera.projectionMatrix.elements.every(Number.isFinite));
        cues.push(...reelCues(kind, time, time + step));
        assert.deepEqual(reelCues(kind, time, time), []);
      }
      assert.deepEqual([...angles], shots);
      assert.deepEqual(cues, all);
    }
    assert.equal(lastMinute(kind, -2).time, 0);
    assert.equal(lastMinute(kind, 999).time, REEL[kind]);
  });
}
test('only a complete register gets an all-clear, and a powered lamp survives an incomplete shift', () => {
  assert.equal(lastMinute('opening', 4.51).stamp, false);
  assert.equal(lastMinute('opening', 4.52).stamp, true);
  assert.equal(lastMinute('complete', 16.04).stamp, false);
  assert.equal(lastMinute('complete', 16.05).stamp, true);
  assert.equal(lastMinute('normal', 99).stamp, false);
  assert.ok(lastMinute('normal', 99).sign < 0.1);
  assert.equal(lastMinute('normal', 99, false, 'en', true).sign, 1);
  assert.equal(lastMinute('complete', 99).sign, 1);
  assert.equal(lastMinute('complete', 19, false, 'zh').caption, '所有人，都离开了。');
});

test('suspension is independent of refresh rate and does not overshoot on a long frame', () => {
  const samples = [30, 50, 60, 120, 165, 240].map((rate) => {
    const s = new Suspension();
    for (let i = 0; i < rate; i++) s.tick(1, 5, 1 / rate);
    assert.ok(s.x > 0 && s.x < 1);
    return s.x;
  });
  assert.ok(Math.max(...samples) - Math.min(...samples) < 1e-12);
  const s = new Suspension();
  s.tick(1, 8, 1 / 60);
  assert.ok(s.tick(1, 8, 1.2) <= 1);
});
test('crossing a yaw seam, landing, scene changes and reduced motion stay local to the body', () => {
  const body = new BodyMotion();
  const s = { level: {}, yaw: Math.PI - 0.001, pitch: 0, life: 'alive', gait: 0, grounded: true };
  body.update(s, 1 / 60, false, false);
  s.yaw = -Math.PI + 0.001;
  body.update(s, 1 / 60, false, true);
  assert.ok(Math.abs(body.side) < 0.01);
  s.grounded = false;
  s.vy = -6;
  body.update(s, 1 / 60, false, true);
  s.grounded = true;
  s.vy = 0;
  body.update(s, 1 / 60, false, true);
  assert.ok(body.compression < 0);
  s.level = {};
  body.update(s, 1 / 60, false, true);
  assert.equal(body.bob, 0);
  assert.equal(body.compression, 0);
  s.moving = true;
  s.vz = -6;
  s.sprint = true;
  body.update(s, 0.28, false, true);
  assert.ok(body.running > 0.89);
  body.update(s, 0.05, true, true);
  assert.equal(body.roll, 0);
  assert.equal(body.bob, 0);
  assert.ok(stepLength(s) > stepLength({}) && stepLength({}) > stepLength({ quiet: true }));
});
test('all hand actions have clean endpoints and distinct contact poses', () => {
  const contacts = [];
  for (const [kind, d] of Object.entries(durations)) {
    for (const t of [0, d, d + 0.22]) {
      const values = Object.values(handAction(kind, t));
      for (const v of values) assert.ok(Math.abs(v) < 1e-9, kind + ' residual ' + v);
    }
    const held = handAction(kind, d * 0.52);
    assert.ok(held.reach > 0.98);
    contacts.push(JSON.stringify(held));
  }
  assert.equal(new Set(contacts).size, 7); // Pull and mechanical latch share a loaded wrist.
  assert.equal(gestureFor('scene-door', { open: false }), 'pull');
  assert.equal(gestureFor('interact', { kind: 'C' }, { id: 'office' }), 'place');
});
test('reranking lamps never teleports an illuminated source', () => {
  const a = {},
    b = {},
    c = {};
  const slots = [
    { source: a, level: 1 },
    { source: b, level: 1 }
  ];
  selectSockets(slots, [b, c]);
  assert.equal(stepSocket(slots[0], 0.045), a);
  assert.ok(slots[0].level > 0 && slots[0].level < 1);
  assert.equal(stepSocket(slots[0], 0.08), c);
  assert.equal(slots[0].level, 0);
  assert.equal(stepSocket(slots[0], 0.036), c);
  assert.ok(slots[0].level < 1);
  selectSockets(slots, [c, b]);
  assert.equal(slots[1].source, b);
  selectSockets(slots, [a, c]);
  stepSocket(slots[1], 0, true);
  assert.equal(slots[1].source, a);
  assert.equal(slots[1].level, 1);
});
test('permanent light is blocked by masonry and ignores phase and moving platforms', () => {
  const map = { bounds: { minCol: 0, maxCol: 3, minRow: 0, maxRow: 2 }, walls: [] };
  const lights = [{ x: 1.2, y: 3, z: 3.6, strength: 19, type: 'general' }];
  const generate = () => bakePracticalField(map, lights, new Map(), 0);
  const clean = generate();
  const steps = practicalPasses(map, lights, new Map(), 0);
  assert.equal(developField(steps, -1), null);
  assert.deepEqual(developField(steps), clean);
  map.platforms = [
    { x: 3.6, z: 3.6, phase: 'day' },
    { x: 6, z: 3.6, phase: 'night' }
  ];
  assert.deepEqual(generate(), clean);
  const pixel = (13 * 36 + 22) * 4;
  assert.ok(clean.light.data[pixel] > 0);
  map.walls.push({ col: 1, row: 1, x: 3.6, z: 3.6 });
  assert.equal(generate().light.data[pixel], 0);
  assert.equal(generate().light.data[(13 * 36 + 13) * 4 + 3], 255);
});

test('the low roof lantern has a separate reflection plane from the high exit fixture', () => {
  const map = { bounds: { minCol: 0, maxCol: 3, minRow: 0, maxRow: 3 }, walls: [] };
  const bake = (y, theme = 2) =>
    bakePracticalField(map, [{ x: 3.6, y, z: 3.6, type: 'safe', strength: 12 }], new Map(), theme).lens;
  const has = (lens, channel) => lens.data.some((v, i) => i % 4 === channel && v > 0);
  const low = bake(1.35),
    high = bake(2.63);
  assert.ok(has(low, 3) && !has(low, 1));
  assert.ok(has(high, 1) && !has(high, 3));
  assert.ok(!has(bake(1.35, 0), 3));
});

test('412 existing skyline panes have independent room coordinates, including unlit and reverse faces', async () => {
  const bytes = await readFile(new URL('assets/env/roof-skyline.glb', base));
  const { scene } = await new GLTFLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    ''
  );
  for (const [style, count] of [112, 180, 120].entries()) {
    const rooms = new Map();
    for (const mesh of scene.getObjectByName('Skyline_' + style).children) {
      if (!['Dark window glazing', 'Inhabited interiors'].includes(mesh.material.name)) continue;
      preparePanes(mesh, style);
      const pane = mesh.geometry.getAttribute('pane');
      for (let i = 0; i < pane.count; i++) {
        const u = pane.getX(i),
          v = pane.getY(i),
          id = pane.getZ(i);
        assert.ok(Math.abs(Math.abs(u) - 1) < 0.0001 && Math.abs(Math.abs(v) - 1) < 0.0001);
        if (!rooms.has(id)) rooms.set(id, new Set());
        rooms.get(id).add(Math.sign(u) + '/' + Math.sign(v));
      }
    }
    assert.equal(rooms.size, count);
    for (const corners of rooms.values()) assert.equal(corners.size, 4);
  }
});

test('the pressed lid has one continuous highlight without rounding the clasp or changing clearances', async () => {
  const { rollLid } = await import('../dist/3d/film-props.js');
  const bytes = await readFile(new URL('assets/env/last-minute.glb', base));
  const { scene } = await new GLTFLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), ''
  );
  let curved = 0, untouched = 0, shared = 0;
  scene.getObjectByName('GaryLunch').traverse(o => {
    if (!o.isMesh || o.material.name !== 'Casting') return;
    const { position, normal } = o.geometry.attributes;
    const points = position.clone(), before = normal.clone();
    const joins = new Map();
    rollLid(o.geometry);
    assert.deepEqual(points.array, position.array);
    for (let i = 0; i < position.count; i++) {
      const n = new T.Vector3().fromBufferAttribute(normal,i);
      const old = new T.Vector3().fromBufferAttribute(before,i);
      assert.ok(Math.abs(n.length()-1)<.0001);
      assert.equal(n.x, old.x);
      if (n.distanceTo(old)<.0001) { untouched++; continue; }
      const point = new T.Vector3().fromBufferAttribute(position,i);
      assert.ok(point.y >= -.1181 && Math.abs(Math.hypot((point.y+.118)/.076,point.z/.096)-1)<.053);
      curved++;
      if (Math.abs(n.x)>.001) continue;
      const address = point.toArray().map(v=>Math.round(v*1e6)).join();
      const previous = joins.get(address);
      if (previous) {
        assert.ok(previous.dot(n)>.999999);
        shared++;
      }
      joins.set(address,n);
    }
  });
  assert.ok(curved>20 && shared>10 && untouched>100, JSON.stringify({curved,shared,untouched}));
});

test('all five Blender workshops contain real geometry, surface colours and independent moving pivots', async () => {
  const kits = {
    'portrait-kit': ['GaryCap', 'CombedHair', 'LooseTie', 'CountingCap', 'KeeperFrames'],
    'last-minute': [
      'Hour',
      'Minute',
      'Second',
      'StrikeBar',
      'TimeLever',
      'GaryLunch',
      'EastDoor',
      'WestDoor',
      'Bench',
      'CloakRoom'
    ],
    'night-service': [
      'CagePendant',
      'B2SteamHeader',
      'DeptClock',
      'ArchiveCall',
      'ReturnGovernor',
      'DeptHour',
      'DeptMinute',
      'DeptDeadbeat'
    ],
    'west-district': ['TowerCrane', 'CraneBlock', 'Reservoir', 'DistrictBoilers'],
    'transfer-gallery': [
      'DispatchLoom',
      'ReturnPlenum',
      'ReturnRotor',
      'NegativeTrack',
      'NegativeCarrier',
      'StairMain',
      'PostBeacon'
    ]
  };
  const partCount = {
    'portrait-kit': 197,
    'last-minute': 789,
    'night-service': 523,
    'west-district': 1008,
    'transfer-gallery': 429
  };
  for (const [file, required] of Object.entries(kits)) {
    const bytes = await readFile(new URL('assets/env/' + file + '.glb', base));
    const { scene } = await new GLTFLoader().parseAsync(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
      ''
    );
    for (const id of required) {
      const part = scene.getObjectByName(id);
      assert.ok(part, file + ' lacks ' + id);
      const bounds = new T.Box3().setFromObject(part);
      assert.ok(!bounds.isEmpty() && [...bounds.min, ...bounds.max].every(Number.isFinite));
      if (file === 'transfer-gallery') {
        const offset = id === 'NegativeCarrier' ? -0.469 : id === 'ReturnRotor' ? -0.451 : 0;
        const heights = {
          NegativeCarrier: 4.85,
          NegativeTrack: 4.85,
          ReturnRotor: 4.15,
          ReturnPlenum: 4.15,
          StairMain: 3.6
        };
        assert.ok(
          (heights[id] || 3.3) + offset + bounds.min.y > 1.66 + 5.7 ** 2 / 36 + 0.08,
          'jump clearance at ' + id
        );
      }
    }
    let total = 0;
    scene.traverse((node) => {
      total += node.userData.fabricated_parts || 0;
      if (node.isMesh) {
        assert.ok(node.geometry.attributes.color && node.geometry.attributes.normal, node.name);
        assert.equal(node.material.vertexColors, true);
        assert.ok(node.geometry.attributes.position.count >= 3);
      }
    });
    assert.equal(total, partCount[file], file + ' workshop inventory');
  }
});
test('transfer props share neither phase data nor collision pads, and district lots never replace the roof', () => {
  const bays = galleryStations(BACKROOMS_TRACK);
  assert.equal(bays.length, 15);
  assert.deepEqual(bays, galleryStations({ ...BACKROOMS_TRACK, obstacles: [] }));
  for (const bay of bays) {
    assert.ok(bay.z < BACKROOMS_TRACK.startZ && bay.z > BACKROOMS_TRACK.endZ);
    assert.ok(bay.y >= 3.3);
  }
  assert.ok(!underPlant('CityLowRise', 42, 17, 42, 17));
  for (const [, i, j] of districts) {
    assert.ok(underPlant('CityLowRise', 42 + i * 12, 17 + j * 12, 42, 17));
    assert.ok(!underPlant('RoofPlayerPath', 42 + i * 12, 17 + j * 12, 42, 17));
  }
});
test('a cancelled upload cleans its temporary GPU target and closes every strip, including the last short one', async () => {
  const create = globalThis.createImageBitmap;
  const closed = [],
    positions = [];
  try {
    globalThis.createImageBitmap = async (im, x, y, w, h) => ({
      width: w,
      height: h,
      close() {
        closed.push(h);
      }
    });
    const tex = new T.Texture({ width: 32, height: 55 });
    let disposed = 0;
    const renderer = {
      initTexture(q) {
        q.addEventListener('dispose', () => disposed++);
      },
      copyTextureToTexture(src, dest, from, pos) {
        positions.push(pos.y);
      }
    };
    const warmed = await uploadTexture(
      renderer,
      tex,
      () => true,
      16,
      async () => {}
    );
    assert.deepEqual(positions, [0, 16, 32, 48]);
    assert.deepEqual(closed, [16, 16, 16, 7]);
    assert.equal(disposed, 0);
    assert.notEqual(warmed.source, tex.source);
    assert.equal(warmed.image, tex.image);
    let n = 0;
    assert.equal(
      await uploadTexture(
        renderer,
        tex,
        () => n < 2,
        16,
        async () => {
          n++;
        }
      ),
      null
    );
    assert.equal(disposed, 1);
    assert.deepEqual(closed.slice(4), [16, 16]);
    assert.equal(positions.length, 5);
    warmed.dispose();
    tex.dispose();
  } finally {
    if (create) globalThis.createImageBitmap = create;
    else delete globalThis.createImageBitmap;
  }
});
test('the lift reuses both nurse maps at full anisotropy and keeps the original when staging fails', async (t) => {
  const { prepareNurseTextures, applyPreparedCreatureTextures, stagedTexture } =
    await import('../dist/3d/creature-textures.js');
  const { ArrivalPass } = await import('../dist/3d/arrival-pass.js');
  class Bitmap {
    width = 64;
    height = 260;
    close() {}
  }
  for (const [name, value] of Object.entries({
    ImageBitmap: Bitmap,
    createImageBitmap: async () => new Bitmap(),
    requestIdleCallback: queueMicrotask,
    requestAnimationFrame: queueMicrotask
  })) {
    const old = Object.getOwnPropertyDescriptor(globalThis, name);
    t.after(() => {
      if (old) Object.defineProperty(globalThis, name, old);
      else delete globalThis[name];
    });
    globalThis[name] = value;
  }
  const source = new T.Mesh(
    new T.BoxGeometry(),
    new T.MeshStandardMaterial({
      map: new T.Texture(new Bitmap()),
      normalMap: new T.Texture(new Bitmap())
    })
  );
  const { map, normalMap } = source.material;
  for (const failing of [false, true]) {
    const uploads = [],
      strips = [];
    const { promise, resolve } = Promise.withResolvers();
    const renderer = {
      properties: new WeakMap(),
      capabilities: { getMaxAnisotropy: () => 16 },
      getContext: () => ({ isContextLost: () => false }),
      domElement: { addEventListener() {}, removeEventListener: resolve },
      initTexture: (tex) => uploads.push(tex),
      copyTextureToTexture(src, dest, box, offset) {
        if (failing) throw Error('strip transfer not supported');
        strips.push(offset.y);
      }
    };
    const pass = new ArrivalPass();
    for (const tex of [map, normalMap]) {
      renderer.properties.set(tex, {});
      pass.textures.add(tex);
    }
    prepareNurseTextures(renderer, source, () => true);
    prepareNurseTextures(renderer, source, () => true);
    assert.ok(stagedTexture(renderer, map) && stagedTexture(renderer, normalMap));
    pass.advance({ renderer });
    assert.deepEqual(uploads, []);
    await promise;
    assert.deepEqual(strips, failing ? [] : [0, 256, 0, 256]);
    assert.equal(stagedTexture(renderer, map), !failing);
    assert.equal(stagedTexture(renderer, normalMap), !failing);
    for (const crimson of [false, true]) {
      const group = source.clone();
      group.material = source.material.clone();
      applyPreparedCreatureTextures({ body: { group }, renderer, crimson });
      assert.equal(group.material.map, failing ? map : uploads[0]);
      assert.equal(group.material.normalMap, failing ? normalMap : uploads[1]);
      assert.equal(group.material.map.anisotropy, 8);
      assert.equal(group.material.normalMap.anisotropy, 8);
    }
  }
});

test('neckband and both straps are smooth skinned pieces shared between costumes', async () => {
  const { tailor, cutUniform } = await import('../dist/3d/workwear.js');
  const bytes = await readFile(new URL('assets/creature/late-worker-shift.glb', base));
  const loader = new GLTFLoader().register(() => ({
    name: 'omitMaps',
    loadTexture: () => Promise.resolve(new T.Texture())
  }));
  const { scene } = await loader.parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    ''
  );
  const uniform = scene.getObjectByName('Clothing_boiler');
  const unchanged = uniform.geometry.attributes.position.array.slice();
  const trim = tailor(uniform.geometry, uniform.skeleton);
  assert.equal(tailor(uniform.geometry, uniform.skeleton), trim);
  const shirt = cutUniform(uniform.geometry, false);
  const lining = cutUniform(uniform.geometry, true);
  assert.equal(cutUniform(uniform.geometry, false), shirt);
  assert.equal(cutUniform(uniform.geometry, true), lining);
  assert.equal(shirt.attributes.position, uniform.geometry.attributes.position);
  assert.equal(lining.attributes.skinWeight, shirt.attributes.skinWeight);
  // 15 rows of 4 quads per strap. Their replacements alone should draw.
  assert.equal(uniform.geometry.index.count - shirt.index.count, 2 * 15 * 4 * 6);
  assert.ok(lining.index.count < shirt.index.count);
  const { skinWeight, skinIndex, position, stitch } = trim.attributes;
  const parts = new Set();
  for (let i = 0; i < position.count; i++) {
    const weights = new T.Vector4().fromBufferAttribute(skinWeight, i);
    assert.ok(Math.abs(weights.manhattanLength() - 1) < 1e-5);
    assert.ok(weights.toArray().every((x) => x >= 0));
    assert.ok(
      new T.Vector4()
        .fromBufferAttribute(skinIndex, i)
        .toArray()
        .every((j) => j < uniform.skeleton.bones.length)
    );
    const p = new T.Vector3().fromBufferAttribute(position, i);
    assert.ok(p.y > 1.36 && p.y < 1.6 && Math.abs(p.z) < 0.16 && Math.abs(p.x) < 0.14);
    parts.add(stitch.getZ(i) ? 'collar' : p.x > 0 ? 'left' : 'right');
  }
  assert.deepEqual(parts, new Set(['collar', 'left', 'right']));
  // Follow each needle path along the two straps. The lifting arm must act
  // on the cloth without a discontinuity where neck weights take over.
  const previous = new Map();
  let maxDelta = 0, pull = 0;
  for (let i = 0; i < position.count; i++) {
    if (stitch.getZ(i)) continue;
    const path = Math.sign(position.getX(i)) * (1 + stitch.getX(i));
    let weight = 0;
    for (let j=0; j<4; j++) {
      const bone = uniform.skeleton.bones[skinIndex.getComponent(i,j)];
      if (bone.name.startsWith('upperarm')) weight += skinWeight.getComponent(i,j);
    }
    maxDelta = Math.max(maxDelta, Math.abs(weight - (previous.get(path) ?? weight)));
    pull = Math.max(pull, weight);
    previous.set(path, weight);
  }
  assert.ok(pull > .21 && maxDelta < .06, JSON.stringify({pull, maxDelta}));
  assert.deepEqual(uniform.geometry.attributes.position.array, unchanged);
});
test('the arrival pass can never cull the landing through an open door', async () => {
  const { behindDoors } = await import('../dist/3d/arrival-pass.js');
  const { liftRidePose } = await import('../dist/3d/lift-ride.js');
  const { LIFT_RIDE_DURATION, LIFT_SWAP_TIME } = await import('../dist/3d/building-lift.js');
  let linked = 0;
  for (let elapsed = 0; elapsed < LIFT_RIDE_DURATION; elapsed += 0.001) {
    assert.equal(behindDoors({ elapsed, swapped: false }), false);
    const ride = { elapsed, swapped: elapsed >= LIFT_SWAP_TIME };
    if (!behindDoors(ride)) continue;
    linked++;
    assert.equal(liftRidePose(ride).doorOpen, 0);
    assert.equal(liftRidePose(ride, true).doorOpen, 0);
  }
  assert.ok(linked >= 1450);
  assert.equal(behindDoors(null), false);
});
test('a moving cab builds in slices, with a synchronous exit for late and direct arrivals', async () => {
  const { ArrivalPass } = await import('../dist/3d/arrival-pass.js');
  const { LIFT_REOPEN_TIME } = await import('../dist/3d/lift-ride.js');
  let steps = 0;
  const clock = { now: () => 2.5 * steps };
  function* landing() {
    for (let i = 0; i < 12; i++) {
      steps++;
      yield;
    }
  }
  const pass = new ArrivalPass();
  pass.begin(landing(), true);
  assert.equal(steps, 0);
  assert.equal(pass.finishLanding({ swapped: true, elapsed: 1.53 }, clock), false);
  assert.equal(steps, 2);
  assert.equal(pass.finishLanding({ swapped: true, elapsed: 1.56 }, clock), false);
  assert.equal(steps, 4);
  assert.equal(pass.finishLanding({ swapped: true, elapsed: LIFT_REOPEN_TIME - 0.8 }, clock), true);
  assert.equal(steps, 12);
  assert.equal(pass.assembly, null);
  pass.begin(landing(), false);
  assert.equal(steps, 24);
  pass.begin(landing(), true);
  assert.equal(pass.finishLanding(null, clock), true);
  assert.equal(steps, 36);
});

test('arrival staging keeps transform parents, separates layouts and retries material revisions', async () => {
  const { ArrivalPass } = await import('../dist/3d/arrival-pass.js');
  const stage = new T.Group(),
    pass = new ArrivalPass();
  const mat = new T.MeshStandardMaterial();
  mat.map = new T.Texture({ width: 4, height: 4 });
  const geom = new T.BoxGeometry();
  const plain = new T.Mesh(geom, mat),
    instance = new T.InstancedMesh(geom, mat, 1);
  const twin = plain.clone();
  const hidden = new T.Mesh(geom, new T.MeshBasicMaterial());
  hidden.visible = false;
  stage.add(plain, twin, instance, hidden);
  pass.collect(stage, true);
  pass.collect(stage, true);
  assert.deepEqual(pass.links, [plain, instance]);
  assert.equal(pass.textures.size, 1);
  const draws = [],
    maps = [];
  const renderer = {
    compile(root) {
      draws.push([...root.children]);
      return new Set([mat]);
    },
    properties: {
      get() {
        return {};
      }
    },
    initTexture(tex) {
      maps.push(tex);
    }
  };
  pass.advance({ renderer });
  assert.deepEqual(draws, [[plain, instance]]);
  assert.equal(plain.parent, stage);
  assert.equal(instance.parent, stage);
  assert.equal(pass.proxies.children.length, 0);
  pass.advance({ renderer });
  assert.deepEqual(maps, [mat.map]);
  mat.needsUpdate = true;
  pass.collect(stage, false);
  assert.deepEqual(pass.links, [plain, instance]);
  renderer.compile = () => {
    throw Error('lost context');
  };
  assert.throws(() => pass.link({ renderer }, false), /lost context/);
  assert.equal(pass.proxies.children.length, 0);
  assert.equal(instance.parent, stage);
});

test('a crowded 30 Hz office leaves time for uploads before the lift reopens', async (t) => {
  const { ArrivalPass } = await import('../dist/3d/arrival-pass.js');
  const { LIFT_REOPEN_TIME } = await import('../dist/3d/lift-ride.js');
  let clock = 0,
    reflected = 0,
    lastLink = 0;
  t.mock.method(performance, 'now', () => clock);
  const pass = new ArrivalPass();
  const program = { program: {}, isReady: () => true, getUniforms: () => reflected++ };
  const renderer = {
    properties: { get: () => ({ programs: new Map([['layout', program]]) }) },
    compile(proxy) {
      assert.ok(proxy.children.length <= 12);
      clock += 1.85;
      return new Set([proxy.children[0].material]);
    }
  };
  pass.links.push(...Array.from({ length: 420 }, () => new T.Mesh()));
  for (let n = 0; n < 40 && pass.links.length; n++) {
    const elapsed = 1.72 + n / 30;
    const previous = clock;
    pass.advance({ renderer }, { elapsed });
    assert.ok(clock - previous < 3.71);
    assert.equal(reflected, 0);
    lastLink = elapsed;
  }
  assert.equal(pass.links.length, 0);
  assert.ok(lastLink <= LIFT_REOPEN_TIME - 0.5);
  pass.advance({ renderer });
  assert.equal(reflected, 1);
});

test('the closed cab can prepare geometry without touching the live target or shadow refresh', async (t) => {
  const { ArrivalPass } = await import('../dist/3d/arrival-pass.js');
  const { LIFT_REOPEN_TIME } = await import('../dist/3d/lift-ride.js');
  t.mock.method(performance, 'now', () => 0);
  const pass = new ArrivalPass();
  const scene = new T.Scene();
  const stage = new T.Group();
  const rig = new T.Group();
  const camera = new T.PerspectiveCamera();
  scene.add(stage, rig);
  scene.environment = new T.Texture();
  scene.environmentIntensity = 0.39;
  scene.fog = new T.FogExp2();
  const visible = Array.from({ length: 290 }, () => new T.Mesh());
  const inactive = new T.Group();
  inactive.visible = false;
  inactive.add(new T.Mesh());
  stage.add(inactive, ...visible);
  const bindingTarget = new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const frame = new T.WebGLRenderTarget(2560, 1440);
  const seen = new Set();
  let batch, current = frame;
  const renderer = {
    shadowMap: { needsUpdate: true },
    getRenderTarget: () => current,
    setRenderTarget: (target) => { current = target; },
    render(borrowed, eye) {
      assert.equal(current, bindingTarget);
      assert.equal(this.shadowMap.needsUpdate, false);
      assert.equal(eye, camera);
      assert.equal(borrowed.children[0], rig);
      assert.equal(borrowed.environment, scene.environment);
      assert.equal(borrowed.environmentIntensity, scene.environmentIntensity);
      assert.equal(borrowed.fog, scene.fog);
      assert.ok(borrowed.children.length <= 97);
      batch = borrowed;
      for (const mesh of borrowed.children.slice(1)) {
        assert.equal(mesh.parent, stage);
        assert.ok(!seen.has(mesh));
        seen.add(mesh);
      }
    }
  };
  const view = { scene, camera, stage, rig, renderer, bindingTarget };
  const sample = (lead, swapped = true) => pass.advance(view, { elapsed: LIFT_REOPEN_TIME - lead, swapped });
  sample(1);
  sample(.4, false);
  sample(.04);
  sample(-.3);
  pass.advance({ ...view, bindingTarget: null }, { elapsed: LIFT_REOPEN_TIME - .4, swapped: true });
  assert.equal(seen.size, 0);
  const pending = { program: {}, isReady: () => false };
  pass.reflect.add(pending);
  sample(.44);
  assert.equal(seen.size, 0);
  pass.reflect.clear();
  for (let tick = 0; tick < 15; tick++) {
    sample(.5 - tick / 30);
    assert.equal(current, frame);
    assert.equal(renderer.shadowMap.needsUpdate, true);
    assert.equal(batch.children.length, 0);
    assert.equal(rig.parent, scene);
  }
  assert.deepEqual(seen, new Set(visible));
  pass.open(view);
  assert.equal(pass.pendingMeshes, null);
  assert.equal(pass.bindingScene, null);
});

test('a failed geometry warmup restores the frame target and a disabled shadow refresh', async () => {
  const { ArrivalPass } = await import('../dist/3d/arrival-pass.js');
  const pass = new ArrivalPass();
  const stage = new T.Group().add(new T.Mesh());
  const frame = {};
  let current = frame;
  const renderer = {
    getRenderTarget: () => current,
    setRenderTarget: (target) => { current = target; },
    shadowMap: { needsUpdate: false },
    render() { throw new Error('context interrupted'); }
  };
  const view = { renderer, scene: new T.Scene(), stage, bindingTarget: {}, rig: new T.Group() };
  assert.throws(() => pass.bindLanding(view, { elapsed: 2.65, swapped: true }), /context interrupted/);
  assert.equal(renderer.shadowMap.needsUpdate, false);
  assert.equal(current, frame);
  assert.equal(pass.bindingScene.children.length, 0);
  assert.equal(stage.children[0].parent, stage);
});

test('linking the roof car isolates the live shadow pass and defers reflection until ready', async () => {
  const { ArrivalPass, primeCar } = await import('../dist/3d/arrival-pass.js');
  const incoming = new ArrivalPass(),
    scene = new T.Scene(),
    rig = new T.Group();
  const camera = new T.PerspectiveCamera(),
    rim = new T.DirectionalLight();
  const liftCab = { group: new T.Group() };
  const mesh = new T.Mesh();
  rig.add(rim);
  liftCab.group.add(mesh);
  scene.add(rig, camera, liftCab.group);
  scene.environment = new T.Texture();
  scene.fog = new T.Fog(0x405060, 1, 32);
  let ready = false,
    reflected = 0;
  const program = { program: {}, isReady: () => ready, getUniforms: () => reflected++ };
  const renderer = {
    properties: { get: () => ({ programs: new Map([['cab', program]]) }) },
    compile(group, eye, target) {
      assert.equal(eye, camera);
      assert.notEqual(target, scene);
      assert.equal(target.environment, scene.environment);
      assert.equal(target.fog, scene.fog);
      assert.equal(target.children[0], rig);
      assert.equal(rim.castShadow, true);
      assert.equal(group.children[0], liftCab.group);
      return new Set([mesh.material]);
    }
  };
  const view = { incoming, scene, camera, rig, rim, renderer, liftCab };
  primeCar(view, { to: 'roof' });
  assert.equal(rim.castShadow, false);
  assert.equal(rig.parent, scene);
  assert.equal(liftCab.group.parent, scene);
  incoming.advance(view);
  assert.equal(reflected, 0);
  ready = true;
  incoming.advance(view);
  assert.equal(reflected, 1);
  assert.equal(incoming.reflect.size, 0);
  renderer.compile = () => {
    throw Error('lost context');
  };
  assert.throws(() => primeCar(view, { to: 'roof' }), /lost context/);
  assert.equal(rim.castShadow, false);
});

test('priming a culled character never unhides or reparents it', async () => {
  const { ArrivalPass } = await import('../dist/3d/arrival-pass.js');
  const actor = new T.Group(),
    pass = new ArrivalPass(),
    mesh = new T.Mesh();
  actor.visible = false;
  actor.add(mesh);
  pass.collect(actor, true);
  assert.equal(pass.links.length, 0);
  pass.collect(actor, true, true);
  pass.collect(actor, true, true);
  assert.deepEqual(pass.links, [mesh]);
  assert.equal(actor.visible, false);
  assert.equal(mesh.parent, actor);
});
test('each wrist catches, peels away and recovers on its own continuous contact clock', async () => {
  const { clerkCaptureFrame, defenceBeat, CLERK_CAPTURE_TIME, CLERK_REVIVAL_TIME } =
    await import('../dist/3d/mourning-capture.js');
  const sample = (life, lifeTimer) => clerkCaptureFrame({ life, lifeTimer, mourningCapture: { side: 1 } });
  const early = sample('dying', 0.127);
  assert.ok(defenceBeat(early).force > defenceBeat(early, true).force + 0.51);
  const peels = sample('dying', 0.476);
  assert.ok(defenceBeat(peels, true).wrench > defenceBeat(peels).wrench);
  for (const [life, duration] of [
    ['dying', CLERK_CAPTURE_TIME],
    ['respawning', CLERK_REVIVAL_TIME]
  ]) {
    for (const free of [true, false]) {
      let previous;
      for (let i = 0; i <= Math.ceil(duration * 1000); i++) {
        const frame = defenceBeat(sample(life, i / 1000), free);
        for (const [k, v] of Object.entries(frame)) {
          assert.ok(Number.isFinite(v) && Math.abs(v) <= 1, k);
          if (previous) assert.ok(Math.abs(previous[k] - v) < 0.022, k + ' snapped at ' + i);
        }
        assert.ok(frame.fold + frame.fan <= 1.001, 'morph weights overshoot ' + i);
        previous = frame;
      }
      if (life === 'respawning') assert.equal(previous.weight, 0);
    }
  }
});

test('animated depth programs warm once per layout and remain owned by the character', async (t) => {
  const { makeOfficeProgramWarmup } = await import('../dist/3d/office-phase-programs.js');
  const original = globalThis.requestAnimationFrame;
  globalThis.requestAnimationFrame = queueMicrotask;
  t.after(() => {
    if (original) globalThis.requestAnimationFrame = original;
    else delete globalThis.requestAnimationFrame;
  });
  const scene = new T.Scene();
  const stage = new T.Group();
  scene.add(stage);
  const casts = new T.Group();
  const cloth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
  cloth.customProgramCacheKey = () => 'deforming';
  for (const depth of [cloth, cloth, undefined]) {
    const mesh = new T.SkinnedMesh(new T.BoxGeometry(), new T.MeshStandardMaterial());
    mesh.castShadow = true;
    mesh.customDepthMaterial = depth;
    casts.add(mesh);
  }
  const linked = [];
  const freed = [];
  const shadow = { map: {}, camera: new T.Camera() };
  const screen = {};
  let target = screen;
  const renderer = {
    properties: { get: () => ({}) },
    getRenderTarget: () => target,
    setRenderTarget: (value) => {
      target = value;
    },
    async compileAsync(proxy, camera) {
      assert.equal(camera, shadow.camera);
      assert.equal(target, shadow.map);
      linked.push(proxy.material);
      proxy.material.addEventListener('dispose', () => freed.push(proxy.material));
    }
  };
  const warm = makeOfficeProgramWarmup(renderer, stage, new T.Group(), shadow, () => !!stage.parent);
  await Promise.all([warm(casts), warm(casts)]);
  assert.equal(linked.length, 2);
  assert.equal(linked[0], cloth);
  assert.equal(cloth.side, T.BackSide);
  assert.equal(target, screen);
  scene.remove(stage);
  assert.deepEqual(freed, [linked[1]]);
  cloth.dispose();
  assert.deepEqual(freed, [linked[1], cloth]);
});

test('one reflection pass covers shared programs and skips stale or unfinished links', async () => {
  const { makeOfficeProgramWarmup } = await import('../dist/3d/office-phase-programs.js');
  const stage = new T.Group();
  const seen = [];
  const link = (label, ready = true) => ({
    program: {},
    isReady: () => ready,
    getUniforms: () => seen.push(label)
  });
  const released = link('released');
  const waiting = link('waiting', false);
  const shared = link('skin');
  const programs = new Map([shared, released, link('hair'), waiting].map((program, i) => [i, program]));
  const renderer = { properties: { get: () => ({ programs }) } };
  stage.add(new T.Mesh(), new T.Mesh());
  let turns = 0;
  const schedule = async () => {
    turns++;
    released.program = null;
  };
  const warm = makeOfficeProgramWarmup(renderer, stage, new T.Group(), {}, () => true, schedule);
  await warm(stage);
  assert.equal(turns, 1);
  assert.deepEqual(seen, ['skin', 'hair']);
  waiting.isReady = () => true;
  await warm(stage);
  assert.deepEqual(seen, ['skin', 'hair', 'waiting']);
});
