import assert from 'node:assert/strict';
import { DUCT_FORKS, DUCT_PIPES } from '../dist/3d/duct-run.js';

// The operator reads the actual lamp and pipe positions. Does not set the
// character's position or advance a checkpoint. About a third of a second of lead.
export function laneInput(d,wrongAt=-1,lead=.34) {
  const target=d.route[d.next]*(d.next===wrongAt?-1:1);
  const side=DUCT_FORKS[d.next]-d.distance<13?target:0;
  return {side,left:side<0,right:side>0,
    interact:d.mode==='ready' && d.age>.32,
    jump:d.mode==='run' && !d.y && DUCT_PIPES[d.pipe]-d.distance<lead*d.speed,
    shift:d.mode==='run' && d.gap<3.35 && !d.cool};
}

export function walkDuct(sim) {
  assert.ok(sim.duct,'the gallery must be entered before the ending');
  const d=sim.duct;
  for(let i=0;i<120*95 && sim.duct && d.mode!=='clear';i++) sim.step(laneInput(d));
  assert.equal(d.mode,'clear');
  assert.equal(d.passed,DUCT_FORKS.length);
  assert.equal(d.missed,0);
  assert.equal(d.attempts,0);
  return d;
}
