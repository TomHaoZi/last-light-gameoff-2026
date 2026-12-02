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
