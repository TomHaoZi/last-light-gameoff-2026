import assert from 'node:assert/strict';
import test from 'node:test';
import { createPlayer, level, stepPlayer } from '../dist/core.js';
import { Simulation3D, STEP } from '../dist/3d/simulation.js';
import { BUILDING_FLOORS, LIFT_RIDE_DURATION } from '../dist/3d/building-lift.js';
import { liftLandingPose, liftRidePose } from '../dist/3d/lift-ride.js';

test('reboarding preserves the position of partially closed doors',()=>{
  const s=new Simulation3D(); s.reset();s.travelTo('office');
  for(let i=0;i<500&&s.liftRide;i++)s.step();
  for(let i=0;i<108;i++)s.step();
  const opening=liftLandingPose(s.liftArrival).doorOpen;
  assert.ok(opening>0&&opening<1);
  s.travelTo('boiler');
  assert.ok(Math.abs(liftRidePose(s.liftRide).doorOpen-opening)<1e-9);
});

test('touch Use can select a floor at an exit without awarding tasks or bypassing the roof ending',()=>{
  const s=new Simulation3D(); s.reset();s.drain();
  for (const floor of ['boiler','office','crimson-archive','roof']) {
    if (s.floorId()!==floor) s.travelTo(floor,{immediate:true});
    s.x=s.map.exit.x; s.z=s.map.exit.z;s.drain();
    assert.equal(s.getInteraction()?.type,'door');
    s.step({interact:true,directory:true});
    const panel=s.drain().find(e=>e.type==='lift-panel');
    assert.equal(panel?.source, floor==='roof'?undefined:'exit');
    assert.equal(s.departing,false);
    assert.equal(s.completed.size,0);
    assert.equal(s.progress.finished,false);
  }
});

for (const direction of ['up','down']) {
  test(`lift glance is continuous at the motor and brake cues (${direction})`, () => {
    const pitch = t => liftRidePose({elapsed:t,direction}).cabPitch;
    for (const t of [1.50,1.54,3.04,3.16]) {
      const jump = Math.abs(pitch(t+.00001)-pitch(t-.00001));
      assert.ok(jump < .0001, `${t}s: ${jump} rad`);
    }
    for (let i=0;i<460;i++) {
      const t = i*STEP;
      assert.ok(Math.abs(pitch(t+STEP)-pitch(t)) < .005);
      assert.equal(liftRidePose({elapsed:t,direction},true).cabPitch,0);
    }
    assert.ok(pitch(2) > .04);
    assert.equal(pitch(LIFT_RIDE_DURATION),0);
  });
}

for (const {id} of BUILDING_FLOORS) {
  test(`backing into the ${id} landing never traps the passenger`, () => {
    const s = new Simulation3D();
    s.reset();
    if (id === 'boiler') s.travelTo('office',{immediate:true});
    assert.ok(s.travelTo(id));
    for (let i=0; i<500 && s.liftRide; i++) s.step();
    assert.ok(s.liftArrival);
    const {tileX,tileZ,face:[dx,dz]} = s.arrivalLift;
    const depth = () => (s.x-tileX)*dx+(s.z-tileZ)*dz;
    for (let i=0; i<24; i++) s.step({forward:-1});
    for (let i=0; i<175; i++) s.step();
    assert.ok(depth() > .45, 'passenger reached the threshold');
    assert.equal(s.blocks(s.x,s.z),false, 'a closing leaf intersected the passenger');
    for (let i=0; i<32; i++) s.step({forward:1});
    assert.ok(depth() < .3, 'passenger can walk back out');
    for (let i=0; i<175; i++) s.step();
    assert.equal(s.liftArrival,null);
    assert.equal(s.blocks(tileX+.76*dx,tileZ+.76*dz),true);
  });
}

for (const classic of [false,true]) {
  test(`${classic?'Classic':'3D'} honors a tap released just before a buffered landing`, () => {
    function launch(released, renew=false) {
      const p=classic?createPlayer():new Simulation3D();
      const platforms=level(0);
      if(!classic)p.reset();
      const tick = input => classic?stepPlayer(p,input,platforms,false,STEP):p.step(input);
      tick({jump:true});
      const rising=()=>classic?p.vy<0:p.vy>0;
      for(let i=0;i<120 && (rising() || (classic?200-p.y>6:p.y>.18));i++)tick({});
      assert.equal(p.grounded,false);
      tick({jump:true});tick({release:released});
      if(renew)tick({jump:true});
      for(let i=0;i<20 && !rising();i++)tick({});
      assert.ok(rising(), 'buffered jump executed');
      return Math.abs(p.vy);
    }
    const held = launch(false);
    assert.ok(launch(true)<held*.5,'releasing before contact should still produce a short hop');
    assert.equal(launch(true,true),held,'a new press cancels the old release');
  });
}
