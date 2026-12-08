import test from 'node:test';
import assert from 'node:assert/strict';
import { SHIFT_SHOTS, shiftShot } from '../dist/3d/shift-cinematics.js';
import { decodeLevel } from '../dist/3d/levels.js';
import { CRIMSON_ARCHIVE } from '../dist/3d/crimson-archive.js';

test('threshold and door handoff give way to play and respect reduced motion', () => {
  const enter = shiftShot('threshold', 0);
  assert.ok(enter.black > .95);
  assert.equal(shiftShot('threshold',1).caption,1);
  const end = shiftShot('threshold',SHIFT_SHOTS.threshold);
  for (const name of ['black','caption','wrist','forward','pitch','roll']) assert.ok(Math.abs(end[name]) === 0);
  assert.ok(shiftShot('departure',.55).target > .99);
  assert.ok(shiftShot('departure',SHIFT_SHOTS.departure).black > .99);
  for (const kind of ['threshold','departure']) for (let t=0;t<=SHIFT_SHOTS[kind];t+=.04) {
    const shot=shiftShot(kind,t,true);
    for (const name of ['wrist','forward','target','pitch','roll']) assert.ok(Math.abs(shot[name]??0)===0);
  }
});

test('all archive corridor tiles connect to spawn; original sockets and exit wall are unchanged', () => {
  const map=decodeLevel(CRIMSON_ARCHIVE);
  const work=map.stations.map(t=>[t.col,t.row]);
  assert.deepEqual(work,[[4,6],[14,10],[10,14]]);
  assert.deepEqual([map.spawn.col,map.spawn.row,map.exit.col,map.exit.row],[4,9,4,11]);
  assert.equal(map.get(4,12).kind,'#');
  const connected=new Set([map.spawn]), queue=[map.spawn];
  for(const t of queue) for(const [dx,dz] of [[0,1],[0,-1],[1,0],[-1,0]]) {
    const n=map.get(t.col+dx,t.row+dz);
    if(n&&n.kind!=='#'&&!connected.has(n)){connected.add(n);queue.push(n);}
  }
  assert.equal(connected.size,map.floors.length);
  assert.ok(connected.size>178,'real rooms extend the old corridor plan');
  assert.equal(map.doorways.length,24);
  assert.ok(queue.filter(t=>t.col>=9).length>=80);
});
