import assert from 'node:assert/strict';
import test from 'node:test';
import { cameraSnapshot, cameraPosition, mouseLookDelta } from '../dist/3d/camera-motion.js';

import { STEP } from '../dist/3d/simulation.js';
function state() {
  return { level: {}, life: 'alive', x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
}

test('walking camera advances evenly across 60, 90, 120, 144 and 240 Hz render rates', () => {
  for (const rate of [60, 90, 120, 144, 240]) {
    const player = state();
    let accumulator = 0, previous = null, last = null;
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
    assert.ok(displacements.every(distance => Math.abs(distance - expected) < 1e-10), `${rate} Hz movement must be uniform`);
  }
});

test('camera interpolation cannot change gameplay position or delay live aim', () => {
  const player = state();
  const previous = cameraSnapshot(player);
  Object.assign(player, { x: .1, y: .14, z: -.1, yaw: 2.2 });
  assert.deepEqual(cameraPosition(player, previous, .25), { x: .025, y: .035, z: -.025 });
  assert.equal(player.x, .1);
  assert.equal(player.yaw, 2.2);
});

test('respawn, chapter changes and teleport jumps snap to the correct location', () => {
  for (const update of [{ life: 'respawning' }, { level: {} }, { x: 12 }]) {
    const player = state();
    const previous = cameraSnapshot(player);
    Object.assign(player, { x: .3, ...update });
    assert.equal(cameraPosition(player, previous, .1).x, player.x);
  }
  const player = state();
  const previous = cameraSnapshot(player);
  const replacement = { ...player, x: .4 };
  assert.equal(cameraPosition(replacement, previous, .1).x, .4);
});

test('mouse input preserves sensitivity and rejects nonfinite movement', () => {
  assert.deepEqual(mouseLookDelta(10, -10, 1), { yaw: .023, pitch: .023 });
  assert.equal(mouseLookDelta(10, 0, 2).yaw, .046);
  for (const value of [NaN, Infinity, -Infinity]) {
    assert.equal(mouseLookDelta(value, 0, 1), null);
    assert.equal(mouseLookDelta(0, value, 1), null);
  }
});
