import test from 'node:test';
import assert from 'node:assert/strict';
import {OfflineAudioContext} from 'node-web-audio-api';
import {DuctMix} from '../dist/3d/duct-audio.js';
import {DUCT_FORKS,ductRoute,newDuct,stepDuct} from '../dist/3d/duct-run.js';
import {laneInput} from './walk-duct.mjs';

function scene(seed=201,mark=0,night=false) {
  const rate=24000,c=new OfflineAudioContext(2,rate,rate);
  const noise=c.createBuffer(1,rate,rate), data=noise.getChannelData(0);
  let n=1123;
  for(let i=0;i<rate;i++) {
    n=(Math.imul(n,1664525)+1013904223)>>>0;
    data[i]=n/2147483648-1;
  }
  const fx=c.createGain(),music=c.createGain();
  fx.connect(c.destination);music.connect(c.destination);
  const mix=new DuctMix(c,{noise,fx,music});
  const d=newDuct({seed,mark,night});
  const approach=DUCT_FORKS[mark]-8;
  for(let i=0;i<1200 && d.distance<approach;i++)stepDuct(d,laneInput(d),1/120);
  assert.ok(d.distance>=approach && d.mode==='run' && d.next===mark);
  return {mix,c,d};
}

function levels(output,from,to) {
  const start=Math.round(output.sampleRate*from),stop=Math.round(output.sampleRate*to);
  return [0,1].map(ch=>{
    let sum=0;
    const samples=output.getChannelData(ch);
    for(let i=start;i<stop;i++) {
      const v=samples[i];assert.ok(Number.isFinite(v) && Math.abs(v)<1);
      sum+=v*v;
    }
    return Math.sqrt(sum/(stop-start));
  });
}

test('the boiler follows either grille at every fork and swaps ears when looking back',async()=>{
  // Complementary routes put light on each side, including the four ambushes.
  assert.deepEqual(ductRoute(201),ductRoute(0).map(side=>-side));
  for(const mark of DUCT_FORKS.keys()) for(const seed of [201,0]){
    for(const night of [false,true]) for(const rear of [0,1]){
      const {mix,c,d}=scene(seed,mark,night);
      d.rear=rear;
      mix.update(d);
      const channels=levels(await c.startRendering(),.33,.93);
      const expected=d.route[mark]*(rear?-1:1)>0?1:0;
      assert.ok(channels[expected]>1.62*channels[1-expected],
        JSON.stringify({mark,seed,night,rear,channels}));
    }
  }
});

test('audio handles both actions in one frame and fades to silence without a delayed echo',async()=>{
  const {mix,c,d}=scene();
  mix.update(d);
  const played=[];
  const event=mix.event.bind(mix);
  mix.event=(what,...args)=>{played.push(what);event(what,...args);};
  stepDuct(d,{jump:true,shift:true},1/120);
  mix.update(d);mix.update(d);
  assert.deepEqual(played,['purge','jump']);
  mix.update(null);mix.update(null);
  assert.equal(mix.live,null);
  const out=await c.startRendering();
  assert.ok(levels(out,.01,.05).every(r=>r>0));
  assert.ok(levels(out,.071,.99).every(r=>r<1e-6));
});
