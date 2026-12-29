import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {Simulation3D,STEP} from '../dist/3d/simulation.js';
import {BACKROOMS_TRACK as track,TURN_GUIDES,chaseBlocked} from '../dist/3d/backrooms-track.js';
import {FOLDS,foldAt,deckGravity,makeSpine} from '../dist/3d/transfer-fold.js';
const vendor=new URL('../dist/3d/vendor/three.module.js',import.meta.url).href;
const hook=registerHooks({resolve(spec,ctx,next){return spec==='three'?{url:vendor,shortCircuit:true}:next(spec,ctx);}});
const T=await import('three');
const {transferSpace}=await import('../dist/3d/transfer-space.js');
const {mountTransferSecrets}=await import('../dist/3d/transfer-secrets.js');
hook.deregister();
const {length,startZ,centerX}=track;
const rolls=FOLDS.filter(f=>foldAt(f.centre).roll);
function atBridge(centre){
  const sim=new Simulation3D({progress:{schema:1,chapter:1,backrooms:true}});
  const d=centre*length;
  const bridge=track.obstacles.find(p=>p.kind==='bridge'&&p.at<d&&p.at+p.length>d);
  sim.mode='playing';sim.z=startZ-d;sim.night=bridge.phase==='night';sim.step();
  assert.ok(sim.grounded && sim.chase.gravity.y>17.6);
  return sim;
}

test('the rendered cross section and world gravity agree through both directions of roll',()=>{
  const space=transferSpace(track),spine=makeSpine(length);
  // Observe from the straight approach so even the first bend is beyond
  // the lens stabilization zone. Test the near field separately below.
  space.update(startZ+spine.pad,false);
  let last=spine.sample(0);
  for(let d=.125;d<length;d+=.125){
    const f=spine.sample(d),g=deckGravity(foldAt(d/length));
    assert.ok(Math.abs(f.bank-last.bank)<.04 && Math.abs(f.heading-last.heading)<.01);
    assert.ok(Math.abs(Math.hypot(f.x-last.x,f.z-last.z)-.125)<.0001);
    const point=y=>space.place(new T.Vector3(centerX,y,startZ-d));
    const down=point(0).sub(point(1));
    assert.ok(down.multiplyScalar(18).distanceTo(new T.Vector3(g.x,g.y,g.z))<.012);
    last=f;
  }
  assert.deepEqual(rolls.map(f=>Math.sign(foldAt(f.centre).roll)),[-1,1,-1]);
  space.update(startZ,true);
  const z=startZ-rolls[0].centre*length;
  const foot=space.place(new T.Vector3(centerX,0,z));
  assert.ok(Math.abs(foot.y)<.001 && Math.abs(foot.x-centerX)>10,'reduced motion retains the actual bend');
  space.dispose();
});

test('inverted bridges: launch down in world space, short release, land and fall up on phase loss',()=>{
  for(const {centre} of rolls){
    const sim=atBridge(centre),space=transferSpace(track);
    space.update(startZ,false);
    const worldY=()=>space.place(new T.Vector3(sim.x,sim.y,sim.z)).y;
    const deck=worldY();
    for(const short of [false,true]){
      sim.step({jump:true});
      assert.ok(!sim.grounded && sim.vy>5 && worldY()<deck);
      let min=worldY();
      for(let n=0;n<90&&!sim.grounded;n++){
        sim.step({release:short&&n===0});min=Math.min(min,worldY());
      }
      assert.ok(short ? deck-min<.25 : deck-min>.84);
      assert.ok(sim.grounded && sim.vy===0 && Math.abs(worldY()-deck)<1e-6);
    }
    sim.night=!sim.night;sim.step();
    assert.ok(!sim.grounded && worldY()>deck);
    for(let i=0;i<80&&sim.life==='alive';i++)sim.step();
    assert.equal(sim.deathCause,'fall');
    space.dispose();
  }
});

test('gravity turns during flight, not only upon landing, independent of camera settings',()=>{
  for(const reduced of [false,true]){
    const sim=atBridge(rolls[0].centre);
    sim.reduceMotion=reduced;
    // Test a running takeoff, not a standing jump with limited air control.
    sim.vz=-track.speed;
    const initial=sim.chase.gravity;
    sim.step({jump:true,forward:1});
    for(let i=1;i<48;i++)sim.step({forward:1});
    assert.ok(!sim.grounded && sim.chase.gravity.y<initial.y-2);
    assert.ok(Math.abs(sim.vy-(5.7-48*STEP*18))<1e-8);
    sim.mode='paused';const height=sim.y;sim.step();assert.equal(sim.y,height);
    sim.mode='playing';for(let i=0;i<40;i++)sim.step({forward:1});
    assert.ok(sim.grounded && sim.y===0);
  }
});

test('the landing zone stays within eleven degrees of the player deck throughout each helix',()=>{
  const space=transferSpace(track);
  for(const {centre} of rolls){
    for(let i=-22;i<=22;i++){
      const z=startZ-centre*length-i;
      space.update(z,false);
      for(let d=0;d<=5;d+=.25){
        // Measure screen crossfall, not the change of heading up the road.
        const point=x=>space.place(new T.Vector3(x,0,z-d));
        const across=point(centerX+1).sub(point(centerX));
        assert.ok(Math.abs(Math.atan2(across.y,across.x))<=11*Math.PI/180);
      }
    }
  }
  space.dispose();
});

test('the six narrowing bends block the metal guide but leave the indicated lane open',()=>{
  assert.equal(TURN_GUIDES.length,42);
  for(const p of TURN_GUIDES){
    const z=startZ-p.at-p.length/2;
    assert.ok(chaseBlocked(centerX+(p.left+p.right)/2,z,0,.25));
    assert.ok(!chaseBlocked(centerX+p.side*2.7,z,0,.25));
  }
});

test('17 distinct kinetic exhibits stay rigid, freeze and retire with the stage',()=>{
  const stage=new T.Group(),secrets=mountTransferSecrets({stage},track),space=transferSpace(track);
  assert.equal(new Set(stage.children.map(n=>n.name)).size,17);
  for(const node of stage.children){
    const z=node.position.z;
    const show=(time,quiet)=>{secrets.update({time,z},quiet);node.updateMatrixWorld(true);return node.children.flatMap(c=>c.matrix.elements);};
    const rest=show(0,true);assert.ok(node.visible && node.children.length>1);
    assert.deepEqual(show(5,true),rest);
    const matrix=node.matrix.clone();space.update(z+3,false);space.before(stage);space.after();
    assert.ok(matrix.equals(node.matrix)&&node.matrixAutoUpdate);
  }
  secrets.dispose();space.dispose();assert.equal(stage.children.length,0);
});
