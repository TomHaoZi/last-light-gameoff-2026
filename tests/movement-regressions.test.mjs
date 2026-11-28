import assert from 'node:assert/strict';
import test from 'node:test';
import { Simulation3D, STEP } from '../dist/3d/simulation.js';
import { createGhost, updateGhost } from '../dist/enemies.js';
import { createPlayer } from '../dist/core.js';
import { createDoor, updateDoor, useDoor } from '../dist/doors.js';

function corridor() {
  const row = '#S' + '.'.repeat(70) + 'E#';
  const sim = new Simulation3D({ levels: [{ id: 'movement', rows: ['#'.repeat(row.length), row, '#'.repeat(row.length)] }] });
  sim.reset();
  sim.drain();
  return sim;
}

test('held sprint recovers after exhaustion without alternating speed every tick', () => {
  const sim = corridor();
  sim.stamina = .091;
  sim.yaw = Math.PI / 2;
  let changes = 0, previous = false, recovering = false, resumed = false;
  for (let i = 0; i < 240; i++) {
    const stamina = sim.stamina;
    sim.step({ forward: 1, sprint: true });
    if (sim.sprint !== previous) changes++;
    if (!sim.sprint && i > 1) recovering = true;
    if (recovering && sim.sprint && !previous) {
      assert.ok(stamina >= .30, 'sprint resumes after a useful recovery interval');
      resumed = true;
    }
    previous = sim.sprint;
  }
  assert.ok(resumed);
  assert.ok(changes <= 5, `rapid sprint changes: ${changes}`);
  sim.startDeath('fall');
  for (let i = 0; i < 240; i++) sim.step();
  assert.equal(sim.sprintExhausted, false);
});

test('pushing against a solid wall stops footsteps, bob input and stamina drain', () => {
  const sim = corridor();
  sim.yaw = 0;
  for (let i = 0; i < 120; i++) sim.step({ forward: 1, sprint: true });
  sim.drain();
  const position = { x: sim.x, z: sim.z };
  const stamina = sim.stamina;
  for (let i = 0; i < 120; i++) sim.step({ forward: 1, sprint: true });
  assert.deepEqual({ x: sim.x, z: sim.z }, position);
  assert.equal(sim.moving, false);
  assert.equal(sim.sprint, false);
  assert.ok(sim.stamina >= stamina);
  assert.ok(sim.drain().every(event => event.name !== 'step'));
});

test('a narrow boiler wall corner blocks sight between two valid actor positions', () => {
  const sim = new Simulation3D();
  const player = { x: 20.255837937444447, z: 15.326763780601324 };
  const ghost = { x: 22.644196162787964, z: 17.811585412819884 };
  assert.equal(sim.blocks(player.x, player.z), false);
  assert.equal(sim.blocks(ghost.x, ghost.z, .24), false);
  assert.equal(sim.canSee(player, ghost), false);
  assert.equal(sim.canSee(ghost, player), false);
});

test('classic closed doors block ghost sight and patrol until the leaf opens', () => {
  const player = createPlayer(190);
  player.y = player.prevY = 181;
  const door = createDoor({ x: 140, y: 150, w: 16, h: 80 });
  const world = { player, doors: [door], walls: [], checkpoints: [], events: [], night: false };
  const watcher = createGhost({ x: 100, y: 195, kind: 'watcher', spawnCondition: 'always', patrolPath: [{ x: 220, y: 195 }] });
  watcher.facing = 1;
  for (let i = 0; i < 240; i++) {
    assert.equal(updateGhost(watcher, world, STEP), false);
    assert.equal(watcher.state, 'patrol');
    assert.ok(watcher.xNow + 8 <= door.x);
  }
  assert.ok(useDoor(door));
  for (let i = 0; i < 60; i++) updateDoor(door, player, STEP);
  updateGhost(watcher, world, STEP);
  assert.equal(watcher.state, 'alert');
  for (let i = 0; i < 240; i++) updateGhost(watcher, world, STEP);
  assert.ok(watcher.xNow > door.x + door.w, 'the open passage admits the pursuing ghost');
});
