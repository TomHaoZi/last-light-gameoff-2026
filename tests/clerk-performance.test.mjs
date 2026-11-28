import test from 'node:test';
import assert from 'node:assert/strict';
import { clerkPerformance, uniformDye } from '../dist/3d/clerk-performance.js';

test('red dye is applied only to the three uniform material slots', () => {
  assert.ok(uniformDye('Uniform dye | woven twill',true));
  assert.ok(uniformDye('Uniform dye | piping and stitching',true));
  assert.ok(uniformDye('Uniform dye | folded placket',true));
  for (const name of ['Mineral skin','Worn nail plates','Teeth','Aged layered face wraps','Undyed folded cap twill','Worn ward shoes','Undyed gauze selvage','toString']) {
    assert.equal(uniformDye(name,true),null);
  }
  assert.equal(uniformDye('Uniform dye | woven twill',false),null);
});

test('listening, launch, moving stride, and recoil play distinct bounded poses', () => {
  const state={role:'grief',age:0};
  const pose=(options={})=>clerkPerformance(state,{time:1.2,dt:.1,seed:13,gait:.91,travel:0,...options});
  const idle=pose();
  for(let i=0;i<5;i++)pose({watching:true});
  assert.equal(state.role,'listen');
  const listen=pose({watching:true});
  assert.ok(listen.neckTurn>.25 && listen.jaw<0);
  const rush=pose({charging:true,travel:.15});
  assert.equal(state.role,'rush');
  assert.ok(rush.ribPitch>.20 && rush.rightReach>rush.leftReach);
  assert.notEqual(rush.toe,0);
  const reduced=pose({charging:true,travel:.15,reduced:true});
  assert.equal(reduced.toe,0);
  assert.equal(reduced.digitWave,0);
  pose(); pose(); pose(); const brake=pose();
  assert.equal(state.role,'brake');
  assert.ok(brake.ribPitch<-.08 && brake.finger>.08);
  const contact=pose({capture:{resistance:.6}});
  assert.equal(state.role,'contact');
  assert.ok(new Set([idle.ribPitch,listen.ribPitch,rush.ribPitch,brake.ribPitch,contact.ribPitch]).size>=4);
  for(const values of [idle,listen,rush,brake,contact]) assert.ok(Object.values(values).every(Number.isFinite));
});
