import test from 'node:test';
import assert from 'node:assert/strict';
import {Simulation3D} from '../dist/3d/simulation.js';
import {liftPassenger} from '../dist/3d/lift-passenger.js';
import {liftRidePose} from '../dist/3d/lift-ride.js';
import {liftPortal, BUILDING_FLOORS} from '../dist/3d/building-lift.js';
const advance=(s,seconds,input={})=>{for(let i=0;i<Math.round(seconds*120);i++)s.step(input);};
function board(id='crimson-archive'){
  const s=new Simulation3D();s.mode='playing';
  if(id==='boiler')s.travelTo('office',{immediate:true});
  assert.ok(s.travelTo(id,{source:'arrival'}));advance(s,1);
  return s;
}

test('walking and looking continue through the stage swap, even when the motor waits for loading',()=>{
  const s=board(),initialPitch=liftRidePose(s.liftRide).cabPitch;
  s.look(0,1.36);advance(s,.42,{side:1});
  const p=s.liftRide.passenger;
  assert.ok(p.x>.45&&p.x<=.49);
  advance(s,.18,{forward:-1});assert.ok(s.liftRide.swapped && s.liftRide.passenger===p);
  assert.ok(p.z>1.22);s.liftReady=false;advance(s,2,{forward:-1,side:1});
  assert.equal(p.z,1.48);assert.equal(p.x,.49);assert.equal(p.pitch,initialPitch+1.36);
  assert.equal(liftRidePose(s.liftRide).doorOpen,0);
  advance(s,.8,{forward:1,side:-1});assert.ok(p.x<0 && p.z<1);
  s.look(-Math.PI/2,-1.9);advance(s,.32,{forward:1});
  assert.equal(p.x,-.49);assert.ok(p.pitch<-.5);
  s.mode='paused';const frozen=structuredClone(p);s.look(1,1);advance(s,2,{forward:1});assert.deepEqual(p,frozen);
  s.mode='playing';s.liftReady=true;advance(s,6);
  assert.equal(liftRidePose(s.liftRide).doorOpen,1);
  assert.equal(s.drain().filter(e=>e.name==='lift-chime').length,1);
  s.step({interact:true});advance(s,2);assert.ok(!s.liftRide && s.floorId()==='crimson-archive');
});

for(const {id} of BUILDING_FLOORS)test(`walking out at ${id} keeps lateral position and viewing direction`,()=>{
  const s=board(id);s.reduceMotion=true;
  s.look(0,.34);advance(s,.2,{side:1});advance(s,1,{forward:1});
  assert.equal(s.liftRide.passenger.z,.41,'closed leaves block forward movement');
  advance(s,2);const car=s.liftRide, {tileX:x,tileZ:z,face}=s.arrivalLift;
  const portal=liftPortal({x,z},face);
  for(let n=0;n<220&&s.liftRide;n++)s.step({forward:1});
  assert.ok(s.liftArrival && !s.liftRide);
  const end=liftPassenger(car,portal,true);
  assert.ok(Math.hypot(end.x-s.x,end.z-s.z)<1e-6);
  assert.equal(s.pitch,end.pitch);assert.ok(Math.cos(s.yaw-end.yaw)>.999999);
  assert.ok(!s.blocks(s.x,s.z));assert.ok(!s.chase?.started);
});

test('a side wall cannot be bypassed through a post, and neutral polls preserve hands-free travel',()=>{
  const s=board();advance(s,4,{side:-1,forward:1});
  assert.equal(s.liftRide.passenger.x,-.49);assert.equal(s.liftRide.passenger.z,.41);
  s.step({interact:true});advance(s,2);assert.ok(!s.liftRide);
  const quiet=board();for(let i=0;i<390;i++){quiet.look(0,0);quiet.step({forward:0,side:0});}
  assert.ok(!quiet.liftRide&&quiet.liftArrival);
});
