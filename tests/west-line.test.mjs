import test from 'node:test';
import assert from 'node:assert/strict';
import {OfflineAudioContext} from 'node-web-audio-api';
import {WestLine, PERIOD} from '../dist/3d/west-line.js';

function session(seconds) {
  let clock=0;
  const audio=new OfflineAudioContext(2,seconds*24000,24000);
  const ctx=new Proxy(audio,{get(obj,key){
    if (key==='currentTime') return clock;
    const value=obj[key]; return typeof value==='function'?value.bind(obj):value;
  }});
  const line=new WestLine(ctx,audio.destination);
  return {line, audio, tick(t,opts){clock=t;line.update(opts);}};
}

test('West Line: a sounding note slides at night; both channels go quiet for the film',async()=>{
  const {audio,line,tick}=session(9);
  tick(0,{});
  tick(2,{night:true});
  tick(6,{night:true,active:false});
  assert.equal(line.playing,false);
  const mix=await audio.startRendering();
  for (let ch=0;ch<2;ch++) {
    const data=mix.getChannelData(ch);
    const region=(a,b)=>data.subarray(a*24000,b*24000);
    function fundamental(a,b) {
      const values=region(a,b);
      let peak=0, bin=0;
      for(let hz=47;hz<=80;hz++) {
        let re=0, im=0;
        for (let i=0;i<values.length;i++) {
          const phase=2*Math.PI*hz*i/24000;
          re+=values[i]*Math.cos(phase); im+=values[i]*Math.sin(phase);
        }
        if(Math.hypot(re,im)>peak){peak=Math.hypot(re,im);bin=hz;}
      }
      assert.ok(peak>1);
      return bin;
    }
    const day=fundamental(.8,1.95), night=fundamental(4.7,5.9);
    assert.ok(day>70 && night<65 && night>55,`${day} -> ${night}`);
    assert.ok(region(6.5,9).every(x=>Math.abs(x)<.00001));
    assert.ok(data.every(x=>Number.isFinite(x)&&Math.abs(x)<.25));
  }
});

test('West Line: 128-second cycle and no catch-up burst after focus loss',()=>{
  const {line,tick}=session(1);
  let calls=0;line.partial=()=>{calls++;};
  for(let t=0;t<PERIOD*2;t++)tick(t/2,{});
  assert.equal(line.step,0);
  assert.ok(calls>130);
  tick(PERIOD,{active:false});
  calls=0;
  tick(900,{active:true,archive:true,night:true,level:1});
  assert.equal(calls,3);
  assert.ok(line.next>900 && line.next<901);
  tick(900.1,{active:true,archive:true,night:true,level:1});
  assert.equal(calls,3);
});
