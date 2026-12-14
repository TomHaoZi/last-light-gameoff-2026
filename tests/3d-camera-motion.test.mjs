import assert from 'node:assert/strict';
import test from 'node:test';
import { cameraSnapshot, cameraPosition, contactYaw, mouseLookDelta, recoilView, sampleGhost } from '../dist/3d/camera-motion.js';
import { clerkCaptureFrame } from '../dist/3d/mourning-capture.js';
import { ordinaryLifeShot } from '../dist/3d/shift-cinematics.js';

import { STEP } from '../dist/3d/simulation.js';
function state() {
  return { level: {}, life: 'alive', x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
}

test('a charging actor and a running camera share one interpolated clock', () => {
  for (const rate of [30, 60, 90, 120, 144, 240]) {
    const ghost = { x: 0, y: 0, z: 0, active: true };
    const player = { ...state(), time: 0, ghosts: [ghost] };
    const trail = [],
      sample = {};
    let accumulator = 0,
      previous = null,
      lastTime = 0;
    for (let frame = 0; frame < rate; frame++) {
      accumulator += 1 / rate;
      while (accumulator >= STEP) {
        if (accumulator < 2 * STEP) previous = cameraSnapshot(player, trail);
        player.time += STEP;
        player.x += 3.55 * STEP;
        ghost.z += 9.6 * STEP;
        accumulator -= STEP;
      }
      const view = cameraPosition(player, previous, accumulator / STEP);
      sampleGhost(sample, view, 0, ghost, player.time);
      assert.ok(Math.abs(sample.z / 9.6 - view.x / 3.55) < 1e-10);
      if (frame > 3) assert.ok(Math.abs(sample.time - lastTime - 1 / rate) < 1e-10);
      lastTime = sample.time;
    }
  }
});

test('new actors, phase returns, warps and lethal contacts do not streak from the previous tick', () => {
  const ghost = { x: 0, y: 0, z: 0, active: false };
  const player = { ...state(), time: 0, ghosts: [ghost] };
  const from = cameraSnapshot(player, []);
  player.time = STEP;
  const view = cameraPosition(player, from, 0.25);
  const now = (actor = ghost, frame = view) => sampleGhost({}, frame, 0, actor, player.time);
  ghost.z = 0.08;
  assert.equal(now({ ...ghost }).z, 0.08);
  ghost.active = true;
  assert.equal(now().z, 0.08);
  ghost.active = false;
  ghost.z = 4;
  assert.equal(now().z, 4);
  ghost.z = 0.06;
  player.life = 'dying';
  assert.equal(now(ghost, cameraPosition(player, from, 0.25)).z, 0.06);
});

test('the face, hands and veil share a continuous performance clock after contact', () => {
  for (const life of ['dying', 'respawning']) for (const hz of [30, 60, 90, 120, 144, 240, 360]) {
    const ghost = { x: 0, y: 1, z: 0, active: true };
    const player = { ...state(), time: 12, life, lifeTimer: 0, ghosts: [ghost], mourningCapture: { side: 1 } };
    let accumulator = 0, previous, elapsed = 0;
    for (let i = 0; i < hz * .64; i++) {
      const dt = 1 / hz + (i % 2 ? .00008 : -.00008);
      elapsed += dt;
      accumulator += dt;
      while (accumulator >= STEP) {
        previous = cameraSnapshot(player, []);
        player.time += STEP;
        player.lifeTimer += STEP;
        ghost.y -= .001;
        player.z += .001;
        accumulator -= STEP;
      }
      const view = cameraPosition(player, previous, accumulator / STEP);
      const face = sampleGhost({}, view, 0, ghost, player.time);
      const frame = clerkCaptureFrame(player, false, view.lifeTimer);
      const hands = ordinaryLifeShot(life, 'fall', view.lifeTimer ?? player.lifeTimer);
      assert.equal(view.z, player.z);
      assert.equal(face.y, ghost.y);
      assert.equal(hands.time, frame.time);
      assert.ok(Math.abs(frame.time - Math.max(0, elapsed - STEP)) < 1e-10);
      assert.ok(Math.abs(face.time - 12 - frame.time) < 1e-10);
    }
  }
});

test('no attack clock leaks through a reset, a warp or a new life phase', () => {
  const player = { ...state(), time: 11, life: 'dying', lifeTimer: .65 };
  const previous = cameraSnapshot(player);
  for (const change of [{ life: 'respawning' }, { x: 8 }, { lifeTimer: 0 }, { time: 0 }]) {
    const view = cameraPosition(Object.assign(player, { x: 0, time: 12, lifeTimer: .69, life: 'dying' }, change), previous, .3);
    assert.deepEqual(view, { x: player.x, y: 0, z: 0 });
  }
});

test('walking camera advances evenly across 60, 90, 120, 144 and 240 Hz render rates', () => {
  for (const rate of [60, 90, 120, 144, 240]) {
    const player = state();
    let accumulator = 0,
      previous = null,
      last = null;
    const displacements = [];
    for (let frame = 0; frame < rate * 2; frame++) {
      accumulator += 1 / rate;
      while (accumulator + 1e-12 >= STEP) {
        previous = cameraSnapshot(player);
        player.x += 3.55 * STEP;
        accumulator -= STEP;
      }
      const view = cameraPosition(player, previous, accumulator / STEP);
      if (frame > 4) displacements.push(view.x - last.x);
      last = view;
    }
    const expected = 3.55 / rate;
    assert.ok(
      displacements.every((distance) => Math.abs(distance - expected) < 1e-10),
      `${rate} Hz movement must be uniform`
    );
  }
});

test('camera interpolation cannot change gameplay position or delay live aim', () => {
  const player = state();
  const previous = cameraSnapshot(player);
  Object.assign(player, { x: 0.1, y: 0.14, z: -0.1, yaw: 2.2 });
  assert.deepEqual(cameraPosition(player, previous, 0.25), { x: 0.025, y: 0.035, z: -0.025 });
  assert.equal(player.x, 0.1);
  assert.equal(player.yaw, 2.2);
});

test('respawn, chapter changes and teleport jumps snap to the correct location', () => {
  for (const update of [{ life: 'respawning' }, { level: {} }, { x: 12 }]) {
    const player = state();
    const previous = cameraSnapshot(player);
    Object.assign(player, { x: 0.3, ...update });
    assert.equal(cameraPosition(player, previous, 0.1).x, player.x);
  }
  const player = state();
  const previous = cameraSnapshot(player);
  const replacement = { ...player, x: 0.4 };
  assert.equal(cameraPosition(replacement, previous, 0.1).x, 0.4);
});

test('mouse input preserves sensitivity and rejects nonfinite movement', () => {
  assert.deepEqual(mouseLookDelta(10, -10, 1), { yaw: 0.023, pitch: 0.023 });
  assert.equal(mouseLookDelta(10, 0, 2).yaw, 0.046);
  for (const value of [NaN, Infinity, -Infinity]) {
    assert.equal(mouseLookDelta(value, 0, 1), null);
    assert.equal(mouseLookDelta(0, value, 1), null);
  }
});

test('the drop angle, age and pelvis share the camera clock, even when the climb record is reused', () => {
  const climb = { surface: 'drop', mode: 'drop', angle: 2, age: .16, normal: [1, 0] };
  const ghost = { x: .2, y: 2, z: 4, facing: .2, active: true, climb };
  const player = { ...state(), time: 14, ghosts: [ghost] };
  const previous = cameraSnapshot(player, []);
  ghost.y = 1.84;
  climb.angle = 1.6;
  climb.age += STEP;
  player.time += STEP;
  const sample = {};
  const view = cameraPosition(player, previous, .25);
  sampleGhost(sample, view, 0, ghost, player.time);
  assert.notEqual(sample.climb, climb);
  assert.equal(sample.y, 1.96);
  assert.equal(sample.climb.angle, 1.9);
  assert.equal(sample.climb.age, .16 + STEP / 4);
  climb.mode = 'overhead';
  climb.surface = 'ceiling';
  climb.age = 0;
  sampleGhost(sample, view, 0, ghost, player.time);
  assert.equal(sample.climb.age, 0, 'a new phase starts on its own clock');
  ghost.climb = null;
  sampleGhost(sample, view, 0, ghost, player.time);
  assert.equal(sample.climb, null);
});

test('a moving face crossing the rear of the camera never reverses a half-finished turn', () => {
  for (const sign of [1, -1]) for (const revolutions of [0, 4, -5]) {
    const yaw = revolutions * 2 * Math.PI;
    const bearing = sign * (Math.PI - .004);
    let last = yaw;
    for (let i = 0; i < 70; i++) {
      const time = i / 60;
      const frame = clerkCaptureFrame({ life: 'dying', lifeTimer: time, mourningCapture: { side: sign } });
      const head = bearing + .025 * Math.cos(time * 17);
      const focus = Math.atan2(Math.sin(head), Math.cos(head));
      const next = contactYaw(yaw, bearing, focus, frame.aim);
      const delta = Math.abs(next - last);
      assert.ok(delta < (time < .35 ? .26 : .062), 'rear turn or recovery reversed');
      if (time > .3 && time < .6) assert.ok(Math.cos(next - focus) > .99999);
      last = next;
    }
  }
});

test('recoil stops at the first obstacle, including a thin partition with clear space behind it', () => {
  for (const sign of [1, -1]) {
    const eye = {x: 4, y: 1.68, z: 2};
    const world = { ...eye, blocks(x, z, radius) {
      assert.equal(radius, .12);
      const d = Math.hypot(x - this.x, z - this.z);
      return d >= .137 && d < .26;
    } };
    recoilView(eye, world, sign * .45, -.3);
    const moved = Math.hypot(eye.x - world.x, eye.z - world.z);
    assert.ok(moved >= .136 && moved < .137);
    assert.equal(eye.y, 1.68);
    assert.ok(Math.abs((eye.x - 4) / (eye.z - 2) + sign * 1.5) < 1e-12);
    world.blocks = () => false;
    recoilView(eye, world, sign * .45, -.3);
    assert.deepEqual(eye, { x: 4 + sign * .45, y: 1.68, z: 1.7 });
  }
});
