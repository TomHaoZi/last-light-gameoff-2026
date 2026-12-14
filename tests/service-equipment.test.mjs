// Offline component regression: shipping GLB, Three loader, real maps and scene
// builders. Stub only Canvas 2D painting (fallback text), HTTP and renderer.
import test, {after} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFile} from 'node:fs/promises';
import {LEVELS, decodeLevel} from '../dist/3d/levels.js';
import {CRIMSON_ARCHIVE} from '../dist/3d/crimson-archive.js';
import {BACKROOMS_TRACK} from '../dist/3d/backrooms-track.js';

const vendor=new URL('../dist/3d/vendor/three.module.js',import.meta.url).href;
const hook=registerHooks({resolve(s,c,n){return s==='three'?{url:vendor,shortCircuit:true}:n(s,c);}});
const T=await import(vendor);
const {decorateModels: assembly}=await import('../dist/3d/models.js');

function decorateModels(visual) {
  const work = assembly(visual);
  let step;
  do step = work.next(); while (!step.done);
  return step.value;
}
const {mountServiceEquipment,replaceServiceEquipment}=await import('../dist/3d/service-equipment.js');
const {condenserStand}=await import('../dist/3d/environment-assets.js');
const {wallSigns,planAnnexSet}=await import('../dist/3d/backrooms-set.js');
const asset=new URL('../dist/3d/assets/env/service-equipment.glb',import.meta.url);
const raw=await readFile(asset),doc=JSON.parse(raw.subarray(20,20+raw.readUInt32LE(12)));
const old=new Map(['document','fetch','ProgressEvent'].map(k=>[k,globalThis[k]]));
let requests=0, rejectNext=false;
globalThis.fetch=async req=>{
  assert.equal(req.url??req,asset.href);requests++;
  if(rejectNext){rejectNext=false;return new Response('',{status:503});}
  return new Response(raw,{headers:{'content-type':'model/gltf-binary'}});
};
globalThis.ProgressEvent??=class extends Event{constructor(type,opts){super(type);Object.assign(this,opts);}};
const noop=()=>{};
function canvas(){const gradient=()=>({addColorStop:noop});const ctx=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient,createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(o,k)=>o[k]??noop});return {getContext:()=>ctx};}
globalThis.document={createElement(name){assert.equal(name,'canvas');return canvas();}};
after(()=>{hook.deregister();for(const [k,v] of old){if(v===undefined)delete globalThis[k];else globalThis[k]=v;}});
function fixture(level=LEVELS[0],theme=0){return {stage:new T.Group(),theme,decoded:decodeLevel(level),kinetics:[],localTextures:[],renderer:{shadowMap:{}},materials:Object.fromEntries(['steel','lamp','safe','dark'].map(k=>[k,new T.MeshStandardMaterial()])),lights:[],lightSource(...args){this.lights.push(args);}};}
const lookup=(v,k)=>v.stage.getObjectByName('Service equipment: '+k);
function bounds(object){return new T.Box3().setFromObject(object,true);}
function close(a,b,eps=.0001){assert.ok(Math.abs(a-b)<eps,`${a} not close to ${b}`);}

// Explicitly verify all 8 sections, not merely a .glb file extension.
test('shipping kit contains indexed normals and vertex finishes, with bounded section/draw budgets',()=>{
  assert.equal(raw.readUInt32LE(0),0x46546c67);assert.equal(raw.readUInt32LE(8),raw.length);assert.ok(raw.length<1_900_000);
  const budgets={PR19Regulator:12000,RivetedServicePortal:7500,TwinCoolingReturn:7000,ArchiveSuspension:6000,ShiftHandoverBoard:4600,CondenserSpringStand:4600,TransferSignCase:1000,TransferSignDrops:450};
  assert.deepEqual(doc.nodes.map(n=>n.name).sort(),Object.keys(budgets).sort());
  assert.equal(doc.images,undefined);assert.equal(doc.animations,undefined);
  for(const n of doc.nodes){const ps=doc.meshes[n.mesh].primitives;assert.ok(n.extras.fabricated_parts>=8);assert.ok(ps.length<=4);
    for(const p of ps)for(const k of ['POSITION','NORMAL','COLOR_0'])assert.ok(Number.isInteger(p.attributes[k]));
    const tris=ps.reduce((s,p)=>s+doc.accessors[p.indices].count/3,0);assert.ok(tris>=300&&tris<=budgets[n.name],`${n.name}: ${tris}`);
  }
});

test('unavailable GLB leaves interactive scene and old equipment untouched; retry and stale-stage guards work',async t=>{
  const warning=t.mock.method(console,'warn',()=>{});
  const v=fixture(),fallback=new T.Group();v.stage.add(fallback);rejectNext=true;
  assert.equal(await replaceServiceEquipment(v,'PR19Regulator',fallback),false);assert.equal(fallback.visible,true);assert.equal(warning.mock.callCount(),1);
  const oldStage=v.stage;const late=replaceServiceEquipment(v,'PR19Regulator',fallback);v.stage=new T.Group();
  assert.equal(await late,false);assert.equal(fallback.visible,true);assert.equal(oldStage.children.length,1);assert.equal(v.stage.children.length,0);
  const count=requests;const missing=await mountServiceEquipment(v,v.stage,[{key:'PR19Regulator',points:[new T.Matrix4()]},{key:'MissingPart',points:[new T.Matrix4()]}]);
  assert.equal(missing,false);assert.equal(v.stage.children.length,0);assert.equal(requests,count);
});

test('B2 swaps only the static assemblies at real mounts, keeping portal clearance, phase lamp and practical light',async()=>{
  const v=fixture(),result=await decorateModels(v);assert.deepEqual(result,[true,true,true]);
  for(const fallback of ['Pressure regulator PR-19','B2 riveted service portal','Cooling return A and B'])assert.equal(v.stage.getObjectByName(fallback).visible,false);
  const [x,z]=[v.decoded.spawn.x,v.decoded.spawn.z];const regulator=lookup(v,'PR19Regulator'),portal=lookup(v,'RivetedServicePortal'),bank=lookup(v,'TwinCoolingReturn');
  close(v.lights[0][0],x-3.96-.73);close(v.lights[0][1],2.19);close(v.lights[0][2],z-5.72+.55);assert.equal(v.lights.length,1);
  assert.equal(v.kinetics.length,0);assert.equal(regulator.children.filter(m=>m.material===v.materials.lamp).length,1);
  assert.ok(bank.children.every(p=>!p.castShadow));const w=v.decoded.get(20,5);assert.ok(bounds(bank).max.z<=w.z+1.23+.575);
  const rb=bounds(regulator);assert.ok(rb.max.z<=z-5.72+.69&&rb.min.y>=0&&rb.max.y<2.45);
  // The existing needles have fixed but different readings. Probe the raised
  // counterweighted lancet (not the dial face) in each original direction.
  for(const [dx,angle] of [[-.65,.51],[.65,-1.02]]){
    const point=new T.Vector3(x-3.96+dx+.091*Math.sin(angle),1.53+.091*Math.cos(angle),z-5.72+.60);
    const [needle]=new T.Raycaster(point,new T.Vector3(0,0,-1),0,.20).intersectObject(regulator,true);
    assert.ok(needle);close(needle.point.z,z-5.72+.390+.039,.0002);
  }
  portal.updateMatrixWorld(true);const hit=(dx,y)=>new T.Raycaster(new T.Vector3(x+1.20+dx,y,z-5.96+.5),new T.Vector3(0,0,-1),0,1).intersectObject(portal,true).length>0;
  for(const u of [-2.23,-.68,0,.68,2.23])for(const y of [.04,1.57,2.55])assert.equal(hit(u,y),false);
  assert.equal(hit(2.397,1.57),true);assert.equal(hit(-2.397,1.57),true);assert.equal(hit(0,3.11),true);
});

test('F4 and crimson preserve the two suspended spans, four fixture emitters, conditional wall board and per-stage buffer ownership',async()=>{
  const ceils=[];let afterFirst;
  for(const level of [LEVELS[1],CRIMSON_ARCHIVE]){
    const v=fixture(level,1),r=await decorateModels(v);assert.deepEqual(r,[true,true]);const ceil=lookup(v,'ArchiveSuspension');ceils.push(ceil);
    if(afterFirst===undefined)afterFirst=requests;else assert.equal(requests,afterFirst);
    assert.equal(v.stage.getObjectByName('F4 suspended fixtures and cable tray').visible,false);assert.equal(v.stage.getObjectByName('Public register handover board').visible,false);
    assert.ok(ceil.children.every(p=>p.isInstancedMesh&&p.count===2));assert.ok(ceil.children.some(m=>m.material===v.materials.lamp));const cb=bounds(ceil);assert.ok(cb.min.y>=2.849&&cb.max.y<=3.25);
    const {x,z}=v.decoded.spawn,lights=v.lights.filter(l=>l[3]===9);assert.equal(lights.length,4);
    for(const dz of [0,-4.8])for(const s of [-1,1])assert.ok(lights.some(l=>Math.abs(l[0]-x+.52-s*1.78)<1e-5&&Math.abs(l[1]-2.801)<1e-5&&Math.abs(l[2]-z+7.40-dz)<1e-5));
    const bb=bounds(lookup(v,'ShiftHandoverBoard')),wall=v.decoded.get(9,0);assert.ok(bb.min.z>=wall.z+1.25&&bb.max.z<wall.z+1.25+.24);
    assert.equal(v.kinetics.length,0);
  }
  assert.notEqual(ceils[0].children[0].geometry,ceils[1].children[0].geometry);
  assert.notEqual(ceils[0].children[0].material,ceils[1].children[0].material);
  const v=fixture(LEVELS[1],1),get=v.decoded.get;v.decoded.get=(c,r)=>c===9&&r===0?null:get(c,r);await decorateModels(v);assert.equal(lookup(v,'ShiftHandoverBoard'),undefined);
});

test('transfer hardware encloses actual route text, reaches each ceiling and never enters the original running clearance',async()=>{
  const v=fixture(),{signs,placements}=planAnnexSet(BACKROOMS_TRACK);
  await wallSigns(v,BACKROOMS_TRACK,signs);
  const frames=lookup(v,'TransferSignCase'),drops=lookup(v,'TransferSignDrops');assert.ok(signs.length>=4);
  for(const g of [frames,drops])assert.ok(g.children.every(m=>m.isInstancedMesh&&m.count===signs.length));
  const printed=v.stage.children.filter(x=>x.isMesh);assert.equal(printed.length,signs.length);assert.ok(printed.every(m=>m.material.map.isCanvasTexture));
  for(const [i,s] of signs.entries()){
    const m=new T.Matrix4();frames.children[0].getMatrixAt(i,m);close(m.elements[14],s.z);close(printed[i].scale.x,(s.width??1.62)*.954);
    const bay=placements.filter(p=>p.name==='ceiling'&&Math.abs(p.matrix.elements[12]-BACKROOMS_TRACK.centerX)<.01).sort((a,b)=>Math.abs(a.z-s.z)-Math.abs(b.z-s.z))[0];close(s.ceilingY,bay.matrix.elements[13]);
    drops.children[0].getMatrixAt(i,m);close(m.elements[13]+m.elements[5],s.ceilingY);close(m.elements[13],2.85+.181);
  }
  assert.ok(bounds(frames).min.y>=2.68);assert.ok(bounds(drops).min.y>3.0);
});

test('R3 spring skids fit the two condenser rails without taking over the original HVAC fan motion',async()=>{
  const v=fixture(LEVELS[2],2);await decorateModels(v);assert.equal(v.kinetics.length,1);const motor=v.kinetics[0];assert.equal(motor.speed,10);
  const dressing=new T.Group();v.stage.add(dressing);assert.equal(await condenserStand(v,dressing,[4,-.24,6,-.14,1.32]),true);
  assert.equal(dressing.children[0].visible,false);const stand=lookup(v,'CondenserSpringStand');assert.equal(stand.parent,dressing);
  const b=bounds(stand);assert.ok(b.min.y>=0&&b.max.y<=.271);assert.ok(b.max.x<=4.47&&b.min.x>=3.53&&b.min.z>=5.61&&b.max.z<=6.39);
  assert.equal(v.kinetics.length,1);assert.equal(v.kinetics[0],motor);
});
