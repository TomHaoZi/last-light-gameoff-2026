import assert from 'node:assert/strict';
import {DUCT_FORKS, DUCT_PIPES} from '../dist/3d/duct-run.js';
import { setTimeout as delay } from 'node:timers/promises';

// One set of browser controls serves story, rehearsal, mouse, and touch runs.
// Only observation and normal input cross into the page; no state injections.
export async function playDuct({snapshot,input,classic=false,observe,readSave,readLamp,lookBack=false,wrong=-1,resumeAt=0,
                               shift=classic?'ShiftLeft':'MouseRight'}) {
  const receipts={forks:[],jumps:[],shifts:[],gaps:[],duration:0};
  const began=Date.now();
  let started=false,active=null,seen=false,failed=false,last=null;
  const changes=[38,131,229,317,373].filter(z=>z>resumeAt);
  const pipes=DUCT_PIPES.filter(z=>z>resumeAt);
  const down=new Map();
  async function pulse(name,ms=68){
    if(down.has(name))return;
    await input(name,true);down.set(name,Date.now()+ms);
  }
  async function up(all=false){
    for(const [key,until] of down)if(all||Date.now()>=until){await input(key,false);down.delete(key);}
  }
  try{
    while(Date.now()-began<120000) {
      const state=await snapshot(),d=state.duct;
      await up();
      if(!d||d.mode==='clear'){
        if(!seen){await delay(23);continue;}
        assert.ok(last?.mode==='release' || d?.mode==='clear','missing release');
        assert.equal(last.passed,8);
        assert.equal(last.missed,0);
        assert.equal(last.jumps,receipts.jumps.length);
        assert.deepEqual([...new Set(receipts.jumps.map(item=>item.at))],pipes);
        assert.equal(last.shifts,receipts.shifts.length);
        assert.equal(last.attempts,Number(wrong>=0),'including any capture between two samples');
        const expected=DUCT_FORKS.flatMap((z,i)=>z<=resumeAt?[]:i===wrong?[i,i]:[i]);
        assert.deepEqual(receipts.forks.map(f=>f.i),expected,'one input per fork and intentional retry');
        if(wrong>=0)assert.ok(failed,'observed the staged capture');
        if(readSave)assert.deepEqual(receipts.marks,[0,1,2,3,4,5,6,7],'committed junction checkpoints');
        receipts.duration=last.runTime;
        receipts.deaths=last.attempts;
        return receipts;
      }
      seen=true;
      assert.equal(state.mode,'playing','duct must retain focus');
      assert.equal(d.attempts,Number(failed && d.mode!=='capture'),'unobserved retry');
      if(d.mode==='ready' && !started && d.age>.35) {
        await pulse('KeyE');started=true;
      } else if(d.mode==='capture') {
        if(wrong<0 || d.failed!=='blind' || failed && last?.mode!=='capture')
          assert.fail('Unexpected capture '+JSON.stringify(d));
        started=false;failed=true;active=null;
      } else if(d.mode==='run') {
        if(d.fork && d.fork-d.distance<(readLamp?7.9:13.8) && active!==d.next){
          // In the optical pass dispatch solely from the screen. Check our
          // reading against the fixture only after committing the input.
          const lamp=readLamp?await readLamp(d.next):d.lamp;
          const lane=lamp*(d.next===wrong&&!failed?-1:1);
          receipts.forks.push({i:d.next,lamp:d.lamp,lane,at:d.distance});
          active=d.next;
          await pulse(lane<0?'KeyA':'KeyD',174);
          if(readLamp)assert.equal(lamp,d.lamp,'lit grille at junction '+(d.next+1));
        }
        if(d.pipe && d.pipe-d.distance<.345*d.speed && !d.y && (receipts.jumps.at(-1)?.at!==d.pipe||receipts.jumps.at(-1)?.attempt!==d.attempts)){
          receipts.jumps.push({at:d.pipe,takeoff:d.distance,attempt:d.attempts});
          await pulse('Space',124);
        }
        if(lookBack && !classic && d.distance>1 && d.distance<5 && !receipts.looked) {
          receipts.looked=true;await pulse('KeyC',687);
        }
        if(d.distance>changes[0]){
          receipts.shifts.push(changes.shift());await pulse(shift);
        }
        if(!last||d.passed!==last.passed)receipts.gaps.push(d.gap);
        // While the partition still separates the branches, the player is
        // safe and no jump is due. Read each *committed* checkpoint here.
        if(readSave && d.locked && (receipts.marks?.length||0)===d.passed-1){
          const save=await readSave();
          if(save?.duct?.mark===d.passed-1) {
            (receipts.marks??=[]).push(save.duct.mark);
            if(d.passed===5)receipts.reloadFixture=save;
          }
        }
      }
      await observe?.(d,state);
      last=d;
      await delay(18);
    }
    throw Error('Two-minute duct timeout: '+JSON.stringify(last));
  }finally{await up(true);}
}
