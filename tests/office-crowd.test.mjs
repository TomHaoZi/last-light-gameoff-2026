import test from 'node:test';
import assert from 'node:assert/strict';
import { Simulation3D, STEP } from '../dist/3d/simulation.js';

function office(){
  const sim=new Simulation3D({progress:{schema:1,chapter:1,work:{}}});
  sim.mode='playing';sim.drain();return sim;
}
function advance(sim,seconds){for(let i=0;i<Math.ceil(seconds/STEP);i++)sim.step();}

test('both Office phases have twenty active real figures and saves retain checkpoint identity',()=>{
  const sim=office();
  assert.equal(sim.ghosts.length,30);
  assert.equal(sim.ghosts.filter(g=>g.active).length,20);
  sim.togglePhase();assert.equal(sim.ghosts.filter(g=>g.active).length,20);
  const lamp=sim.map.lamps.find(l=>l.col===12&&l.row===10);
  sim.checkpoint=lamp;
  const saved=sim.saveData();
  const resumed=new Simulation3D({progress:saved});
  assert.equal(resumed.ghosts.length,30);
  assert.equal(resumed.checkpoint.col,12);assert.equal(resumed.checkpoint.row,10);
  assert.equal(resumed.x,lamp.x);assert.equal(resumed.z,lamp.z);
});

test('the Office crowd leaves space between positional cries instead of starting a chorus',()=>{
  const sim=office();sim.x=22.8;sim.z=20.4;sim.pitch=-.42;
  const voices=[];
  for(let i=0;i<6/STEP;i++){
    sim.step();
    for(const event of sim.drain())if(event.type==='sound'&&event.name==='mourning-cry')voices.push({time:sim.time,key:event.position.key});
  }
  assert.equal(sim.life,'alive');
  assert.ok(voices.length>=2&&voices.length<=5,JSON.stringify(voices));
  for(let i=1;i<voices.length;i++)assert.ok(voices[i].time-voices[i-1].time>=1.35-STEP);
  assert.ok(new Set(voices.map(v=>v.key)).size>=2,'different nearby clerks remain audible');
});

test('converging clerks keep body clearance, stop on look-away and ignore inactive bodies',()=>{
  const sim=office();sim.x=22.8;sim.z=27.6;sim.yaw=0;sim.pitch=0;
  for(const ghost of sim.ghosts){ghost.active=false;ghost.phase='night';}
  const [front,back]=sim.ghosts;
  Object.assign(front,{x:23.8,z:24,phase:'both',active:true});
  Object.assign(back,{x:22.8,z:23.5,phase:'both',active:true});
  advance(sim,1);
  assert.equal(sim.life,'alive');assert.equal(front.charging,false);assert.equal(back.charging,true);
  assert.ok(Math.hypot(front.x-back.x,front.z-back.z)>=1.1-.0001,'a rush cannot pass through a stopped figure');
  const frozen=[front.x,front.z,back.x,back.z];sim.pitch=-.42;advance(sim,.5);
  assert.deepEqual([front.x,front.z,back.x,back.z],frozen);
  front.active=false;front.phase='night';sim.pitch=0;advance(sim,.3);
  assert.ok(back.z>frozen[3]+.5,'an inactive-phase body no longer blocks the charge');
});
