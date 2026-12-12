import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { registerHooks } from 'node:module';
import { sceneDoorFrame } from '../dist/3d/scene-door-presentation.js';

registerHooks({ resolve(specifier, context, next) {
  if (specifier === 'three') return { shortCircuit:true, url:new URL('../dist/3d/vendor/three.module.js',import.meta.url).href };
  return next(specifier,context);
} });
const { Group, Texture, TextureLoader, SRGBColorSpace, Vector3 } = await import('three');
const { GLTFLoader } = await import('../dist/3d/vendor/loaders/GLTFLoader.js');
const bytes = await readFile(new URL('../dist/3d/assets/env/registry-double-face.glb',import.meta.url));
const parse = () => new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
const near=(a,b,eps=.00001)=>assert.ok(Math.abs(a-b)<eps,`${a} vs ${b}`);
const widths=[sceneDoorFrame({axis:'ns',col:4,row:5}).width, sceneDoorFrame({axis:'ew',x:0,z:0,span:.72}).width];
function view() {
  const stage=new Group(), sceneDoorHolders=widths.map((width,index)=>{
    const holder=new Group(), leaf=new Group(); leaf.name='leaf'; leaf.position.x=-width/2;
    leaf.rotation.y=index?1.25:-.43; leaf.add(new Group()); holder.add(leaf); stage.add(holder);
    holder.userData={kind:'wood',leafWidth:width}; return holder;
  });
  return {stage,sceneDoorHolders,localTextures:[],renderer:{capabilities:{getMaxAnisotropy:()=>16}}};
}
let serial=0;
const fresh=()=>import(`../dist/3d/sourced-doors.js?wood-test=${++serial}`);
function resources(t, { load=parse, failMap }={}) {
  let models=0,disposed=0; const loaded=[];
  t.mock.method(GLTFLoader.prototype,'loadAsync',async url=>{
    if (url.endsWith('/fire-shutter.glb')) return {scene:new Group()};
    assert.ok(url.endsWith('/registry-double-face.glb')); models++; return load();
  });
  t.mock.method(TextureLoader.prototype,'loadAsync',async url=>{
    const file=new URL(url); const image=await readFile(file); assert.equal(image.readUInt16BE(0),0xffd8);
    loaded.push(file.pathname.split('/').at(-1));
    if(file.pathname.endsWith(failMap??'__never__')) throw Error('missing map');
    const tex=new Texture(); tex.name=loaded.at(-1); tex.addEventListener('dispose',()=>disposed++); return tex;
  });
  return {models:()=>models,disposed:()=>disposed,loaded};
}

test('shipped double-sided door has textured joinery, fixed-gauge brasswork, and bounded delivery geometry',async()=>{
  const {scene}=await parse(); const parts=scene.children;
  assert.deepEqual(new Set(parts.map(p=>p.userData.doorDatum)),new Set(['Field','Index','Pintle','Mortise']));
  const triangles=parts.reduce((n,p)=>n+p.geometry.index.count/3,0);
  assert.ok(triangles>0&&triangles<=12500&&parts.length<=18&&bytes.length<=512*1024);
  for(const part of parts) {
    assert.ok(part.geometry.attributes.normal); part.geometry.computeBoundingBox();
    const b=part.geometry.boundingBox;
    assert.ok([...b.min.toArray(),...b.max.toArray()].every(Number.isFinite));
  }
  const panel=scene.getObjectByName('Field_Registry_Veneer');const b=panel.geometry.boundingBox;
  near(b.min.x,0); near(b.max.x,1.36); near(b.min.y,.02); near(b.max.y,2.30);
  const n=panel.geometry.attributes.normal, uv=panel.geometry.attributes.uv;
  for(const side of [-1,1]) {
    const surface=[];
    for(let i=0;i<n.count;i++) if(n.getZ(i)*side>.95)surface.push([uv.getX(i),uv.getY(i)]);
    assert.ok(surface.length>60);
    for(const axis of [0,1])assert.ok(new Set(surface.map(p=>p[axis])).size>=2,'both wood faces have nondegenerate UVs');
    for(const [partName,depth] of [['Mortise_Satin_old_brass',.09],['Field_Gunmetal',.04],['Index_Buff_index_card',.045]]){
      const box=scene.getObjectByName(partName).geometry.boundingBox;
      assert.ok((side>0?box.max.z:-box.min.z)>depth,`${partName} on face ${side}`);
    }
  }
  // Three physical hinge assemblies, with no continuous misleading spine.
  const pins=scene.getObjectByName('Pintle_Gunmetal').geometry.attributes.position;
  for(const y of [.32,1.16,2.04])assert.ok(Array.from({length:pins.count},(_,i)=>pins.getY(i)).some(h=>Math.abs(h-y)<.075));
  for(let i=0;i<pins.count;i++)assert.ok([.32,1.16,2.04].some(y=>Math.abs(pins.getY(i)-y)<.08));
});

test('office and annex widths keep the swinging edge, full-width timber, and unscaled lock and index',async t=>{
  const r=resources(t), m=await fresh(), v=view();
  await m.mountSourcedDoors(v); assert.equal(r.models(),1);
  assert.deepEqual(r.loaded.slice().sort(),['door-wood-color.jpg','door-wood-normal.jpg','door-wood-rough.jpg']);
  assert.equal(v.localTextures.length,3);
  for(const [i,h] of v.sceneDoorHolders.entries()){
    const leaf=h.getObjectByName('leaf'), w=widths[i]; near(leaf.position.x,-w/2); near(leaf.rotation.y,i?1.25:-.43);
    const panel=leaf.getObjectByName('Field_Registry_Veneer'), lock=leaf.getObjectByName('Mortise_Satin_old_brass'), index=leaf.getObjectByName('Index_Buff_index_card'), pin=leaf.getObjectByName('Pintle_Gunmetal');
    assert.equal(leaf.children.length,1); assert.ok(leaf.children[0].children.every(c=>c.castShadow&&c.receiveShadow&&m.isSharedSourcedDoorGeometry(c.geometry)));
    panel.geometry.computeBoundingBox(); near(panel.geometry.boundingBox.min.x,0);near(panel.geometry.boundingBox.max.x*panel.scale.x,w);
    for(const [p,x] of [[lock,w],[index,w/2],[pin,0]]){near(p.position.x,x);assert.deepEqual(p.scale.toArray(),[1,1,1]);}
    const pivot=pin.localToWorld(new Vector3());const tip=lock.localToWorld(new Vector3());
    near(pivot.x,-w/2);near(pivot.z,0);near(pivot.distanceTo(tip),w);near(tip.z,-w*Math.sin(leaf.rotation.y));
    assert.deepEqual([panel.material.map,panel.material.normalMap,panel.material.roughnessMap],v.localTextures);
    assert.equal(panel.material.map.colorSpace,SRGBColorSpace);assert.ok(v.localTextures.every(tex=>!tex.flipY&&tex.anisotropy===8));
  }
  const next=view(); await m.mountSourcedDoors(next);assert.equal(r.models(),1);
  const veneer=(v,i=0)=>v.sceneDoorHolders[i].getObjectByName('Field_Registry_Veneer');
  assert.equal(veneer(v).material,veneer(v,1).material);assert.notEqual(veneer(next).material,veneer(v).material);
  assert.equal(veneer(next).geometry,veneer(v).geometry);assert.notEqual(veneer(next).material.map,veneer(v).material.map);
});

test('a retired stage never swaps meshes or retains the three arriving wood maps',async t=>{
  let release;const wait=new Promise(resolve=>release=resolve);
  const r=resources(t,{load:async()=>{await wait;return parse();}}),m=await fresh(),v=view();
  const pending=m.mountSourcedDoors(v);v.stage=new Group();release();await pending;
  assert.equal(r.disposed(),3);assert.equal(v.localTextures.length,0);assert.ok(v.sceneDoorHolders.every(h=>!h.getObjectByName('RegistryDoor')));
});

test('a failed GLB keeps the moving fallback and does not poison the template cache',async t=>{
  let fail=true;
  const r=resources(t,{load:()=>{if(fail)throw Error('missing model');return parse();}}),m=await fresh(),v=view();
  t.mock.method(console,'warn',()=>{});
  const leaf=v.sceneDoorHolders[0].getObjectByName('leaf'),fallback=leaf.children[0];
  await m.mountSourcedDoors(v);assert.equal(leaf.children[0],fallback);assert.equal(r.disposed(),3);
  fail=false;await m.mountSourcedDoors(v);assert.equal(r.models(),2);assert.ok(leaf.getObjectByName('RegistryDoor'));
  near(leaf.rotation.y,-.43);
});

test('a missing wood map preserves existing interactive leaves and retires successful map requests',async t=>{
  const r=resources(t,{failMap:'door-wood-normal.jpg'}),m=await fresh(),v=view();t.mock.method(console,'warn',()=>{});
  const original=v.sceneDoorHolders.map(h=>h.getObjectByName('leaf').children[0]);await m.mountSourcedDoors(v);
  assert.equal(r.disposed(),2);assert.equal(v.localTextures.length,0);
  v.sceneDoorHolders.forEach((h,i)=>assert.equal(h.getObjectByName('leaf').children[0],original[i]));
});
