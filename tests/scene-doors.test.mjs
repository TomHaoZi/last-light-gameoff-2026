import assert from 'node:assert/strict';
import test from 'node:test';
import { Simulation3D, STEP } from '../dist/3d/simulation.js';
import { TILE } from '../dist/3d/levels.js';
import { advanceSceneDoors, sceneGateBlocks, sceneGateOccludes } from '../dist/3d/scene-doors.js';

function office() {
  const sim = new Simulation3D({ progress: { schema: 1, chapter: 1, work: {} } });
  sim.mode = 'playing';
  sim.drain();
  return sim;
}

test('scene doors toggle, block movement and sight, and reopen without crushing the player', () => {
  const sim = office();
  const door = sim.sceneDoors.find((d) => d.id === 'oral-wing');
  assert.ok(door);
  assert.equal(door.progress, 0);
  sim.x = door.x;
  sim.z = door.z - 0.35;
  assert.ok(sceneGateBlocks(sim.sceneDoors, sim.x, sim.z, 0.28));
  assert.equal(sim.getInteraction()?.type, 'scene-door');
  sim.step({ interact: true });
  assert.equal(door.open, true);
  for (let i = 0; i < 100; i++) sim.step();
  assert.ok(door.progress >= 0.86);
  assert.ok(!sceneGateBlocks(sim.sceneDoors, sim.x, sim.z, 0.28));
  const story = sim.drain().find((e) => e.type === 'story' && e.door === 'oral-wing');
  assert.ok(story?.pair?.[0]?.includes('oral-history'));
  sim.step({ forward: 1 });
  for (let i = 0; i < 110; i++) sim.step({ forward: 1 });
  assert.ok(sim.z < door.z);
});

test('closed scene doors participate in mourning sight checks', () => {
  const sim = office();
  const door = sim.sceneDoors.find((d) => d.id === 'oral-wing');
  for (const other of sim.sceneDoors) other.progress = other === door ? 0 : 1;
  door.open = false;
  door.progress = 0;
  const player = { x: door.x, y: 0, z: door.z - 2.2 };
  const ghost = { x: door.x, y: 0, z: door.z + 2.3 };
  assert.equal(sceneGateOccludes(sim.sceneDoors, player, ghost), true);
  door.progress = 1;
  assert.equal(sceneGateOccludes(sim.sceneDoors, player, ghost), false);
});

test('every office wall door can open, and the passage doors stay on the route', () => {
  const sim = office();
  const walls = sim.sceneDoors.filter((door) => door.id.startsWith('wall-'));
  assert.ok(walls.length >= 8, `expected the wall doors, saw ${walls.length}`);
  assert.ok(walls.every((door) => door.open === false));
  walls[0].open = false;
  walls[0].progress = 0;
  const door = walls[0];
  sim.x = door.x;
  sim.z = door.z;
  sim.yaw = 0;
  assert.equal(sim.getInteraction()?.type, 'scene-door');
  sim.step({ interact: true });
  assert.equal(door.open, true);
  for (let i = 0; i < 120; i++) sim.step();
  assert.ok(door.progress > 0.9, door.progress);
});

test('main route doors start open and annex service doors start closed', () => {
  const boiler = new Simulation3D({ progress: { schema: 1, chapter: 0, work: {} } });
  boiler.mode = 'playing';
  const annex = boiler.sceneDoors.find((d) => d.id === 'duty-annex');
  assert.equal(annex.open, false);
  const roof = new Simulation3D({ progress: { schema: 1, chapter: 2, work: {} } });
  assert.equal(roof.sceneDoors.length, 0);
  const officeSim = office();
  assert.ok(officeSim.sceneDoors.find((d) => d.id === 'file-crossing').progress >= 0.99);
  assert.equal(officeSim.sceneDoors.find((d) => d.id === 'oral-wing').open, false);
});

test('closing a fully open leaf never enables collision around an occupant', () => {
  for (const axis of ['ns', 'ew']) for (const occupant of ['player', 'ghost']) {
    const door = {x: 5, z: 8, axis, progress: 1, open: false, swing: 0};
    const actor = {x: 5, z: 8, active: true};
    const player = occupant === 'player' ? actor : {x: 20, z: 20};
    const ghosts = occupant === 'ghost' ? [actor] : [];
    for (let i=0;i<240;i++) advanceSceneDoors([door],player,ghosts,STEP);
    assert.equal(door.progress,1,`${axis} door paused for ${occupant}`);
    assert.equal(sceneGateBlocks([door],5,8,.28),false);
    actor.x=20; actor.z=20;
    for (let i=0;i<240;i++) advanceSceneDoors([door],player,ghosts,STEP);
    assert.equal(door.progress,0);
    assert.equal(sceneGateBlocks([door],5,8,.28),true);
  }
});

test('the wide boiler annex shutter occupies both real entrance lanes and can be reached from either', () => {
  for (const col of [16,17]) {
    const sim=new Simulation3D(); sim.mode='playing';
    const door=sim.sceneDoors.find(d=>d.id==='duty-annex');
    const x=(col+.5)*TILE;
    assert.equal(sim.map.at(x,door.z-.2).kind,'.');
    assert.equal(sim.map.at(x,door.z+.2).kind,'.');
    assert.equal(sceneGateBlocks([door],x,door.z,.28),true);
    sim.x=x;sim.z=door.z-1.5;
    assert.equal(sim.getInteraction()?.id,'duty-annex');
    sim.step({interact:true});
    for(let i=0;i<180;i++)sim.step();
    assert.equal(door.progress,1);
    assert.equal(sceneGateBlocks([door],x,door.z,.28),false);
    sim.yaw=Math.PI;
    for(let i=0;i<80;i++)sim.step({forward:1});
    assert.ok(sim.z>door.z+.5,`lane ${col} can enter the annex`);
    assert.equal(sim.life,'alive');
  }
});

test('a closed passage leaf prevents an actual body-directed mourning charge', () => {
  const rows=['###########','#S.....G.E#','###########'];
  const sim=new Simulation3D({levels:[{id:'gate-gaze',rows,mourning:true}]});
  sim.mode='playing';sim.x=3.5*TILE;sim.yaw=Math.PI/2;
  const ghost=sim.ghosts[0],homeX=ghost.x;
  const leaf={x:5*TILE,z:1.5*TILE,axis:'ew',open:false,progress:0,swing:0};
  sim.sceneDoors=[leaf];
  for(let i=0;i<120;i++)sim.step();
  assert.equal(ghost.watching,false);
  assert.equal(ghost.x,homeX);
  leaf.open=true;
  for(let i=0;i<150;i++)sim.step();
  assert.equal(ghost.watching,true);
  assert.ok(ghost.x<homeX,'the same view triggers a charge after the leaf opens');
  assert.equal(sim.life,'alive');
});
