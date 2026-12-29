import test from 'node:test';
import assert from 'node:assert/strict';
import {Simulation3D,STEP} from '../dist/3d/simulation.js';
import {TILE} from '../dist/3d/levels.js';
import {crimsonOnScreen} from '../dist/3d/crimson-gaze.js';
import {tracePose} from '../dist/3d/room-echoes.js';
import {observeThresholds,liftGap} from '../dist/classic-thresholds.js';
import {buildSector} from '../dist/world.js';
import {CHAPTERS} from '../dist/chapters.js';

function fixture(index){
  const s=new Simulation3D();s.load(Math.min(1,index),false,index===2);
  s.mode='playing';s.ghosts=[];s.shield=999;s.drain();return s;
}
const tick=(s,seconds,input={})=>{for(let i=0;i<seconds/STEP;i++)s.step(input);};

test('43 reachable worktops have different bilingual traces and real rear collision, never evidence',()=>{
  const en=new Set(),zh=new Set(),types=new Set();
  for(const index of [0,1,2]){
    const s=fixture(index);
    for(const room of s.map.rooms){
      const {x,z,dx,dz,station}=room.fit;
      Object.assign(s,{x:x+dx*1.72,z:z+dz*1.72,yaw:Math.atan2(-dx,dz)});
      assert.equal(s.map.at(s.x,s.z)?.room,room.id);
      assert.equal(s.blocks(s.x,s.z),false);
      assert.ok(s.blocks(station.x,station.z));
      assert.equal(s.getInteraction()?.type,'trace',room.title[0]);
      s.drain();s.step({interact:true});const story=s.drain().find(e=>e.type==='story');
      assert.equal(story.room,room.id);
      assert.match(story.pair[1],/\p{Script=Han}/u);assert.match(story.pair[0],/[a-z]/);
      en.add(story.pair[0]);zh.add(story.pair[1]);types.add(room.prop);
    }
    assert.deepEqual(s.progress.evidence,[]);
  }
  assert.deepEqual([en.size,zh.size,types.size],[43,43,8]);
});

test('ten hidden rooms: walk through outer door to release the catch, visit, walk back, manually close and keep it closed',()=>{
  let count=0;
  for(const index of [0,1,2])for(const secret of fixture(index).map.rooms.filter(r=>r.secret)){
    const s=fixture(index),leaf=id=>s.sceneDoors.find(d=>d.id===id);
    const outer=leaf(secret.parent),inner=leaf(secret.id),{dx,dz}=outer;
    Object.assign(s,{x:outer.x+dx*.71,z:outer.z+dz*.71,yaw:Math.atan2(-dx,dz)});
    const move=(dir,done)=>{for(let i=0;i<8/STEP&&!done();i++)s.step({forward:dir});assert.ok(done(),secret.title[0]);};
    const d=()=>dx*(s.x-inner.x)+dz*(s.z-inner.z);
    assert.equal(s.getInteraction()?.id,outer.id);s.step({interact:true});tick(s,1.6);
    assert.equal(inner.open,false);
    move(1,()=>d() < -2);tick(s,.32);
    assert.equal(s.insideRoom,inner.id);assert.equal(inner.open,true);
    const events=s.drain();assert.equal(events.filter(e=>e.name==='room-trace').length,1);
    move(-1,()=>d()>.6);tick(s,.25);
    assert.equal(s.getInteraction()?.id,inner.id);s.step({interact:true});tick(s,1.6);
    assert.equal(inner.progress,0);
    move(-1,()=>s.insideRoom===undefined);tick(s,.25);
    move(1,()=>s.map.at(s.x,s.z)?.v===1);tick(s,1);
    assert.equal(inner.open,false);assert.equal(s.life,'alive');count++;
  }
  assert.equal(count,10);
});

test('closed wood and solid lintels break Red Clerk gaze',()=>{
  const s=fixture(2),door=s.sceneDoors.find(d=>d.room&&d.dz===1);
  Object.assign(s,{x:door.x,z:door.z+1.18,yaw:0,pitch:0});
  const ghost={x:door.x,z:door.z-1.25,y:0};
  assert.equal(crimsonOnScreen(s.map,s,ghost,TILE),false);
  door.progress=1;assert.equal(crimsonOnScreen(s.map,s,ghost,TILE),true);
  assert.equal(s.canSee({...s,y:1.2},{...ghost,y:1.5}),false);
});

test('room responses rest, sequence, settle and respect reduced motion',()=>{
  assert.equal(tracePose(-Infinity,false).lift,0);
  assert.ok(tracePose(.32,false).first>tracePose(.32,false).second);
  assert.equal(tracePose(1.2,false).lift,1);assert.equal(tracePose(4,false).lift,0);
  assert.deepEqual(tracePose(.1,true),tracePose(2,true));assert.equal(tracePose(2,true).turn,0);
});

test('Classic reveals exactly three existing neutral balconies on landing only; lift motion reverses',()=>{
  let count=0;
  CHAPTERS.forEach((list,floor)=>list.forEach((spec,i)=>{
    const world=buildSector(floor,i),s={floor,sectorData:world,platforms:world.platforms,player:{},time:1},view={};
    observeThresholds(view,s,false);const f=view.thresholds;
    if(!f.balcony)return;
    assert.equal(f.balcony.phase,null);count++;
    s.player.supportId=f.balcony.id;observeThresholds(view,s,false);assert.equal(f.reveal,-Infinity);
    s.player.grounded=true;observeThresholds(view,s,false);assert.equal(f.reveal,1);
    s.time=5;observeThresholds(view,s,false);assert.equal(f.reveal,1);
  }));
  assert.equal(count,3);
  for(const progress of [0,.1,.21,.4])assert.equal(liftGap({phase:'opening',progress})+liftGap({phase:'closing',progress}),1);
});
