import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {tapes} from '../dist/3d/tape-log.js';
import {Dialogue,tapeLine} from '../dist/3d/dialogue.js';
import {Simulation3D} from '../dist/3d/simulation.js';
import {drawScene} from '../dist/3d/tape-door.js';

test('the three optional tapes are real room interactions and do not grant evidence',async()=>{
  const seen=[];
  for(const i of [0,1,2]){
    const s=new Simulation3D();s.load(Math.min(1,i),false,i===2);s.mode='playing';s.drain();
    const match=s.map.rooms.filter(r=>tapes.has(r.title[0]));assert.equal(match.length,1);
    const room=match[0],tape=tapes.get(room.title[0]);seen.push(tape.number);
    assert.ok(['reel','phone'].includes(room.prop));
    const {x,z,dx,dz}=room.fit;
    Object.assign(s,{x:x+dx*1.73,z:z+dz*1.73,yaw:Math.atan2(-dx,dz)});
    assert.equal(s.blocks(s.x,s.z),false);assert.equal(s.getInteraction()?.type,'trace');
    s.step({interact:true});assert.ok(s.drain().some(e=>e.id==='trace'&&e.room===room.id));
    assert.deepEqual(s.progress.evidence,[]);
    let end=0;
    for(const [at,id] of tape.cues){
      const line=tapeLine(id);assert.ok(at>end);end=at+line.seconds;assert.ok(end<10);
      assert.match(line.words[1],/\p{Script=Han}/u);
      const bytes=await readFile(new URL('../dist/3d/assets/dialogue/'+(line.recording??id)+'.m4a',import.meta.url));
      assert.equal(bytes.toString('ascii',4,8),'ftyp');
    }
  }
  assert.deepEqual(seen,['01','02','03']);
});

test('departing while an old line decodes never sounds it over the new room', async()=>{
  let resolve;const buffer=new Promise(done=>resolve=done),started=[];
  const d=new Dialogue({context:{decodeAudioData:()=>buffer},playDialogue:()=>started.push(1)}, {hidden:true,querySelector:()=>({})});
  d.files.set('calling',Promise.resolve(new ArrayBuffer(1)));
  d.play('calling');d.play('trapped');d.onGameEvent({type:'backrooms'},{levelIndex:1});
  resolve({duration:1});await new Promise(done=>setImmediate(done));
  assert.deepEqual(started,[]);assert.equal(d.active,null);assert.equal(d.queue.length,0);assert.equal(d.heard.size,0);
});

test('only Gary reaches for the latch; each fleeing figure keeps its own arm span',()=>{
  const noop=()=>{},gradient={addColorStop:noop};
  const c=new Proxy({createLinearGradient:()=>gradient,createRadialGradient:()=>gradient,
    ellipse(x,y,w,h){if(w===5&&h===6)assert.ok(Math.abs(x)<90,'unbounded hand offset: '+x);}}, {get:(obj,k)=>obj[k]??noop});
  for(const reduced of [false,true])for(let frame=0;frame<=240;frame++)drawScene(c,frame/24,reduced);
});
