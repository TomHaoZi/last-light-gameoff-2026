import test from 'node:test';
import assert from 'node:assert/strict';
import { Simulation3D } from '../dist/3d/simulation.js';
import { practiceRun } from '../dist/3d/chapter-practice.js';
import { clerkSurfaceBasis, scheduleClerkFlinch } from '../dist/3d/clerk-surfaces.js';

const start=()=>{const s=practiceRun('crimson',new Simulation3D());s.mode='playing';s.z=20.4;s.yaw=Math.PI;return s;};
test('a lost target goes from a real wall anchor to ceiling travel, landing and capture',()=>{
  const s=start(), g=s.ghosts[0], poses=new Map();let min=Infinity,max=-Infinity;const events=[];
  for(let i=0;i<700&&s.life==='alive';i++){
    s.step();events.push(...s.drain());
    if(g.climb?.surface){const b=clerkSurfaceBasis(g);assert.ok(Object.values(b).every(v=>Math.abs(Math.hypot(...v)-1)<1e-6));
      if(!poses.has(g.climb.surface))poses.set(g.climb.surface,g.y);}
    if(g.climb?.surface==='ceiling'){min=Math.min(min,g.z);max=Math.max(max,g.z);}
    assert.ok(!s.blocks(g.x,g.z,.24));
  }
  assert.deepEqual([...poses.keys()],['wall','corner','ceiling','drop']);
  assert.ok(poses.get('ceiling')>2.8 && max-min>4);
  assert.equal(s.life,'dying');
  assert.ok(events.some(e=>e.id==='clerkAbove'&&e.position.y>2.8));
  const cries = events.filter(e => e.type === 'clerk-voice');
  assert.ok(cries.every(e => e.emitter === g.key));
  assert.equal(cries.find(e => e.id === 'clerkWrongWay').position.y, 0, 'event history stays at the point of emission');
  assert.ok(events.some(e=>e.name==='mourning-scrape'));
});

test('reacquiring the wall creature freezes both vertical movement and orientation',()=>{
  const s=start(), g=s.ghosts[0];
  while(s.time<2&&!(g.climb?.surface==='wall'&&g.y>1))s.step();
  assert.equal(g.climb?.surface,'wall');
  s.yaw=Math.atan2(g.x-s.x,s.z-g.z);s.pitch=-.02;
  s.step();assert.equal(g.watching,true);
  const at=[g.x,g.y,g.z,g.climb.angle];
  for(let i=0;i<90;i++)s.step();
  assert.deepEqual([g.x,g.y,g.z,g.climb.angle],at);
});

test('scheduled small gestures vary, require a visible nearby actor and do not alter position',()=>{
  const g={x:2,y:1,z:1,index:0}, e=[]; const put=(...v)=>e.push(v);
  const modes=new Set();
  for(let time=0;time<80;time+=.1){scheduleClerkFlinch(g,time,true,5,put,true);if(g.flinch)modes.add(g.flinch.kind);}
  assert.equal(modes.size,3);
  assert.deepEqual([g.x,g.y,g.z],[2,1,1]);
  assert.equal(e.filter(([type])=>type==='clerk-voice').length,1);
  const n=e.length;
  scheduleClerkFlinch(g,85,false,5,put,true);
  scheduleClerkFlinch(g,85,true,20,put,true);
  assert.equal(e.length,n);
});
