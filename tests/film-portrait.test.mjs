import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFile } from 'node:fs/promises';
import { lastMinute } from '../dist/3d/last-minute.js';

const base = new URL('../dist/3d/', import.meta.url);
const url = new URL('vendor/three.module.js', base).href;
const hooks = registerHooks({
  resolve(name, context, next) {
    return name === 'three' ? { url, shortCircuit: true } : next(name, context);
  }
});
after(() => hooks.deregister());
const T = await import(url);
const { GLTFLoader } = await import(new URL('vendor/loaders/GLTFLoader.js', base));
const { expression } = await import('../dist/3d/film-portrait.js');
const { setLens } = await import('../dist/3d/film-lens.js');

async function scene(path) {
  // Fit against the shipped skin weights and triangles. Node needs no image decoder here.
  const bytes = await readFile(new URL('assets/' + path + '.glb', base));
  const loader = new GLTFLoader().register(() => ({
    name: 'noImages',
    loadTexture: () => Promise.resolve(new T.Texture())
  }));
  const asset = await loader.parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    ''
  );
  asset.scene.updateMatrixWorld(true);
  return asset.scene;
}

const worker = await scene('creature/late-worker-shift');
const skin = worker.getObjectByName('Skin_boiler');
const eyes = worker.getObjectByName('Eyes');
const joints = new Map(skin.skeleton.bones.map((b) => [b.userData.name ?? b.name, b]));

function vertices(mesh) {
  return Array.from({ length: mesh.geometry.attributes.position.count }, (_, i) =>
    mesh.getVertexPosition(i, new T.Vector3()).applyMatrix4(mesh.matrixWorld)
  );
}

function eachFace(mesh, visit) {
  const points = vertices(mesh);
  const index = mesh.geometry.index.array;
  const face = new T.Triangle();
  for (let i = 0; i < index.length; i += 3) {
    visit(face.set(points[index[i]], points[index[i + 1]], points[index[i + 2]]));
  }
}

test('the comb clears both ears under the work cap and the taller crown', async () => {
  const kit = await scene('env/portrait-kit');
  const hair = kit.getObjectByName('CombedHair');
  const local = joints.get('head').matrixWorld.clone().invert();
  const ears = vertices(skin)
    .map((v) => v.applyMatrix4(local))
    .filter((v) => Math.abs(v.x) > 0.071 && v.y > -0.009 && v.y < 0.048 && v.z > -0.014 && v.z < 0.0185);
  assert.ok(ears.length > 500);
  const clearance = [-1, 1].map((side) =>
    new T.Box3().setFromPoints(ears.filter((p) => side * p.x > 0)).expandByScalar(0.001)
  );
  for (const height of [0.93, 1]) {
    hair.scale.y = height;
    hair.updateMatrixWorld(true);
    let checks = 0;
    hair.traverse((mesh) => {
      if (!mesh.isMesh) return;
      eachFace(mesh, (face) => {
        checks++;
        for (const box of clearance) assert.ok(!box.intersectsTriangle(face), 'lock inside the ear margin');
      });
    });
    assert.ok(checks > 0);
  }
});

// Orthographic front view. Cast one ray through each quarter-millimetre
// cell in the eye region. Compare the front skin and cornea at each hit.
function depths(mesh) {
  const z = new Float32Array(400 * 56);
  const ray = new T.Ray(new T.Vector3(), new T.Vector3(0, 0, -1));
  const hit = new T.Vector3();
  const box = new T.Box3();
  eachFace(mesh, (face) => {
    box.setFromPoints([face.a, face.b, face.c]);
    if (box.max.z < 0.11 || box.min.y > 1.689 || box.max.y < 1.675) return;
    const left = Math.max(-200, Math.ceil(box.min.x * 4000));
    const top = Math.min(55, Math.floor((box.max.y - 1.675) * 4000));
    for (let y = Math.max(0, Math.ceil((box.min.y - 1.675) * 4000)); y <= top; y++) {
      for (let x = left; x <= Math.min(199, Math.floor(box.max.x * 4000)); x++) {
        ray.origin.set(x / 4000, 1.675 + y / 4000, 0.25);
        if (!ray.intersectTriangle(face.a, face.b, face.c, false, hit)) continue;
        const i = y * 400 + x + 200;
        z[i] = Math.max(hit.z, z[i]);
      }
    }
  });
  return z;
}
test('a raised eyebrow no longer leaves the inner corner open at the cut', () => {
  const act = expression(joints, 0);
  function exposed(time) {
    act(lastMinute('opening', time, false), 1, 0, 0);
    worker.updateMatrixWorld(true);
    const a = depths(skin),
      b = depths(eyes);
    return b.reduce((n, d, i) => n + Number(d > a[i]), 0);
  }
  const first = exposed(8.72);
  assert.ok(first > 3000);
  assert.equal(exposed(8.93), 0);
  assert.ok(exposed(9.2) > 3000);
  assert.equal(exposed(8.72), first, 'replay must sample exactly the same pose');
});

test('the lens follows the nearer eye through a turn without moving the framing', () => {
  const head = new T.Group();
  const camera = new T.PerspectiveCamera(30, 16 / 9, 0.02, 110);
  for (const [kind, t] of [
    ['opening', 8.93],
    ['complete', 9.3]
  ]) {
    const frame = lastMinute(kind, t, false);
    setLens(camera, frame, 16 / 9);
    const rotation = camera.quaternion.clone();
    head.position.set(0, 0, -1.24).applyMatrix4(camera.matrixWorld);
    head.scale.set(0.95, 1.025, 1.025);
    for (let i = -45; i <= 45; i++) {
      head.rotation.y = (i * Math.PI) / 100;
      const focus = setLens(camera, frame, 16 / 9, head);
      const depths = [-0.0305, 0.0305].map(
        (x) => -head.localToWorld(new T.Vector3(x, 0.038, 0.105)).applyMatrix4(camera.matrixWorldInverse).z
      );
      assert.ok(Math.abs(focus - Math.min(...depths)) <= 0.00301);
      assert.ok(rotation.angleTo(camera.quaternion) < 1e-6);
    }
    const still = lastMinute(kind, t, true);
    assert.equal(setLens(camera, still, 16 / 9), setLens(camera, still, 16 / 9, head));
  }
});

test('each actor gets a separate pose, a working jaw and only one fitted body', async (t) => {
  const { createCanvas } = await import('@napi-rs/canvas');
  const { castMember } = await import('../dist/3d/film-cast.js');
  const kit = await scene('env/portrait-kit');
  const neutral = await scene('creature/late-worker-shift');
  // Decode from the on-disk fixture above instead of making a network request.
  t.mock.method(globalThis, 'fetch', async () => new Response(new ArrayBuffer(0)));
  t.mock.method(GLTFLoader.prototype, 'parseAsync', async () => ({ scene: neutral }));
  const previous = globalThis.document;
  globalThis.document = { createElement: () => createCanvas(512, 512) };
  t.after(() => {
    if (previous) globalThis.document = previous;
    else delete globalThis.document;
  });

  const set = new T.Scene(),
    fringes = [],
    sockets = [],
    jawBones = new Set();
  for (let index = 0; index < 4; index++) {
    const actor = await castMember(set, index, kit);
    const parts = [];
    actor.model.traverseVisible((o) => {
      if (o.isSkinnedMesh) parts.push(o);
    });
    for (const part of parts) {
      assert.ok(part.boundingSphere?.radius >= 1.027, part.name);
      assert.ok(part.boundingSphere.containsPoint(new T.Vector3(0, 1.84, 0)));
      assert.ok(part.boundingSphere.containsPoint(new T.Vector3(0, 0, 0.46)));
    }
    const teeth = parts.filter((o) => o.name.startsWith('Teeth'));
    assert.equal(teeth.length, 1);
    assert.equal(teeth[0].name, 'Teeth_boiler');
    assert.equal(parts.filter((o) => o.name.startsWith('Skin_')).length, 1);
    const iris = actor.model.getObjectByName('Eyes');
    const lash = actor.model.getObjectByName('Lid fringe');
    const face = actor.model.getObjectByName('Skin_boiler');
    assert.equal(lash.skeleton, face.skeleton);
    fringes.push(lash.geometry);
    sockets.push(iris.geometry);
    const jaw = teeth[0].skeleton.bones.find((b) => b.name === 'jaw');
    jawBones.add(jaw);
    const palate = actor.head.getObjectByName('Soft palate');
    // In head space the incisors must be ahead of the mouth backing,
    // even while the jaw is open.
    actor.express(lastMinute('opening', 8.75, false), 1, 0, 0);
    set.updateMatrixWorld(true);
    const inverse = actor.head.matrixWorld.clone().invert();
    const front = Math.max(...vertices(teeth[0]).map((v) => v.applyMatrix4(inverse).z));
    assert.ok(front - (palate.position.z + palate.scale.z) > 0.01);
  }
  assert.equal(jawBones.size, 4);
  assert.equal(new Set(fringes).size, 1);
  assert.equal(new Set(sockets).size, 1);
  assert.ok(neutral.getObjectByName('uniform_office'));
  assert.ok(neutral.getObjectByName('uniform_roof'));
});

test('both fringes stay threaded into the moving lids through a startled blink', async () => {
  const { attachLashes } = await import('../dist/3d/film-portrait.js');
  const fringe = attachLashes(skin, joints);
  const act = expression(joints, 0);
  const ray = new T.Ray(),
    hit = new T.Vector3();
  for (const time of [8.75, 8.875, 8.93, 9.013]) {
    act(lastMinute('opening', time, false), 1, 0, 0);
    worker.updateMatrixWorld(true);
    const faces = [];
    eachFace(skin, (face) => {
      if (face.a.z > 0.11 && Math.abs(face.a.y - 1.682) < 0.024) faces.push(face.clone());
    });
    const points = vertices(fringe);
    assert.equal(points.length, 980);
    for (let i = 0; i < points.length; i += 10) {
      const middle = (j) => points[j].clone().lerp(points[j + 1], 0.5);
      ray.origin.copy(middle(i));
      let touches = false;
      for (let j = i + 2; j < i + 10 && !touches; j += 2) {
        const end = middle(j);
        ray.direction.subVectors(end, ray.origin).normalize();
        const length = ray.origin.distanceToSquared(end);
        touches = faces.some(
          (face) =>
            ray.intersectTriangle(face.a, face.b, face.c, false, hit) &&
            hit.distanceToSquared(ray.origin) <= length
        );
        ray.origin.copy(end);
      }
      assert.ok(touches, 'floating eyelash at ' + time);
    }
  }
  fringe.removeFromParent();
});

test('the first glance leads the blink and the jaw relaxes after the alarm', () => {
  const tension = new T.Vector2();
  const act = expression(joints, 0, tension);
  const sample = (time) => {
    act(lastMinute('opening', time, false), 1, 0, 0);
    return [joints.get('eye.L').rotation.y, joints.get('jaw').rotation.x, tension.x];
  };
  const first = sample(8.52),
    turn = sample(8.75),
    settle = sample(10.57);
  assert.ok(first[0] - turn[0] > 0.21);
  assert.ok(turn[1] - settle[1] > 0.07);
  assert.ok(turn[2] > 0.99 && settle[2] === 0);
  assert.deepEqual(sample(8.75), turn);
});
