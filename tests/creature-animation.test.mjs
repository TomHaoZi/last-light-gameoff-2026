import assert from 'node:assert/strict';
import test from 'node:test';
import { registerHooks } from 'node:module';
import { readFile } from 'node:fs/promises';
import { ARCHIVE_CEILING, clerkSurfaceBasis, clerkSurfaceContact } from '../dist/3d/clerk-surfaces.js';

registerHooks({ resolve(specifier, context, next) {
  if (specifier === 'three') return { url: new URL('../dist/3d/vendor/three.module.js', import.meta.url).href, shortCircuit: true };
  return next(specifier, context);
} });

// Load the shipped bones and skin geometry. Textures are omitted only in this
// Node fixture, which has no image decoder or GPU and verifies joint motion.
globalThis.ProgressEvent ??= class { constructor(type, detail) { this.type=type; Object.assign(this, detail); } };
const originalFetch = globalThis.fetch;
globalThis.fetch = async request => {
  const url = typeof request === 'string' ? request : request.url;
  if (!url.startsWith('file:')) return originalFetch(request);
  const bytes = await readFile(new URL(url));
  const length = bytes.readUInt32LE(12);
  const json = JSON.parse(bytes.subarray(20, 20 + length));
  json.images = [];
  json.textures = [];
  json.materials = (json.materials ?? []).map(material => ({ name: material.name }));
  const text = Buffer.from(JSON.stringify(json));
  const chunk = Buffer.alloc(Math.ceil(text.length / 4) * 4, 32);
  text.copy(chunk);
  const binary = bytes.subarray(20 + length);
  const result = Buffer.alloc(20 + chunk.length + binary.length);
  result.writeUInt32LE(0x46546c67, 0);
  result.writeUInt32LE(2, 4);
  result.writeUInt32LE(result.length, 8);
  result.writeUInt32LE(chunk.length, 12);
  result.writeUInt32LE(0x4e4f534a, 16);
  chunk.copy(result, 20);
  binary.copy(result, 20 + chunk.length);
  return new Response(result);
};
const { Group, Matrix4, Vector3 } = await import('three');
const { createMourningFigure, preloadMourningFigure, poseCrimsonFigure, poseMourningFigure } = await import('../dist/3d/mourning-figure.js');
const { createCreature, preloadCreatureAsset, updateCreature } = await import('../dist/3d/creature.js');
assert.equal(await preloadMourningFigure(), true);
assert.equal(await preloadCreatureAsset(), true);
globalThis.fetch = originalFetch;

test('each shift worker keeps its own department, animated bindings and a cheaper distance cut', () => {
  for (const [theme, dept] of ['boiler','office','roof'].entries()) {
    const a=createCreature(0,theme), sample=new Vector3();
    assert.equal(a.group.userData.authoredCreature,true);
    assert.ok(a.body.arms.every(arm=>arm.fingers.length>=12));
    const meshes=()=>a.lodParts.filter(o=>o.visible);
    const names=meshes().map(o=>o.userData.name??o.name).join(' ');
    assert.ok(names.includes(`${dept[0].toUpperCase()+dept.slice(1)} shift fitting`));
    assert.equal(a.body.group.getObjectByName('uniform_'+['boiler','office','roof'][(theme+1)%3]),undefined);
    const count=()=>meshes().reduce((n,o)=>n+o.geometry.index.count/3,0);
    const step=(distance,attack=0)=>updateCreature(a,{time:.6,distance,attack,dt:1/60,moving:true,travel:.05});
    const near=count();step(18);const far=count();
    assert.ok(far>0&&far<near*.6,`${dept}: near=${near}, far=${far}`);
    step(9);assert.equal(count(),far);step(18,.8);assert.equal(count(),near);
    a.body.group.updateMatrixWorld(true);
    for(const o of a.lodParts){
      assert.ok(o.isSkinnedMesh&&o.skeleton.bones.includes(a.head));
      o.getVertexPosition(0,sample);
      assert.ok(sample.toArray().every(Number.isFinite)&&sample.length()<3,`${dept}: ${o.name}`);
    }
  }
});

function actor() { return createMourningFigure(new Group(), 1, 1, null, true); }
function pose(figure, time, overrides = {}) {
  poseCrimsonFigure(figure, { time, dt: 1/60, gaze: 0, watching: false, charging: true,
    attack: 0, reduced: false, travel: .10, moving: true, ...overrides });
}
function joints(figure) {
  const values=[];
  figure.pose.figure.traverse(object => { if (object.isBone) values.push(...object.quaternion.toArray()); });
  return values;
}

test('observing the Red Clerk freezes every joint and releasing gaze resumes smoothly', () => {
  const figure=actor();
  for(let i=0;i<60;i++)pose(figure,i/60);
  pose(figure,1,{watching:true,charging:false,moving:false,travel:0});
  const frozen=joints(figure);
  for(let i=0;i<180;i++)pose(figure,1+i/60,{watching:true,charging:false,moving:false,travel:0});
  assert.deepEqual(joints(figure),frozen);
  pose(figure,4,{dt:1/144,travel:6/144});
  const continued=joints(figure);
  assert.ok(continued.some((value,i)=>value!==frozen[i]));
  assert.ok(continued.every((value,i)=>Math.abs(value-frozen[i])<.08));
});

test('a zero-duration redraw does not advance gait, body or skeleton', () => {
  const figure=actor();
  pose(figure,1);
  const before=joints(figure);
  const gait=figure.crimsonMotion.gait;
  for(let i=0;i<20;i++)pose(figure,1,{dt:0,travel:0});
  assert.equal(figure.crimsonMotion.gait,gait);
  assert.deepEqual(joints(figure),before);
});

test('the shipped rig maintains the same gait and bounded pose across render rates', () => {
  const results=[30,60,144].map(rate=>{
    const figure=actor();
    for(let frame=1;frame<=rate*2;frame++)pose(figure,frame/rate,{dt:1/rate,travel:4/rate});
    return {gait:figure.crimsonMotion.gait,joints:joints(figure)};
  });
  const reference=results.at(-1);
  for(const result of results) {
    assert.ok(Math.abs(result.gait-reference.gait)<1e-8);
    assert.ok(result.joints.every((value,index)=>Math.abs(value-reference.joints[index])<.15));
  }
});

test('drop orientation stays orthonormal and continuous through the halfway inversion', () => {
  for(const facing of [0,Math.PI/2,Math.PI,-Math.PI/2,.72]) {
    let prior=null;
    for(let step=0;step<=240;step++) {
      const frame=clerkSurfaceBasis({facing,climb:{surface:'drop',angle:Math.PI*(1-step/240),normal:[1,0]}});
      for(const direction of Object.values(frame))assert.ok(Math.abs(Math.hypot(...direction)-1)<1e-6);
      if(prior) for(const key of ['up','forward','right']) {
        assert.ok(frame[key].reduce((total,value,i)=>total+value*prior[key][i],0)>.995);
      }
      prior=frame;
    }
  }
});

test('corner contacts continuously rotate from wall to ceiling instead of switching planes', () => {
  const ghost={climb:{surface:'corner',angle:Math.PI/2,normal:[1,0],anchor:{x:2,z:0}}};
  let previous=clerkSurfaceContact(ghost);
  for(let i=1;i<=120;i++) {
    ghost.climb.angle=Math.PI/2+i*Math.PI/240;
    const contact=clerkSurfaceContact(ghost);
    assert.ok(Math.abs(Math.hypot(...contact.normal)-1)<1e-7);
    assert.ok(Math.hypot(...contact.normal.map((value,index)=>value-previous.normal[index]))<.014);
    previous=contact;
  }
  assert.ok(Math.abs(previous.offset+ARCHIVE_CEILING)<1e-7);
});

test('shipped crawl rig places hands close to the ceiling contact plane', () => {
  const figure=actor();
  const ghost={facing:0,climb:{surface:'ceiling',angle:Math.PI,normal:[1,0]}};
  const basis=clerkSurfaceBasis(ghost);
  const matrix=new Matrix4().makeBasis(...['right','up','forward'].map(key=>new Vector3(...basis[key])));
  figure.group.quaternion.setFromRotationMatrix(matrix);
  figure.group.position.y=3.13;
  const contact=clerkSurfaceContact(ghost);
  for(let i=0;i<180;i++)pose(figure,i/60,{surface:'ceiling',surfaceWeight:1,surfaceContact:contact,travel:0,moving:false});
  const gaps=figure.pose.arms.map(arm=>ARCHIVE_CEILING-arm.wrist.object.getWorldPosition(new Vector3()).y);
  const nearPlane=[];
  figure.pose.figure.traverse(node=>{if(node.isBone)nearPlane.push([node.name,node.getWorldPosition(new Vector3()).y]);});
  assert.ok(gaps.every(gap=>gap>=0 && gap<.15),JSON.stringify({gaps,body:figure.body.group.position.toArray(),nearPlane:nearPlane.sort((a,b)=>b[1]-a[1]).slice(0,12)}));
});

test('Office nurse flattens along wall and ceiling instead of hanging perpendicular to the plane',()=>{
 for(const surface of ['wall','ceiling']){
  const figure=createMourningFigure(new Group(),1,1,null,false);
  const ghost={facing:0,climb:{surface,angle:surface==='wall'?Math.PI/2:Math.PI,normal:[0,1],anchor:{x:0,z:0}}};
  const basis=clerkSurfaceBasis(ghost);
  figure.group.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(...['right','up','forward'].map(k=>new Vector3(...basis[k]))));
  figure.group.position.set(0,surface==='ceiling'?3.13:1.2,surface==='wall'?.32:0);
  const contact=surface==='ceiling'?{normal:[0,-1,0],offset:-3.265}:{normal:[0,0,1],offset:0};
  for(let i=0;i<180;i++)poseMourningFigure(figure,{time:i/60,dt:1/60,gaze:0,watching:false,charging:false,attack:0,reduced:false,travel:0,moving:false,surface,surfaceWeight:1,surfaceContact:contact});
  assert.ok(Math.abs(figure.body.group.rotation.x-Math.PI/2)<.01,'torso aligns with the plane');
  const head=figure.pose.head.object.getWorldPosition(new Vector3());
  const depth=new Vector3(...contact.normal).dot(head)-contact.offset;
  assert.ok(depth>.05&&depth<.65,`${surface}: head is not hanging a body length off the plane: ${depth}`);
  const hands=figure.pose.arms.map(a=>new Vector3(...contact.normal).dot(a.wrist.object.getWorldPosition(new Vector3()))-contact.offset);
  assert.ok(hands.every(gap=>gap>=.03&&gap<.25),surface+JSON.stringify(hands));
 }
});
