import test from 'node:test';
import assert from 'node:assert/strict';
import {Simulation3D,STEP} from '../dist/3d/simulation.js';
import {BACKROOMS_TRACK,chaseBlocked,chaseFloor} from '../dist/3d/backrooms-track.js';
import {annexDoorways,annexRoomAt} from '../dist/3d/annex-doorways.js';
const tick=(sim,t,input={})=>{for(let i=0;i<t/STEP;i++)sim.step(input);};
function fixture(){const sim=new Simulation3D({progress:{schema:1,chapter:1,backrooms:true}});sim.mode='playing';sim.ghosts[0].z=BACKROOMS_TRACK.startZ+1000;sim.shield=999;return sim;}
test('all four retained Annex side doors block closed, open with E and support a real return walk',()=>{
 const doors=annexDoorways(BACKROOMS_TRACK);assert.equal(doors.length,4);
 for(const plan of doors){
  const sim=fixture(),door=sim.sceneDoors.find(d=>d.id===plan.id);assert.ok(door);
  sim.x=plan.x-plan.side*1.15;sim.z=plan.z;sim.yaw=Math.atan2(plan.side,0);
  const signed=()=> (sim.x-plan.x)*plan.side;
  assert.equal(sim.blocks(plan.x,plan.z,.28),true,plan.id+' solid leaf');
  tick(sim,.6,{forward:1});assert.ok(signed()<-.27,plan.id+' closed stops movement');
  assert.equal(sim.getInteraction()?.id,plan.id);
  sim.step({interact:true});tick(sim,1.4);assert.equal(door.progress,1);
  tick(sim,.67,{forward:1});assert.ok(signed()>1.5,plan.id+' walks inside');
  assert.ok(annexRoomAt(BACKROOMS_TRACK,sim.x,sim.z));assert.equal(sim.life,'alive');
  assert.equal(chaseFloor(BACKROOMS_TRACK.startZ-sim.z,false,sim.x),true);
  tick(sim,.67,{forward:-1});assert.ok(signed()<-.25,plan.id+' returns');
  assert.equal(sim.life,'alive');
  assert.equal(chaseBlocked(plan.x+plan.side*(plan.depth+.5),plan.z,0,.28),true,'real room back wall');
 }
});
test('the pursuer starts within the real rear landing and gives a bounded running release',()=>{
 const sim=new Simulation3D({progress:{schema:1,chapter:1,backrooms:true}});
 const ghost=sim.ghosts[0];assert.equal(chaseBlocked(ghost.x,ghost.z,0,.24),false);
 assert.ok(ghost.z<BACKROOMS_TRACK.startZ+3.16);
 sim.mode='playing';sim.step({forward:1});tick(sim,.7);assert.equal(ghost.alert,0);assert.equal(sim.life,'alive');
 tick(sim,1.3);assert.equal(sim.life,'dying','stopping still loses the chase');
});
test('Annex side door blocks pursuer sight, preserves saved leaf state and cannot close on an occupant',()=>{
 const sim=fixture(),plan=annexDoorways(BACKROOMS_TRACK)[0],door=sim.sceneDoors.find(d=>d.id===plan.id);
 const hall={x:plan.x-plan.side,z:plan.z},room={x:plan.x+plan.side,z:plan.z};
 assert.equal(sim.canSee(hall,room),false);door.open=true;door.progress=1;assert.equal(sim.canSee(hall,room),true);
 sim.x=plan.x;sim.z=plan.z;door.open=false;tick(sim,.7);assert.ok(door.progress>.86,'occupied doorway cannot crush player');
 door.open=true;const restored=new Simulation3D({progress:sim.saveData()});assert.equal(restored.sceneDoors.find(d=>d.id===door.id).open,true);
});
