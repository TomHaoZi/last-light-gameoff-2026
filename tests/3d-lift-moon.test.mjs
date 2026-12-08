import assert from 'node:assert/strict';
import test from 'node:test';
import { Simulation3D, STEP } from '../dist/3d/simulation.js';
import { LIFT_RIDE_DURATION, LIFT_SWAP_TIME } from '../dist/3d/building-lift.js';
import { LIFT_RIDE_CUES, LIFT_WALK_STEPS, liftRidePose } from '../dist/3d/lift-ride.js';
import { moonState } from '../dist/3d/moon-state.js';
import { heartbeat, visionState } from '../dist/3d/vision.js';
import { liftPassenger } from '../dist/3d/lift-passenger.js';
import { liftPortal } from '../dist/3d/building-lift.js';
import { LEVELS, decodeLevel } from '../dist/3d/levels.js';

function advance(sim, seconds, input = {}) {
  for (let i = 0; i < Math.ceil(seconds / STEP); i++) sim.step(input);
}

function playingSim(level = 0) {
  const sim = new Simulation3D({ progress: { schema: 1, chapter: level, work: {} } });
  sim.mode = 'playing';
  sim.drain();
  return sim;
}

test('the cab pose performs a real boarding walk, close, travel, stop and exit', () => {
  const ride = { direction: 'up', elapsed: 0, stops: ['B2', 'B1', 'B½', 'F1', 'F2', 'F3', 'F4'] };
  const at = time => liftRidePose({ ...ride, elapsed: time }, false);

  const start = at(0);
  assert.equal(start.phase, 'enter');
  assert.equal(start.boarding, 1, 'the first frame starts on the player camera');
  assert.ok(start.localZ < 0, 'the passenger begins outside the cab');
  assert.ok(start.doorOpen < .02);

  const board = at(.55);
  assert.ok(board.localZ > 0, 'the body is already inside the cab');
  assert.ok(board.boarding < .2, 'the camera blend has resolved');

  const inside = at(.9);
  assert.ok(inside.localZ > 1, 'fully inside before the doors close');
  assert.ok(inside.doorOpen > .98);

  const closing = at(1.35);
  assert.equal(closing.phase, 'close');
  assert.ok(closing.doorOpen < .35);

  const moving = at(2.2);
  assert.equal(moving.phase, 'move');
  assert.equal(moving.moving, true);
  assert.ok(moving.doorOpen < .01);
  assert.ok(Math.abs(moving.shaftScroll) > 0);

  const stopping = at(3.2);
  assert.equal(stopping.arrived, true);
  assert.ok(stopping.doorOpen > .05 && stopping.doorOpen < .8);

  const out = at(3.7);
  assert.equal(out.phase, 'exit');
  assert.ok(out.localZ < .2, 'the passenger steps back onto the floor');

  const end = at(LIFT_RIDE_DURATION);
  assert.equal(end.done, true);
  assert.equal(liftRidePose({ ...ride, elapsed: LIFT_SWAP_TIME - .01 }).phase, 'close');
  for (const cue of LIFT_RIDE_CUES) assert.ok(cue.at >= 0 && cue.at <= LIFT_RIDE_DURATION);
  for (const step of LIFT_WALK_STEPS) assert.equal(step.surface, 'grate');
});

test('starting a ride records the player camera and emits cab footsteps', () => {
  const sim = playingSim();
  sim.x = 8;
  sim.z = 9;
  sim.yaw = .7;
  sim.pitch = -.2;
  const ride = sim.startLiftRide({ from: 'boiler', to: 'office', direction: 'up', entry: 'arrival', source: 'exit' });
  assert.deepEqual(ride.origin, { x: 8, y: 0, z: 9, yaw: .7, pitch: -.2 });
  assert.equal(ride.cue, 1, 'the opening cue is emitted at call time');
  assert.equal(ride.step, 0);
  sim.drain();
  advance(sim, .5);
  const steps = sim.drain().filter(event => event.type === 'sound' && event.name === 'step');
  assert.ok(steps.length >= 2);
  assert.ok(steps.every(event => event.position.surface === 'grate'));
});

test('turning to night on the rooftop raises a blood moon once per visit', () => {
  const sim = playingSim(2);
  sim.drain();
  assert.equal(sim.togglePhase(), true);
  const events = sim.drain();
  assert.ok(events.some(event => event.type === 'sound' && event.name === 'blood-moon'));
  assert.equal(events.filter(event => event.type === 'blood-moon').length, 1);

  advance(sim, .3);
  assert.equal(sim.togglePhase(), true, 'back to day');
  advance(sim, .3);
  assert.equal(sim.togglePhase(), true, 'night again');
  const again = sim.drain();
  assert.ok(again.some(event => event.type === 'sound' && event.name === 'blood-moon'));
  assert.equal(again.filter(event => event.type === 'blood-moon').length, 0, 'the notice does not repeat within a visit');

  const boiler = playingSim(0);
  boiler.drain();
  boiler.togglePhase();
  assert.ok(!boiler.drain().some(event => event.type === 'blood-moon'), 'ordinary floors do not announce a blood moon');
});

test('the moon is invisible by day, turns red at night and deepens with the handover', () => {
  assert.equal(moonState(0, 1).opacity, 0);
  const night = moonState(1, 0);
  const blood = moonState(1, 1);
  assert.ok(blood.core[0] > blood.core[1] * 3);
  assert.ok(blood.core[0] > blood.core[2] * 3);
  assert.ok(night.core[2] > night.core[0]);
  assert.ok(blood.haloOpacity > night.haloOpacity);
  assert.ok(blood.haloScale > night.haloScale);
});

test('vision blur and heartbeat are bounded and only respond to real state', () => {
  const calm = visionState({ hp: 3, stamina: 1, tension: 0, shift: 0, liftMotion: 0 });
  const hurt = visionState({ hp: 1, stamina: .2, tension: .8, shift: .6, liftMotion: 1, sprint: true });
  assert.equal(calm.blur, 0);
  assert.equal(calm.pulse, 0);
  assert.ok(hurt.blur > .5 && hurt.blur <= 1);
  assert.ok(hurt.lowHealth > .6);
  const reduced = visionState({ hp: 1, stamina: .2, tension: .8, reduced: true });
  assert.ok(reduced.blur < hurt.blur);
  assert.equal(heartbeat(0, 2), 0);
  for (let time = 0; time < 4; time += .05) {
    const beat = heartbeat(.8, time);
    assert.ok(beat >= 0 && beat <= .8);
  }
});

test('a completed save can walk back inside and still reach every floor', () => {
  const sim = playingSim(2);
  sim.mode = 'won';
  sim.progress.finished = true;
  assert.equal(sim.reenterBuilding('roof'), true);
  assert.equal(sim.mode, 'playing');
  assert.equal(sim.entryPoint, 'exit');
  for (const floor of ['boiler', 'office', 'crimson-archive', 'backrooms']) {
    assert.equal(sim.travelTo(floor, { immediate: true }), true, floor);
    assert.equal(sim.floorId(), floor);
  }
});

test('cab local frame matches every landing and the final player view with no snap', () => {
  for (const face of [[0,1],[0,-1],[1,0],[-1,0]]) {
    const tile = {x:17.2,z:42};
    const portal = liftPortal(tile, face);
    const origin = {...tile,y:.2,yaw:.41,pitch:-.27};
    const ride = {elapsed:0,direction:'up',origin};
    const first = liftPassenger(ride, portal);
    assert.equal(first.x,origin.x); assert.equal(first.z,origin.z);
    assert.ok(Math.abs(first.y-1.86)<1e-9); assert.ok(Math.abs(Math.atan2(Math.sin(first.yaw-origin.yaw),Math.cos(first.yaw-origin.yaw)))<1e-9);
    const last = liftPassenger({...ride,elapsed:LIFT_RIDE_DURATION},portal);
    assert.ok(Math.hypot(last.x-tile.x,last.z-tile.z)<1e-9,'final step is exactly on safe permanent landing');
    assert.ok(Math.abs(last.y-1.66)<1e-9);
    assert.ok(Math.abs(Math.sin(last.yaw)-(-face[0]))<1e-9);
    assert.ok(Math.abs(-Math.cos(last.yaw)-(-face[1]))<1e-9,'looks out into the corridor');
  }
});

test('cab doors wait for loading and sound beats resume from the simulation clock', () => {
  const sim = playingSim();
  sim.travelTo('office');
  advance(sim,1.6);
  sim.liftReady=false;
  sim.drain();
  advance(sim,3);
  assert.ok(sim.liftRide && sim.liftRide.elapsed<=3.02);
  assert.equal(liftRidePose(sim.liftRide).doorOpen,0);
  const waitingEvents=sim.drain();
  assert.equal(waitingEvents.some(e=>e.name==='lift-chime'),false);
  sim.liftReady=true;
  advance(sim,1);
  assert.equal(sim.liftRide,null);
  assert.ok(sim.drain().some(e=>e.name==='lift-chime'));
  assert.ok(sim.liftArrival,'the landing stays open after the last step');
});

test('post-ending exploration survives reload without resetting tasks or the ending', () => {
  const work=Object.fromEntries(LEVELS.map((level,i)=>[i,decodeLevel(level).stations.map(t=>t.key)]));
  const sim=new Simulation3D({progress:{schema:1,chapter:2,work,finished:true,powered:true,evidence:['0/1']}});
  assert.equal(sim.mode,'won');
  sim.reenterBuilding();
  sim.travelTo('office',{immediate:true});
  const restored=new Simulation3D({progress:sim.saveData()});
  assert.equal(restored.mode,'menu');
  assert.equal(restored.progress.finished,true);
  assert.equal(restored.progress.exploring,true);
  assert.equal(restored.floorId(),'office');
  assert.deepEqual([...restored.completed].sort(),['A','B','C']);
});

test('grain is absent at rest and only responds to an alerted close creature', () => {
  assert.equal(visionState().grain,0);
  assert.equal(visionState({tension:1,threatDistance:20}).grain,0);
  assert.equal(visionState({tension:0,threatDistance:1}).grain,0);
  assert.equal(visionState({tension:1,threatDistance:1,reduced:true}).grain,0);
  assert.ok(visionState({tension:.8,threatDistance:3}).grain>.2);
});
