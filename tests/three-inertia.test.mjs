import assert from 'node:assert/strict';
import test from 'node:test';
import {Simulation3D,STEP} from '../dist/3d/simulation.js';
import {steerPlanar} from '../dist/3d/inertia.js';

const start=()=>{const s=new Simulation3D();s.mode='playing';return s;};

test('standing jumps accept gradual directional correction after leaving the floor',()=>{
  const s=start(),x=s.x;
  s.step({jump:true});
  assert.equal(s.grounded,false);
  for(let i=0;i<15;i++)s.step({side:1});
  assert.ok(s.x>x+.05,'air input moves a standing jump');
  assert.ok(s.vx>0&&s.vx<3.55,'air correction does not snap to full speed');
  assert.equal(s.life,'alive');
});

test('airborne turns preserve takeoff momentum while accepting limited correction; release retains inertia',()=>{
  const s=start();
  for(let i=0;i<18;i++)s.step({forward:1});
  s.step({forward:1,jump:true});
  const vz=s.vz;
  s.yaw=Math.PI/2;
  s.step({forward:1});
  assert.ok(s.vx>0&&s.vx<.2);
  assert.ok(s.vz<0&&s.vz>vz);
  const before={vx:s.vx,vz:s.vz,x:s.x,z:s.z};
  for(let i=0;i<12;i++)s.step();
  assert.equal(s.vx,before.vx);assert.equal(s.vz,before.vz);
  assert.ok(s.x>before.x&&s.z<before.z);
  assert.equal(s.life,'alive');
});

test('velocity response stays consistent across frame subdivisions',()=>{
  for(const airborne of [true,false]) {
    const a={vx:1,vz:-2},b={...a};
    for(let i=0;i<30;i++)steerPlanar(a,3,1,1/60,airborne);
    for(let i=0;i<60;i++)steerPlanar(b,3,1,STEP,airborne);
    assert.ok(Math.abs(a.vx-b.vx)<1e-12&&Math.abs(a.vz-b.vz)<1e-12);
  }
});

test('mid-air gait changes never parachute the momentum already held',()=>{
  // A sprint jump keeps its speed when Sprint is released or Walk is held
  // while still steering forward in the air.
  for (const wish of [0, 3.55, 1.75]) {
    const body = {vx:0, vz:-6.1};
    for (let i = 0; i < 60; i++) steerPlanar(body, 0, -wish, STEP, true);
    assert.ok(Math.abs(body.vz + 6.1) < 1e-12, 'forward air speed changed for wish '+wish);
    assert.equal(body.vx, 0);
  }
  // Reversing does not act as a velocity teleport; it spends the same bounded
  // air acceleration while shedding the old direction first.
  const body = {vx:0, vz:-6.1};
  for (let i = 0; i < 30; i++) steerPlanar(body, 0, 3.55, STEP, true);
  assert.ok(Math.abs(body.vz - (-6.1 + 8 * .25)) < 1e-9, 'opposing air input should brake at the air acceleration limit');
  assert.ok(body.vz < 0, 'momentum is not reversed within a quarter second');
});

test('air acceleration is bounded and its travel is independent of frame subdivision',()=>{
  const body = {vx:0, vz:0};
  const first = steerPlanar(body, 3.55, 0, STEP, true);
  assert.ok(Math.abs(body.vx - 8 * STEP) < 1e-12 && body.vz === 0);
  assert.ok(Math.abs(first.x - 4 * STEP * STEP) < 1e-12);
  for (const wish of [[3.55, 0], [-3.55, 0], [3, 1]]) {
    for (const velocity of [{vx:0, vz:0}, {vx:1, vz:-2}, {vx:0, vz:-6.1}]) {
      const coarse = {...velocity}, fine = {...velocity};
      let ax = 0, az = 0, bx = 0, bz = 0;
      for (let i = 0; i < 30; i++) { const s = steerPlanar(coarse, wish[0], wish[1], 1/60, true); ax += s.x; az += s.z; }
      for (let i = 0; i < 60; i++) { const s = steerPlanar(fine, wish[0], wish[1], STEP, true); bx += s.x; bz += s.z; }
      assert.ok(Math.abs(coarse.vx - fine.vx) < 1e-12 && Math.abs(coarse.vz - fine.vz) < 1e-12);
      assert.ok(Math.hypot(ax - bx, az - bz) < 1e-12, 'air travel drifted with subdivision');
    }
  }
});

test('a sprint jump keeps its takeoff speed when only walking input is held in flight',()=>{
  const row='#'+ 'S'+'.'.repeat(36)+'E#';
  const sim=new Simulation3D({levels:[{id:'inertia',rows:['#'.repeat(row.length),row,'#'.repeat(row.length)]}]});
  sim.reset();sim.drain();sim.yaw=Math.PI/2;
  for(let i=0;i<80;i++)sim.step({forward:1,sprint:true});
  assert.ok(Math.hypot(sim.vx,sim.vz)>6);
  sim.step({forward:1,sprint:true,jump:true});
  const launch=Math.hypot(sim.vx,sim.vz);
  assert.equal(sim.grounded,false);
  for(let i=0;i<20;i++)sim.step({forward:1});
  assert.equal(sim.grounded,false);
  assert.ok(Math.abs(Math.hypot(sim.vx,sim.vz)-launch)<1e-9,'flight lost momentum after Sprint release');
  const before={x:sim.x,z:sim.z};
  sim.step({side:1});
  assert.ok(sim.grounded===false);
  assert.ok(sim.life==='alive');
  assert.ok(sim.x>before.x&&sim.z>before.z,'side input steers without reversing forward momentum');
});

test('checkpoint respawn clears momentum without changing the saved progression format',()=>{
  const s=start();
  for(let i=0;i<18;i++)s.step({forward:1});
  assert.ok(s.vz<0);
  s.spawnPlayer();
  assert.deepEqual([s.vx,s.vz,s.x,s.z],[0,0,s.checkpoint.x,s.checkpoint.z]);
  assert.equal(s.progress.chapter,0);
});

test('ghost routing rejects missing neighbours before reading their positions',()=>{
  const s=start();
  const left={kind:'.',col:0,row:0,x:0,z:0};
  const right={kind:'.',col:1,row:0,x:2.4,z:0};
  s.map={get:(col,row)=>row===0?(col===0?left:col===1?right:null):null};
  assert.equal(s.ghostRoute(right,left),left);
  assert.equal(s.ghostRoute(left,{kind:'.',col:9,row:9,x:20,z:20}),null);
});
