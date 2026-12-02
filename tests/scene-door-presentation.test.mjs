import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, decodeLevel } from '../dist/3d/levels.js';
import { createSceneDoors, sceneGateBlocks } from '../dist/3d/scene-doors.js';
import { sceneDoorFrame } from '../dist/3d/scene-door-presentation.js';

test('every rendered door uses the collision plane and fitted span, including offset wall leaves', () => {
  let wallDoors = 0;
  for (const level of LEVELS) {
    const doors = createSceneDoors(level, decodeLevel(level));
    for (const door of doors) {
      const frame = sceneDoorFrame(door);
      assert.deepEqual([frame.x, frame.z], [door.x, door.z], door.id);
      assert.equal(frame.width, (door.span ?? 1.2) * 2 * .94);
      if (door.id.startsWith('wall-')) {
        wallDoors++;
        assert.ok(frame.width < 1, 'a narrow wall leaf must not become a corridor-wide door');
      }
      const closed = { ...door, open: false, progress: 0 };
      assert.equal(sceneGateBlocks([closed], frame.x, frame.z, .1), true);
      assert.equal(sceneGateBlocks([closed], frame.x + frame.tangentX * (frame.halfSpan + .2),
        frame.z + frame.tangentZ * (frame.halfSpan + .2), .1), false);
    }
  }
  assert.ok(wallDoors > 8, 'actual Office wall-door plans are exercised');
});

test('north-south and east-west jambs share one rotation convention', () => {
  for (const axis of ['ew', 'ns']) {
    const frame = sceneDoorFrame({ axis, col: 4, row: 5 });
    assert.ok(Math.abs(Math.cos(frame.yaw) - frame.tangentX) < 1e-9);
    assert.ok(Math.abs(-Math.sin(frame.yaw) - frame.tangentZ) < 1e-9);
    assert.equal(frame.width, 2.4 * .94);
  }
});
