import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {registerHooks} from 'node:module';
registerHooks({resolve(spec,ctx,next){return spec==='three'?{shortCircuit:true,url:new URL('../dist/3d/vendor/three.module.js',import.meta.url).href}:next(spec,ctx);}});
const {Group,Raycaster,Vector3,Box3}=await import('three');
const {GLTFLoader}=await import('../dist/3d/vendor/loaders/GLTFLoader.js');
const data=await readFile(new URL('../dist/3d/assets/env/passenger-lift-workshop.glb',import.meta.url));
async function model(){return new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'');}
function hit(g,x,y,z,dir){g.updateMatrixWorld(true);return new Raycaster(new Vector3(x,y,z),new Vector3(0,0,dir),0,4).intersectObject(g,true).length;}
test('both pierced pressings have real through-openings and an opaque panel when viewing either side',async()=>{
 const {scene}=await model();for (const name of ['CabLeaf','LandingLeaf']){
   const leaf=scene.getObjectByName(name);assert.ok(leaf);
   for(const z of [1,-1]){assert.equal(hit(leaf,.211,1.569,z,-z),0,name+' port');assert.ok(hit(leaf,-.081,1.569,z,-z)>0,name+' sheet');assert.ok(hit(leaf,.196,1.569,z,-z)>0,name+' central screen wire');}
 }
 const b=new Box3().setFromObject(scene.getObjectByName('CabBody'));assert.ok(b.max.z>=1.94&&b.min.y<=0&&b.max.y>2.5);
 for(const name of ['CabBody','LandingFrame','RoofHouse'])assert.equal(hit(scene.getObjectByName(name),0,1.55,-.6,1)>0,name!=='LandingFrame',name);
 assert.ok(data.length<1.5*1024**2);
});
test('landing swap respects an unloaded stage and does not share disposable material or geometry with future landings',async t=>{
 const template=await model();t.mock.method(GLTFLoader.prototype,'loadAsync',async()=>template);
 const {dressLanding}=await import('../dist/3d/lift-workshop.js?test=landing');
 const nodes=()=>Array.from({length:4},()=>{const g=new Group();g.add(new Group());return g;});const stale=nodes();await dressLanding(...stale,()=>false);assert.ok(stale.every(g=>g.children.length===1&&g.children[0].visible));
 const current=nodes();await dressLanding(...current,()=>true);assert.ok(current.every(g=>g.children.length===2&&!g.children[0].visible));assert.equal(current[2].children[1].scale.x,-1);
 const part=current[0].children[1].getObjectByProperty('isMesh',true),source=template.scene.getObjectByName('LandingFrame').getObjectByProperty('isMesh',true);assert.notEqual(part.geometry,source.geometry);assert.notEqual(part.material,source.material);
});
