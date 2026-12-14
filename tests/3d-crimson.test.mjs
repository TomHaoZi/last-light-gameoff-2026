import test from 'node:test';
import assert from 'node:assert/strict';
import { practiceRun } from '../dist/3d/chapter-practice.js';
import { crimsonOnScreen } from '../dist/3d/crimson-gaze.js';
import { Simulation3D, STEP } from '../dist/3d/simulation.js';
import { TILE } from '../dist/3d/levels.js';

const entry = () => {
  const sim = practiceRun('crimson', new Simulation3D());
  sim.mode = 'playing';
  Object.assign(sim, {z: 8.5 * TILE, viewAspect: 16 / 9});
  return sim;
};
const step = (sim, seconds) => { for(let i=0;i<Math.ceil(seconds/STEP);i++)sim.step(); };

test('the stop cone uses the screen rectangle, including peripheral sight, pitch and aspect ratio', () => {
  const sim = entry(), ghost = sim.ghosts[0];
  assert.ok(crimsonOnScreen(sim.map, sim, ghost, TILE));
  sim.yaw = .60;
  assert.ok(crimsonOnScreen(sim.map, sim, ghost, TILE));
  sim.viewAspect = 390 / 844;
  assert.ok(!crimsonOnScreen(sim.map, sim, ghost, TILE));
  sim.yaw = 0;
  sim.pitch = -1;
  assert.ok(!crimsonOnScreen(sim.map, sim, ghost, TILE));
  const wall = {get:(_,row)=>row===5 ? {kind:'#'} : null};
  sim.pitch = 0;
  assert.ok(!crimsonOnScreen(wall,sim,ghost,TILE));
});

test('the Red Clerk rapidly closes only after losing sight; reacquisition stops her in place', () => {
  const sim = entry(), ghost = sim.ghosts[0];
  const initial = ghost.z;
  step(sim,.6);
  assert.equal(ghost.z,initial);
  sim.yaw = Math.PI;
  step(sim,.40);
  assert.ok(ghost.z-initial>2.8 && ghost.charging);
  sim.yaw = 0;
  const closer = ghost.z;
  step(sim,.5);
  assert.equal(ghost.z,closer);
  assert.ok(ghost.watching && !ghost.charging);
  sim.yaw = Math.PI;
  for(let i=0;i<600 && sim.life==='alive';i++)sim.step();
  assert.equal(sim.life,'dying');
  assert.equal(sim.deathCause,'ghost');
  step(sim,4);
  assert.equal(sim.life,'alive');
  assert.equal(sim.night,true,'the stopped clock persists after revival');
});

test('a prone clerk occupies the ceiling, then releases sight when the corridor is empty during the dive', () => {
  const sim = entry();
  const ghost = sim.ghosts[0];
  Object.assign(sim, { x: 10.8, z: 20.294, yaw: 0, pitch: -.42 });
  Object.assign(ghost, { x: 10.709, z: 18.675, y: 3.13, facing: .0563,
    climb: { surface: 'ceiling', mode: 'overhead', normal: [1, 0], angle: Math.PI } });
  assert.equal(crimsonOnScreen(sim.map, sim, ghost, TILE), false);
  sim.pitch = .58;
  assert.ok(crimsonOnScreen(sim.map, sim, ghost, TILE));

  const t = 26 / 120 / .43;
  Object.assign(ghost.climb, { surface: 'drop', mode: 'drop', age: t * .43,
    angle: Math.PI * (1 - t * t * (3 - 2 * t)) });
  ghost.y = 3.13 * (1 - t * t);
  sim.pitch = .41;
  assert.ok(crimsonOnScreen(sim.map, sim, ghost, TILE));
  sim.yaw = 1.76;
  assert.equal(crimsonOnScreen(sim.map, sim, ghost, TILE), false);
});

test('Red Archive persists separate latches and never changes the six-record ending requirement', () => {
  const sim = entry();
  sim.z = 6.5*TILE;
  sim.step({interact:true,shift:true});
  assert.equal(sim.night,true);
  const restored = new Simulation3D({progress:sim.saveData()});
  assert.equal(restored.level.id,'crimson-archive');
  assert.deepEqual([...restored.completed],['A']);
  assert.deepEqual([...restored.progress.work[1]].sort(),['A','B','C']);
  assert.equal(restored.totalClues,6);
  assert.equal(new Simulation3D({progress:{...sim.saveData(),crimson:false,backrooms:true}}).level.id,'backrooms');
  assert.equal(new Simulation3D({progress:{...sim.saveData(),chapter:2}}).level.id,'roof');
});
