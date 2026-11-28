import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceSecondarySpring } from '../dist/3d/secondary-motion.js';

function simulate(hz, seconds, target = .22) {
  let position = 0, velocity = 0;
  for (let index = 0; index < hz * seconds; index++) {
    [position, velocity] = advanceSecondarySpring(position, velocity, target, 1 / hz);
  }
  return [position, velocity];
}

test('cloth springs produce the same response at 30, 60 and 144 Hz', () => {
  const reference = simulate(60, 2);
  for (const hz of [30, 144]) {
    const result = simulate(hz, 2);
    assert.ok(Math.abs(result[0] - reference[0]) < 1e-10);
    assert.ok(Math.abs(result[1] - reference[1]) < 1e-10);
  }
  assert.ok(Math.abs(reference[0] - .22) < 1e-6);
});

test('cloth preserves follow-through on a reversal and settles without runaway', () => {
  const original = simulate(60, .5);
  const turned = advanceSecondarySpring(...original, -.22, 1 / 60);
  assert.ok(turned[0] > 0, 'a direction change must not teleport the hem');
  let [position, velocity] = turned;
  for (let index = 0; index < 600; index++) {
    [position, velocity] = advanceSecondarySpring(position, velocity, -.22, [1 / 30, 1 / 144, .08][index % 3]);
    assert.ok(Number.isFinite(position) && Number.isFinite(velocity));
    assert.ok(Math.abs(position) < .4);
  }
  assert.ok(Math.abs(position + .22) < 1e-6);
  assert.ok(Math.abs(velocity) < 1e-6);
});

test('paused frames preserve cloth state and long frame gaps remain bounded', () => {
  for (const dt of [0, -1, NaN]) {
    const result = advanceSecondarySpring(.14, .2, -.1, dt);
    assert.ok(Math.abs(result[0] - .14) < 1e-12);
    assert.ok(Math.abs(result[1] - .2) < 1e-12);
  }
  assert.deepEqual(advanceSecondarySpring(.14, .2, -.1, 30), advanceSecondarySpring(.14, .2, -.1, .1));
});
