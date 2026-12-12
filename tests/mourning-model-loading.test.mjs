import assert from 'node:assert/strict';
import test from 'node:test';
import { registerHooks } from 'node:module';
import { readFile } from 'node:fs/promises';

registerHooks({ resolve(specifier, context, next) {
  if (specifier === 'three') return { url: new URL('../dist/3d/vendor/three.module.js', import.meta.url).href, shortCircuit: true };
  return next(specifier, context);
} });

// Real shipped nurse topology, rig and LODs. Only browser-decoded images are
// removed for Node; actor assembly and all skeletal transformations are real.
async function geometryFixture() {
  const bytes=await readFile(new URL('../dist/3d/assets/creature/archive-nurse-rounds.glb',import.meta.url));
  const length=bytes.readUInt32LE(12),json=JSON.parse(bytes.subarray(20,20+length));
  json.images=[];json.textures=[];
  json.materials=json.materials.map(m=>({name:m.name}));
  const text=Buffer.from(JSON.stringify(json)),chunk=Buffer.alloc(Math.ceil(text.length/4)*4,32);text.copy(chunk);
  const binary=bytes.subarray(20+length),result=Buffer.alloc(20+chunk.length+binary.length);
  result.writeUInt32LE(0x46546c67,0);result.writeUInt32LE(2,4);result.writeUInt32LE(result.length,8);
  result.writeUInt32LE(chunk.length,12);result.writeUInt32LE(0x4e4f534a,16);chunk.copy(result,20);binary.copy(result,20+chunk.length);
  return result;
}
const fixture=await geometryFixture();
const {Group,Vector3}=await import('three');
let instance=0;
const fresh=()=>import(`../dist/3d/mourning-figure.js?loading-test=${++instance}`);
async function bounded(promise){let timer;try{return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Bounded nurse readiness timeout')),5000);})]);}finally{clearTimeout(timer);}}
function fetchModels(t,intercept=async()=>{}) {
  let calls=0;
  t.mock.method(globalThis,'fetch',async(request,options)=>{
    const url=typeof request==='string'?request:request.url;
    assert.ok(url.endsWith('/archive-nurse-rounds.glb'),'only the requested nurse is loaded');
    await intercept(++calls,options);return new Response(fixture);
  });
  return ()=>calls;
}
const actor=(m,crimson)=>m.createMourningFigure(new Group(),1,1,null,crimson);
const pose=(m,a,more={})=>m.poseMourningFigure(a,{time:1,gaze:0,watching:false,charging:false,attack:0,reduced:false,
  travel:.01,moving:true,dt:1/60,surface:null,surfaceWeight:1,surfaceContact:null,...more});

test('both encounter nurses share one source fetch but own independent skeletons and material states',async t=>{
  const calls=fetchModels(t),m=await fresh(),office=actor(m,false),red=actor(m,true);
  assert.deepEqual(await bounded(Promise.all([office.ready,red.ready])),[true,true]);
  assert.equal(calls(),1);assert.ok(office.nurse&&red.nurse);
  assert.equal(office.body.group.children.length,1);assert.equal(red.body.group.children.length,1);
  assert.notEqual(office.pose.head.object,red.pose.head.object);
  assert.equal(m.isMourningFigureReady(false),true);assert.equal(m.isMourningFigureReady(true),true);
  assert.ok(red.pose.arms.every(arm=>arm.fingers.length>=12),'the new red nurse has articulated fingers');
});

test('a cold-start nurse network failure retries the shared source only once',async t=>{
  const calls=fetchModels(t,attempt=>{if(attempt===1)throw TypeError('Injected offline transfer');});
  const m=await fresh(),office=actor(m,false),red=actor(m,true);
  assert.deepEqual(await bounded(Promise.all([office.ready,red.ready])),[true,true]);
  assert.equal(calls(),2);assert.equal(m.mourningFigureLoadState(false).attempts,2);
});

test('permanent shared-source failure blocks both invisible nurses and explicit retry recovers both original actors',async t=>{
  let online=false;
  const calls=fetchModels(t,()=>{if(!online)throw TypeError('Injected repeated network failure');});
  t.mock.method(console,'warn',()=>{});
  const m=await fresh(),office=actor(m,false),red=actor(m,true);
  assert.deepEqual(await bounded(Promise.all([office.ready,red.ready])),[false,false]);
  assert.equal(calls(),2);assert.equal(red.pose,undefined);assert.equal(office.pose,undefined);
  for(let i=0;i<4;i++)assert.equal(await m.preloadMourningFigure(undefined,true),false);
  assert.equal(calls(),2,'background requests do not restart the retry budget');
  online=true;assert.equal(await m.retryMourningFigure(true),true);
  assert.deepEqual(await Promise.all([office.ready,red.ready]),[true,true]);
  assert.ok(office.group.userData.authoredCreature&&red.group.userData.authoredCreature);
  assert.equal(calls(),3);
});

test('a paused optional warmup never delays nurse availability or assembly',async t=>{
  const calls=fetchModels(t),m=await fresh();let warm=false;
  const preload=m.preloadMourningFigure(()=>{warm=true;return new Promise(()=>{});},false);
  const office=actor(m,false);
  assert.equal(await bounded(preload),true);assert.equal(await bounded(office.ready),true);
  assert.equal(warm,true);assert.equal(calls(),1);
});

test('HTTP errors and corrupt nurse bytes fail explicitly after two attempts',async t=>{
  let calls=0;t.mock.method(globalThis,'fetch',async()=>++calls===1?new Response('unavailable',{status:503}):new Response('not a GLB'));
  t.mock.method(console,'warn',()=>{});const m=await fresh(),a=actor(m,false);
  assert.equal(await bounded(a.ready),false);assert.equal(calls,2);assert.equal(a.pose,undefined);
  assert.equal(m.mourningFigureLoadState(false).status,'error');
});

test('a stalled nurse transfer aborts before the single retry',async t=>{
  const set=globalThis.setTimeout;
  t.mock.method(globalThis,'setTimeout',(callback,ms,...args)=>set(callback,ms===30000?10:ms,...args));
  let aborted=0;
  const calls=fetchModels(t,(attempt,options)=>{if(attempt===1)return new Promise((_,reject)=>options.signal.addEventListener('abort',()=>{aborted++;reject(Error('aborted fixture'));},{once:true}));});
  const m=await fresh(),a=actor(m,false);assert.equal(await bounded(a.ready),true);assert.equal(aborted,1);assert.equal(calls(),2);
});

test('detailed and distance nurse skins switch together without losing the visible actor or contact detail',async t=>{
  fetchModels(t);const m=await fresh(),a=actor(m,true);await a.ready;
  const count=level=>a.lodParts.filter(mesh=>mesh.visible&&mesh.userData.nurseLod===level).length;
  assert.ok(count(0)>0);assert.equal(count(1),0);
  const tris=()=>a.lodParts.filter(mesh=>mesh.visible).reduce((n,mesh)=>n+mesh.geometry.index.count/3,0);
  const near=tris();assert.ok(near<250000,'rounds cut preserves the close silhouette without all original shell triangles');
  assert.ok(a.lodParts.some(mesh=>mesh.visible&&mesh.material.name==='Shift | Hardware'&&mesh.isSkinnedMesh),'near watch and shoe hardware uses the actor skeleton');
  m.setMourningDetail(a,20);assert.equal(count(0),0);assert.ok(count(1)>0);
  assert.ok(tris()<near*.24,'far cut is a separate reduced skin, not a name change');
  m.setMourningDetail(a,9);assert.ok(count(1)>0,'hysteresis prevents shimmer at the boundary');
  m.setMourningDetail(a,20,true);assert.ok(count(0)>0,'capture always receives close detail');
  assert.equal(count(1),0);
});

test('the calibrated nurse poses stay finite through rush, capture, wall and ceiling transitions and freeze when watched',async t=>{
  fetchModels(t);const m=await fresh(),a=actor(m,true);await a.ready;
  assert.ok(a.pose.head.frame&&a.pose.arms[0].shoulder.frame,'uses nurse-calibrated body-space axes');
  for(const surface of [null,'wall','ceiling','drop',null]) {
    a.group.position.set(0,surface==='ceiling'?3.13:surface==='wall'?1.8:0,0);
    for(let i=0;i<35;i++)pose(m,a,{time:i/60,charging:true,surface,
      surfaceContact:surface==='wall'?{normal:[0,0,1],offset:-.4}:surface==='ceiling'?{normal:[0,-1,0],offset:-3.265}:null});
    a.group.updateMatrixWorld(true);
    a.pose.figure.traverse(node=>{assert.ok([...node.position,...node.quaternion].every(Number.isFinite));});
  }
  pose(m,a,{charging:false,watching:true});
  const before=[];a.pose.figure.traverse(node=>{if(node.isBone)before.push(node.quaternion.toArray());});
  for(let i=0;i<30;i++)pose(m,a,{time:5+i/60,charging:false,watching:true});
  const after=[];a.pose.figure.traverse(node=>{if(node.isBone)after.push(node.quaternion.toArray());});
  assert.deepEqual(after,before,'inverse-gaze freeze preserves the full observed skeleton');
  assert.ok(a.pose.figure.getWorldPosition(new Vector3()).length()<10);
});
