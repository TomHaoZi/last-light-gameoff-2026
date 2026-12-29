import test from 'node:test';
import assert from 'node:assert/strict';
import {createCanvas} from '@napi-rs/canvas';
import {Art} from '../dist/art.js';
import {drawBackrooms} from '../dist/backrooms-art.js';
import {annexScore,annexFloorAt,enterAnnex,poseRunner,CHASE_START,CHASE_DOOR} from '../dist/backrooms.js';
import {foldAt,FOLDS} from '../dist/3d/transfer-fold.js';
import {foldOffsets} from '../dist/classic-fold.js';

function fixture(progress){
  const s={mode:'playing',lang:'zh',time:0,events:[],emit(){}};
  enterAnnex(s);
  s.backrooms.active=true;
  s.player.x=CHASE_START+(CHASE_DOOR-CHASE_START)*progress;
  s.player.y=annexFloorAt(s.player.x)-28;
  s.backrooms.ghostX=s.player.x-100;
  poseRunner(s.backrooms,140,0);
  s.camera=s.player.x-142;
  return s;
}

test('all six folds leave the runner and takeoff zone level, with gentle slopes beyond',()=>{
  assert.equal(FOLDS.length,6);
  for(const {centre,index} of FOLDS){
    const s=fixture(centre);
    const fold=foldAt(annexScore(s).progress);
    assert.equal(fold.index,index);
    const y=foldOffsets(fold,Math.floor(s.camera));
    assert.ok(y.some(v=>Math.abs(v)>3),'the room still visibly bends');
    assert.ok(y.every(offset=>Math.abs(offset)<=10));
    assert.ok(y.slice(4,11).every(offset=>offset===0),'flat from x=96 to 240 around the runner');
    assert.ok(y.every((offset,i)=>!i || Math.abs(offset-y[i-1])<7));
  }
  for(const p of [0,.5,1])assert.ok(foldOffsets(foldAt(p),0).every(y=>y===0));
});

test('folded frames freeze on pause; reduced motion changes the room but not screen text',()=>{
  const a=new Art(createCanvas(480,270));
  const pixels=(y,h)=>a.c.getImageData(0,y,480,h).data;
  for(const {centre,index} of FOLDS){
    const s=fixture(centre);
    s.night=Boolean(index%2);s.lang=s.night?'en':'zh';
    a.cam=Math.floor(s.camera);
    drawBackrooms(a,s);
    const frame=pixels(0,270),hud=pixels(0,13),radio=pixels(246,24),room=pixels(30,210);
    s.mode='paused';
    assert.equal(annexScore(s),null);
    drawBackrooms(a,s);
    assert.deepEqual(pixels(0,270),frame);
    s.reducedEffects=true;
    drawBackrooms(a,s);
    assert.notDeepEqual(pixels(30,210),room);
    assert.deepEqual(pixels(0,13),hud);
    assert.deepEqual(pixels(246,24),radio);
  }
});
