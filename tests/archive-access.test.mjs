import assert from 'node:assert/strict';
import test from 'node:test';
import { Simulation3D } from '../dist/3d/simulation.js';
import { practiceRun } from '../dist/3d/chapter-practice.js';
import { TILE } from '../dist/3d/levels.js';
import { archiveStairHeight } from '../dist/3d/archive-access.js';
import { renderResolution, isDetailedQuality } from '../dist/3d/render-resolution.js';

const red=()=>{const s=practiceRun('crimson',new Simulation3D());s.mode='playing';s.ghosts[0].active=false;return s;};

test('4K is the physical scene resolution at 16:9, not the CSS canvas size',()=>{
  assert.deepEqual(renderResolution(1920,1080,'ultra'),{ratio:2,width:3840,height:2160});
  assert.deepEqual(renderResolution(1080,1920,'ultra'),{ratio:1.125,width:1215,height:2160});
  assert.deepEqual(renderResolution(1920,1080,'ultra',1,.75),{ratio:1.5,width:2880,height:1620});
  assert.equal(renderResolution(1920,1080,'ultra',1,1,2048).width,2048);
  assert.equal(renderResolution(1280,720,'high').width,1280);
  assert.equal(isDetailedQuality('ultra'),true);
});

test('room shutters toggle, block player and line of sight, physically reopen without saving',()=>{
  const s=red(),d=s.roomDoors[0];s.x=d.x;s.z=d.z+.92;s.drain();
  assert.equal(s.getInteraction()?.type,'room-door');
  s.step({interact:true});
  for(let i=0;i<106;i++)s.step();
  assert.equal(d.progress,0);
  assert.ok(s.drain().every(e=>e.type!=='save'));
  assert.equal(s.canSee(s,{x:d.x,z:d.z-.9}),false);
  for(let i=0;i<65;i++)s.step({forward:1});
  assert.ok(s.z>d.z+.3);
  s.step({interact:true});
  for(let i=0;i<106;i++)s.step();
  assert.equal(d.progress,1);
  assert.equal(s.canSee(s,{x:d.x,z:d.z-.9}),true);
  for(let i=0;i<22;i++)s.step({forward:1});
  assert.ok(s.z<d.z);
  s.step({interact:true});
  for(let i=0;i<106;i++)s.step();
  assert.equal(d.progress,1,'cannot crush the player standing under it');
});

test('both flights are climbable and leave the player grounded without holding jump',()=>{
  const s=red();s.x=9.5*TILE;s.z=6.99*TILE;
  const heights=new Set();
  for(let i=0;i<266;i++){
    s.step({forward:1});
    heights.add(s.y.toFixed(2));
    assert.equal(s.grounded,true);
    assert.equal(s.y,archiveStairHeight(s.x,s.z));
  }
  assert.deepEqual([...heights].sort(),['0.00','0.14','0.28','0.42','0.56']);
  assert.ok(s.z<4*TILE);
  assert.equal(s.y,0);
});
