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
  const skins = actor => {
    const parts = [];
    actor.body.group.traverse(object => { if (object.isSkinnedMesh) parts.push(object); });
    return parts;
  };
  const white = skins(office), crimson = skins(red);
  assert.ok(white.length > 0);
  assert.equal(white.length, crimson.length);
  for (const [i, part] of white.entries()) {
    assert.equal(part.geometry, crimson[i].geometry);
    assert.notEqual(part.material, crimson[i].material);
    assert.notEqual(part.skeleton, crimson[i].skeleton);
    assert.notEqual(part.skeleton.bones[0], crimson[i].skeleton.bones[0]);
  }
  const redTint = crimson[0].material.color.getHex();
  white[0].material.color.setHex(redTint ^ 0xffffff);
  assert.equal(crimson[0].material.color.getHex(), redTint);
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
  for(let i=0;i<4;i++)assert.equal(await m.preloadMourningFigure(),false);
  assert.equal(calls(),2,'background requests do not restart the retry budget');
  online=true;assert.equal(await m.retryMourningFigure(true),true);
  assert.deepEqual(await Promise.all([office.ready,red.ready]),[true,true]);
  assert.ok(office.group.userData.authoredCreature&&red.group.userData.authoredCreature);
  assert.equal(calls(),3);
});

test('office preload does not depend on any renderer, idle callback or spare actor', async t => {
  const calls = fetchModels(t);
  const m = await fresh();
  const preload = m.preloadMourningFigure();
  assert.equal(m.preloadMourningFigure(), preload);
  const office = actor(m, false);
  assert.equal(await bounded(preload), true);
  assert.equal(await bounded(office.ready), true);
  const archive = actor(m, true);
  assert.equal(await bounded(archive.ready), true);
  assert.ok(office.pose && archive.pose);
  assert.equal(calls(), 1);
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

test('near hair is shared geometry with private guides, pinned roots and matching shadows', async t => {
  fetchModels(t);
  const m = await fresh(), red = actor(m, true), white = actor(m, false);
  await bounded(Promise.all([red.ready, white.ready]));
  const hair = a => a.secondaryMotion.systems.find(system => system.locks);
  const first = hair(red), second = hair(white);
  assert.equal(first.mesh.geometry, second.mesh.geometry);
  assert.notEqual(first.values[1], second.values[1]);
  assert.equal(first.values.length, 48);
  assert.equal(first.counts.hairVertices, 4368);
  for (const system of red.secondaryMotion.systems) {
    const { mesh, values, locks } = system;
    if (!locks) assert.equal(values, red.secondaryMotion.folds);
    for (const pass of [mesh.material, mesh.customDepthMaterial, mesh.customDistanceMaterial]) {
      const shader = { uniforms: {}, vertexShader: '#include <project_vertex>', fragmentShader: '' };
      pass.onBeforeCompile(shader);
      assert.equal(shader.uniforms[locks ? 'guides' : 'folds'].value, values);
      assert.ok(shader.vertexShader.includes('contactPlane'));
    }
  }
  for (let i = 0; i < 25; i++) {
    red.group.position.z += .08;
    pose(m, red, { charging: true, travel: .08, time: 1 + i / 60 });
  }
  assert.ok(first.values.some(v => v.length() > .003));
  assert.ok(second.values.every(v => v.length() === 0));
  const offset = () => first.values.map(v => v.toArray());
  const frozen = offset();
  pose(m, red, { watching: true, time: 2 });
  assert.deepEqual(offset(), frozen);
  m.setMourningDetail(red, 14);
  pose(m, red, { time: 2.1 });
  assert.equal(first.active, false);
  red.group.position.z += 1.5;
  m.setMourningDetail(red, 4);
  pose(m, red, { time: 2.2 });
  assert.equal(first.active, true);
  for (const [i, delta] of first.values.entries()) {
    if (i % 4 === 0) assert.equal(delta.length(), 0, 'pinned at scalp');
    assert.ok(delta.length() < .01, 'reappearing hair starts at the current head pose');
  }
});

test('loose locks follow the same head turn under low, high and uneven refresh', async () => {
  const { createLockMotion } = await import('../dist/3d/nurse-groom.js');
  // All cadences meet at 1/6 s. Drive the same scaled head down a curved path.
  function trace(intervals) {
    const head = new Group();
    head.scale.setScalar(0.978);
    const hair = createLockMotion(head);
    let time = 0;
    function sample(dt) {
      time += dt;
      head.position.set(.14 * Math.cos(time * 5), .01 * Math.sin(time * 16), .08 * Math.sin(time * 8));
      head.rotation.set(.09 * Math.sin(time * 5), .7 * Math.sin(time * 4), .03 * Math.sin(time * 12));
      head.updateMatrixWorld();
      hair.move(dt, time === 0, false);
    }
    sample(0);
    return Array.from({length: 18}, () => {
      intervals.forEach(sample);
      return hair.values.map(v => v.clone());
    });
  }
  const fixed = hz => Array(hz / 6).fill(1 / hz);
  const reference = trace(fixed(240));
  const jitter = [1, 5, 1, 8, 5, 1, 5, 1, 8, 5].map(ticks => ticks / 240);
  const mixed = [1, 3, 5, 11, 1, 9, 18, 23, 9].map(ticks => ticks / 480);
  for (const cadence of [fixed(30), fixed(60), fixed(72), fixed(90), fixed(144), fixed(360), jitter, mixed]) {
    trace(cadence).forEach((frame, i) => frame.forEach((point, k) => {
      if (k % 4 === 0) assert.equal(point.length(), 0);
      const mm = 1000 * point.distanceTo(reference[i][k]);
      assert.ok(mm < 1.5, `guide ${k} drifted ${mm} mm at sample ${i} with intervals ${cadence}`);
    }));
  }
});

test('both Clerks catch the raised guard with staggered hands, then let go', async t => {
  fetchModels(t);
  const m = await fresh();
  const { catchGuard } = await import('../dist/3d/clerk-grip.js');
  const { clerkCaptureFrame } = await import('../dist/3d/mourning-capture.js');
  const hands = {
    camera: { position: new Vector3(0, 1.58, .89), aspect: 16/9 },
    group: new Group(), counterHand: new Group()
  };
  hands.group.position.set(.171, -.143, .03);
  hands.counterHand.position.set(-.171, -.149, .03);
  for (const red of [true, false]) for (const side of [-1, 1]) {
    const a = actor(m, red);
    await a.ready;
    for (let i = 0; i <= 57; i++) {
      const frame = clerkCaptureFrame({life: 'dying', lifeTimer: i/60, mourningCapture: {side}});
      pose(m, a, {time: .1 + i/60, capture: frame, attack: frame.reach});
      const wrists = () => a.pose.arms.map(({wrist}) => wrist.object.getWorldPosition(new Vector3()));
      const before = wrists();
      catchGuard(a, hands, frame);
      for (const [j, point] of wrists().entries()) {
        const sign = a.pose.arms[j].side;
        const moved = point.distanceTo(before[j]);
        if (i === 2) assert.equal(moved > .001, sign === side);
        if (i === 21) {
          const hand = sign > 0 ? hands.group : hands.counterHand;
          assert.ok(Math.abs(point.x - hand.position.x) < .1, 'approaches the correct wrist');
          assert.ok(Math.abs(point.y - hands.camera.position.y - hand.position.y) < .09);
          assert.ok(point.z > .39 && point.z < .56);
        }
        if (i === 57) assert.ok(moved < 1e-10, 'release restores the authored pose');
      }
    }
  }
});

test('both cuts of the head dressing move with the jaw and the suspended watch stays rigid', async t => {
  fetchModels(t);
  const m = await fresh();
  const a = actor(m, true);
  await a.ready;
  const { pin, speed, rotation } = a.secondaryMotion.watch;
  assert.equal(pin.parent.name, 'spine02');
  const samples = [];
  for (const lod of [0, 1]) {
    const cuts = a.lodParts.filter(o => o.userData.nurseLod === lod);
    let jaw = 0;
    const dial = [];
    for (const mesh of cuts) {
      const {skinIndex, skinWeight} = mesh.geometry.attributes;
      if (!skinIndex) continue;
      const bones = mesh.skeleton.bones;
      const weights = new Set(mesh.geometry.index.array);
      const isBand = /wrap|gauze/i.test(mesh.material.name);
      for (const i of weights) {
        if (isBand && bones[skinIndex.getY(i)] === a.pose.jaw.object && skinWeight.getY(i) > 0) jaw++;
        if (bones[skinIndex.getX(i)] !== pin) continue;
        assert.equal(skinWeight.getX(i), 1);
        if (mesh.material.name === 'Shift | Enamel') dial.push([mesh, i]);
      }
    }
    assert.ok(jaw > 500, 'chin follows speech at both distances');
    assert.ok(dial.length > 100, 'both watches have the enamel dial');
    const points = [dial[0], dial[Math.floor(dial.length/3)], dial.at(-1)];
    const measure = () => points.map(([mesh, i]) => {
      const v = new Vector3().fromBufferAttribute(mesh.geometry.attributes.position, i);
      return mesh.applyBoneTransform(i, v).applyMatrix4(mesh.matrixWorld);
    });
    samples.push(measure);
  }
  const angles = [], spans = [];
  for (let i = 0; i < 72; i++) {
    a.group.position.x = Math.sin(i/9)*.13;
    pose(m, a, {time: i/60, charging: true, travel: .032});
    a.group.updateMatrixWorld(true);
    const widths = samples.map(measure => {
      const [first, second, last] = measure();
      return first.distanceTo(second) + second.distanceTo(last);
    });
    if (spans.length) widths.forEach((width, lod) => assert.ok(Math.abs(width-spans[lod]) < 1e-5));
    else spans.push(...widths);
    angles.push(rotation.z);
  }
  assert.ok(Math.max(...angles)-Math.min(...angles) > .05, 'watch lags a sideways acceleration');
  const held = [...pin.quaternion, ...speed];
  pose(m, a, {time: 2, watching: true});
  assert.deepEqual([...pin.quaternion, ...speed], held, 'gaze freezes even the hinge');
});
