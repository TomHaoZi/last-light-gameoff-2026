import test from 'node:test';
import assert from 'node:assert/strict';
import { DUCT_FORKS, DUCT_LENGTH, DUCT_PIPES, ductFade, ductActor, ductBearing, ductLook, ductRoute, ductSave, newDuct, readDuct, stepDuct } from '../dist/3d/duct-run.js';
import { Simulation3D } from '../dist/3d/simulation.js';
import { LEVELS, decodeLevel } from '../dist/3d/levels.js';
import { Simulation } from '../dist/simulation.js';
import { freshSave, normalizeSave } from '../dist/save.js';
import { laneInput, walkDuct } from './walk-duct.mjs';

const dt=1/120;
function until(d,end,{wrongAt=-1,jump=true,steer=true,difficulty='normal',lead=.34,purge=true}={}) {
  const events=[];
  for(let i=0; i<120*95; i++){
    if(end(d))return events;
    const input=laneInput(d,wrongAt,lead);
    if(!jump)input.jump=false;
    if(!steer)input.side=0;
    if(!purge)input.shift=false;
    const e=stepDuct(d,input,dt,difficulty);
    if(e)events.push(e);
    assert.ok(Number.isFinite(d.x+d.y+d.gap+d.distance));
  }
  assert.fail('timed out at '+d.distance+' / '+d.mode);
}

test('one route per save, balanced, never three turns the same way',()=>{
  const ids=new Set();
  for(let seed=0;seed<512;seed++){
    const route=ductRoute(seed);
    assert.equal(route.reduce((v,n)=>v+n,0),0);
    assert.doesNotMatch(route.map(n=>n>0?1:0).join(''),/000|111/);
    ids.add(route.join(''));
  }
  assert.ok(ids.size>=20);
});

for(const difficulty of ['easy','normal','hard'])test(difficulty+' lanes and grates are survivable with a range of take-off times',()=>{
  for(const lead of [.195,.345,.54])for(const seed of [0,3123,0xffffffff]){
    const d=newDuct({seed,mark:0});
    const events=until(d,s=>s.mode==='clear',{difficulty,lead,purge:false});
    assert.equal(events.filter(e=>e==='death').length,0);
    assert.equal(events.filter(e=>e==='save').length,7);
    assert.equal(d.jumps,DUCT_PIPES.length);
    assert.equal(d.distance,DUCT_LENGTH);
    assert.equal(d.missed,0);
    assert.ok(d.runTime>40 && d.runTime<68);
  }
});

test('all eight dark bores catch once, black out before the lunge, then retry the same fork',()=>{
  for(let mark=0;mark<DUCT_FORKS.length;mark++){
    const d=newDuct({seed:349572,mark});
    const events=until(d,s=>s.mode==='capture',{wrongAt:mark});
    assert.deepEqual(events,['death']);
    assert.equal(d.failed,'blind');
    assert.equal(ductFade(d),1);
    assert.equal(d.mark,mark);
    assert.deepEqual(until(d,s=>s.age>.93),[]);
    assert.ok(ductActor(d).ahead<1.1 && ductFade(d)===0);
    assert.deepEqual(until(d,s=>s.mode==='ready'),[]);
    assert.equal(d.attempts,1);
    assert.equal(d.next,mark);
    const restored=newDuct(ductSave(d));
    assert.deepEqual(restored.route,d.route);
    assert.equal(restored.distance,d.distance);
    until(d,s=>s.mode==='clear');
    assert.equal(d.attempts,1);
  }
});

test('blind running hits the divider, missed pipes cost the lead, phase reversal buys space',()=>{
  const a=newDuct();
  until(a,d=>d.mode==='capture',{steer:false});
  assert.equal(a.failed,'divider');
  const b=newDuct();
  until(b,d=>d.mode==='capture',{jump:false,purge:false});
  assert.equal(b.failed,'caught');
  const c=newDuct();
  until(c,d=>d.stumble>0,{jump:false});
  const gap=c.gap;
  stepDuct(c,{shift:true},dt);
  assert.ok(c.night && c.gap>gap+2 && c.cool>0);
  for(let i=0;i<45;i++)stepDuct(c,{},dt);
  stepDuct(c,{shift:true},dt);
  assert.ok(!c.night && c.gap<gap+2.4,'no repeated knockback inside the pressure cycle');
});

test('ambush descends across the blind lane and the exit lifts it clear',()=>{
  const d=newDuct({seed:57,mark:4});
  until(d,s=>s.distance>DUCT_FORKS[4]-7);
  const p=ductActor(d);
  assert.ok(p.ahead>0 && p.rise<1 && Math.sign(p.x)===-d.route[4]);
  until(d,s=>s.mode==='release'&&s.age>1.06);
  assert.ok(ductActor(d).rise<.1);
  until(d,s=>s.age>3.5);
  assert.ok(ductActor(d).rise>4.9);
});

test('malformed checkpoints, early-floor injections and completed saves cannot activate the chase',()=>{
  for(const value of [true,{},null,{mark:8,seed:1},{mark:-1,seed:0},{mark:4,seed:-3},{mark:.1,seed:8},{seed:2**32,mark:1}])assert.equal(readDuct(value),null);
  const duct={seed:12,mark:4};
  assert.ok(!new Simulation3D({progress:{schema:1,chapter:2,duct}}).duct);
  assert.ok(!new Simulation(normalizeSave({...freshSave(),duct})).duct);
  assert.ok(!new Simulation(normalizeSave({...freshSave(),floor:2,sector:5,chapterProgress:[[],[],[true,true,true]],finished:true,duct})).duct);
});

test('a fork saved during the campaign survives a reload, both versions keep the correct ending',()=>{
  const duct={seed:12,mark:3,night:true};
  const work=Object.fromEntries(LEVELS.map((l,i)=>[i,decodeLevel(l).stations.map(t=>t.key)]));
  const a=new Simulation3D({progress:{schema:1,chapter:2,work,duct}});
  const b=new Simulation(normalizeSave({...freshSave(),floor:2,sector:5,duct,chapterProgress:[[],[],[true,true,true]]}));
  for(const sim of [a,b]){
    sim.mode='playing';
    assert.ok(sim.duct && sim.night && sim.duct.mark===3);
    for(let i=0;i<2200 && sim.duct.mark<4;i++)sim.step(laneInput(sim.duct));
    assert.equal(sim.duct.mark,4);
    const restored=sim===a?new Simulation3D({progress:sim.saveData()}):new Simulation(normalizeSave(sim.persist()));
    assert.equal(restored.duct.mark,4);
    assert.equal(restored.duct.mode,'ready');
    assert.deepEqual(restored.duct.route,sim.duct.route);
    restored.mode='playing';
    walkDuct(restored);
    assert.equal(restored.ending,'normal');
    assert.ok(!restored.progress.duct);
    if(sim===a)assert.equal(restored.mode,'won');
    else assert.equal(restored.scene.id,'ending-normal');
  }
});

test('a tap at the start selects a side through the vault and can be corrected',()=>{
  for(const early of [true,false]){
    const d=newDuct();
    until(d,s=>s.mode==='ready');
    stepDuct(d,{side:d.route[0]*(early?1:-1)},dt,'hard');
    for(let n=0;n<120*7&&!d.passed;n++){
      const steer=!early&&d.distance>=19?d.route[0]:0;
      stepDuct(d,{side:steer},dt,'hard');
    }
    assert.equal(d.passed,1);
    assert.equal(d.locked,d.route[0]);
    assert.equal(d.attempts,0);
  }
});

test('an incoming save does not swallow a simultaneous leap and phase change',()=>{
  const d=newDuct({seed:43,mark:0});
  until(d,s=>s.mode==='run'&&s.distance>=DUCT_FORKS[1]-18-.5);
  const before=d.night;
  for(let i=0;i<12 && d.distance+d.speed*dt<DUCT_FORKS[1]-18-.0001;i++) stepDuct(d,{},dt);
  assert.equal(stepDuct(d,{jump:true,shift:true},dt),'save');
  assert.equal(d.mark,1);
  assert.ok(d.y>0 && d.night!==before);
  assert.equal(d.cues[(d.tick-1)%4],'jump');
  assert.equal(d.cues[(d.tick-2)%4],'purge');
});

test('the spider runs around the divider and stays above the sealed door after practice',()=>{
  const d=newDuct({seed:91,mark:0},false,true);
  until(d,s=>s.distance>DUCT_FORKS[0]+17.5);
  const p=ductActor(d);
  assert.ok(p.x*d.route[0]>2.28);
  assert.ok(Math.abs(d.x)<.25);
  until(d,s=>s.mode==='clear');
  assert.ok(ductActor(d).rise>5);
});

test('all 34 routes clear on hard with a single late tap at each fork and no fan boost',()=>{
  const routes=new Set();
  for(let seed=0;seed<512;seed++){
    const d=newDuct({seed,mark:0});
    const path=d.route.join(',');
    if(routes.has(path))continue;
    routes.add(path);
    let taps=0;
    for(let n=0;n<120*68 && d.mode!=='clear';n++){
      const input=laneInput(d);
      const pick=taps===d.next && DUCT_FORKS[d.next]-d.distance<4;
      input.side=pick?d.route[taps++]:0;
      input.shift=false;
      const result=stepDuct(d,input,dt,'hard');
      assert.notEqual(result,'death',path);
    }
    assert.equal(d.mode,'clear',path);
    assert.equal(taps,8);
    assert.equal(d.missed,0);
    assert.equal(d.jumps,12);
  }
  assert.equal(routes.size,34);
});

test('holding a wrong key through a lunge waits for release, then accepts a new direction',()=>{
  const d=newDuct({seed:12,mark:5});
  until(d,s=>s.mode==='capture',{wrongAt:5});
  const wrong={side:-d.route[5]};
  for(let n=0;n<420;n++)stepDuct(d,wrong,dt);
  assert.equal(d.attempts,1);
  assert.equal(d.mode,'ready');
  assert.equal(d.distance,DUCT_FORKS[5]-18);
  stepDuct(d,{},dt);
  stepDuct(d,{side:d.route[5]},dt);
  for(let n=0;n<120*3;n++)stepDuct(d,{},dt);
  assert.equal(d.passed,6);
  assert.equal(d.attempts,1);
});

test('rear glance goes round the near shoulder and the closing lens settles without a snap',()=>{
  for(const sign of [-1,1]){
    const d=newDuct({seed:22,mark:7});
    until(d,s=>s.distance>386);
    ductLook(d,sign*2.81,-.6);
    let last=ductBearing(d);
    for(let n=0;n<240 && d.mode==='run';n++){
      stepDuct(d,{quiet:n<35},dt);
      const b=ductBearing(d);
      assert.ok(Number.isFinite(b.pan+b.pitch));
      assert.ok(b.pan*sign>=0 && Math.abs(last.pan-b.pan)<.09 && Math.abs(last.pitch-b.pitch)<.06);
      if(n===33)assert.equal(Math.abs(b.pan),Math.PI);
      last=b;
    }
    assert.equal(d.mode,'release');
    assert.deepEqual(last,{pan:0,pitch:0});
  }
});

test('roof preparation does not save a visit or freeze the clock at the wrong phase',()=>{
  const work=Object.fromEntries(LEVELS.map((l,i)=>[i,decodeLevel(l).stations.map(t=>t.key)]));
  const sim=new Simulation3D({progress:{schema:1,chapter:2,work}});
  const d=sim.nextDuct;
  assert.ok(d);
  assert.ok(!sim.duct && !sim.saveData().duct && !sim.saveData().nextDuct);
  assert.ok(sim.togglePhase());
  sim.enterDuct();
  assert.equal(sim.duct,d);
  assert.equal(sim.nextDuct,null);
  assert.equal(d.age,0);
  assert.equal(d.distance,0);
  assert.equal(d.night,true);
  assert.equal(d.mix,1);
  assert.deepEqual(sim.saveData().duct,{seed:d.seed,mark:0,night:true});
  const resumed=new Simulation3D({progress:sim.saveData()});
  assert.equal(resumed.nextDuct,null);
  assert.deepEqual(resumed.duct.route,d.route);
  assert.equal(resumed.duct.night,d.night);
  sim.reset();
  assert.ok(!sim.duct && !sim.nextDuct && !sim.saveData().duct);
});

// Poll input every 50 ms, independently of the shared 120 Hz physics step.
// Two checkpoints put a pipe only three metres from the restart position.
test('every fork restart clears at 20 Hz input on either phase and all three difficulties',()=>{
  const routes=new Map();
  for(let seed=0;seed<512;seed++)routes.set(ductRoute(seed).join(''),seed);
  let attempts=0;
  for(const seed of routes.values())for(const mark of DUCT_FORKS.keys()){
    for(const night of [false,true])for(const difficulty of ['easy','normal','hard']){
      const d=newDuct({seed,mark,night});
      const took=DUCT_PIPES.filter(p=>p<d.distance).length;
      const info=JSON.stringify({seed,mark,night,difficulty});
      assert.equal(d.night,night);
      for(let frame=0;frame<20*80 && d.mode!=='clear';frame++){
        const input=laneInput(d);
        input.shift=false;
        for(let tick=0;tick<6;tick++){
          if(stepDuct(d,input,dt,difficulty)==='death')assert.fail(info+' at '+d.distance);
          input.jump=input.interact=false;
        }
      }
      assert.equal(d.mode,'clear',info);
      assert.equal(d.passed,8,info);
      assert.equal(d.missed,0,info);
      assert.equal(d.jumps,DUCT_PIPES.length-took,info);
      attempts++;
    }
  }
  assert.equal(attempts,1632);
});
