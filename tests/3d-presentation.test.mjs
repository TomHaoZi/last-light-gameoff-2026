import assert from 'node:assert/strict';
import test from 'node:test';
import { dressingBounds, dressingOccluded, InteriorBatches, opaqueWallSpans } from '../dist/3d/dressing-visibility.js';
import { ordinaryLifeShot, SHIFT_SHOTS, shiftShot } from '../dist/3d/shift-cinematics.js';

function mapOf(points) {
  const walls = points.map(([col,row]) => ({col,row,kind:'#'}));
  return {walls, get:(col,row) => walls.find(tile => tile.col === col && tile.row === row)};
}

test('an opaque wall can cull fully hidden props while doorways and shadow silhouettes stay', () => {
  const solid = opaqueWallSpans(mapOf([[2,0],[2,1],[2,2]]));
  const broken = opaqueWallSpans(mapOf([[2,0],[2,2]]));
  const point = {x:8, y:.1, z:3.5, yaw:Math.PI / 2};
  const bounds = dressingBounds([point], [4,1.23,.8]);
  const eye = {x:3, y:1.66, z:3.5};
  assert.equal(dressingOccluded(solid, bounds, eye, {...eye, z:3.75}), true);
  assert.equal(dressingOccluded(broken, bounds, eye, {...eye, z:3.75}), false);
  assert.equal(dressingOccluded(solid, bounds, eye, {...eye, x:7.5}), false);
  assert.equal(dressingOccluded(solid, bounds, {...eye,y:3.45}, eye), false);
  const crossing = dressingBounds([point, {...point, z:16}], [4,1.23,.8]);
  assert.equal(dressingOccluded(solid, crossing, eye, eye), false);
});

test('the collision tile behind either lift door never counts as an opaque wall', () => {
  const map = mapOf([[2, 0], [2, 1], [2, 2], [1, 1], [3, 1]]);
  const sides = [
    { tile: { col: 1, row: 1 }, face: [1, 0] },
    { tile: { col: 2, row: 2 }, face: [0, -1] }
  ];
  const hole = mapOf([[2, 0], [2, 2], [1, 1], [3, 1]]);
  for (const socket of sides) {
    assert.deepEqual(opaqueWallSpans(map, [socket]), opaqueWallSpans(hole));
  }
});

test('late fittings, shadows outside the cached square and views over the wall refresh visibility', () => {
  const map = mapOf([[2, 0], [2, 1], [2, 2]]);
  const room = new InteriorBatches(map, []);
  const eye = { x: 3, y: 1.64, z: 3.5 };
  const lamp = { ...eye, z: 3.72 };
  const prop = { visible: true };
  const bounds = dressingBounds([{ x: 8, y: .1, z: 3.5, yaw: 0 }], [.8, 1.2, .8]);
  room.track([prop], bounds);
  room.update(eye, lamp);
  assert.equal(prop.visible, false);
  const first = room.last;
  room.update({ ...eye, x: 3.12 }, lamp);
  assert.equal(first, room.last);
  const late = { visible: true };
  room.track([late], bounds);
  room.update(eye, lamp);
  assert.equal(late.visible, false);
  for (const light of [{ ...lamp, x: 7.6 }, { ...lamp, y: 3.32 }]) {
    room.update(eye, light);
    assert.ok(prop.visible && late.visible);
    room.update(eye, lamp);
    assert.ok(!prop.visible && !late.visible);
  }
  room.update({ ...eye, y: 3.4 }, lamp);
  assert.ok(prop.visible && late.visible);
});

test('an indoor static mesh behind a lift socket keeps its fitted parts', () => {
  const map = mapOf([[2, 0], [2, 1], [2, 2]]);
  const room = new InteriorBatches(map, [{ tile: { col: 1, row: 1 }, face: [1, 0] }]);
  const mesh = {
    visible: true,
    computeBoundingBox() {
      this.boundingBox = { min: { x: 8, y: 0, z: 3.1 }, max: { x: 9, y: 1.5, z: 3.8 } };
    }
  };
  const eye = { x: 3, y: 1.66, z: 3.5 };
  room.trackMesh(mesh);
  room.update(eye, eye);
  assert.equal(mesh.visible, true);
});

test('the opening and completion settle to legible and motion-free endpoints', () => {
  assert.ok(shiftShot('arrival', 0).black > .7);
  assert.ok(shiftShot('arrival', 1).wrist > .8);
  assert.equal(shiftShot('arrival', SHIFT_SHOTS.arrival).black, 0);
  assert.equal(shiftShot('arrival', SHIFT_SHOTS.arrival).wrist, 0);
  assert.equal(shiftShot('success', 0).caption, 0);
  assert.equal(shiftShot('success', SHIFT_SHOTS.success).caption, 1);
  assert.equal(shiftShot('arrival', 1, true).wrist, 0);
  assert.equal(shiftShot('success', 1, true).forward, 0);
});

test('falls and catches black out before the checkpoint reappears', () => {
  for (const cause of ['fall', 'ghost', 'machinery']) {
    assert.equal(ordinaryLifeShot('dying',cause,1.11).black, 1);
    assert.equal(ordinaryLifeShot('respawning',cause,0).black, 1);
    assert.equal(ordinaryLifeShot('respawning',cause,.67).black, 0);
    assert.equal(ordinaryLifeShot('respawning',cause,.67).descent, 0);
    assert.equal(ordinaryLifeShot('dying',cause,.8,true).roll, 0);
  }
});
