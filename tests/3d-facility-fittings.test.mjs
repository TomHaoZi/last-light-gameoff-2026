// Offline component tests: load the actual shipping GLBs using the game's Three
// build and loader. No game, WebGL context, HTTP server or browser is involved.
import test, {after} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {registerHooks} from 'node:module';
import {LEVELS, TILE, decodeLevel} from '../dist/3d/levels.js';
import {cabinetWall} from '../dist/3d/room-echoes.js';
import {CRIMSON_ARCHIVE} from '../dist/3d/crimson-archive.js';
import {BACKROOMS_TRACK, BACKROOMS_LEVEL} from '../dist/3d/backrooms-track.js';
import {annexDoorways} from '../dist/3d/annex-doorways.js';
import {sceneDoorFrame} from '../dist/3d/scene-door-presentation.js';

const root=new URL('../dist/3d/',import.meta.url), vendor=new URL('vendor/three.module.js',root).href;
const hook=registerHooks({resolve(spec,context,next){return spec==='three'?{url:vendor,shortCircuit:true}:next(spec,context);}});
const THREE=await import(vendor);
const kit=await import('../dist/3d/architecture-kit.js');
const {planAnnexSet}=await import('../dist/3d/backrooms-set.js');
const originalFetch=globalThis.fetch, originalEvent=globalThis.ProgressEvent;
const assetRoot=new URL('assets/env/',root).href;
globalThis.fetch=async req=>{
  const url=typeof req==='string'?req:req.url;
  assert.ok(url.startsWith(assetRoot),'local environment assets only');
  return new Response(await readFile(new URL(url)),{headers:{'content-type':'model/gltf-binary'}});
};
globalThis.ProgressEvent??=class extends Event{constructor(type,props){super(type);Object.assign(this,props);}};
after(()=>{hook.deregister();globalThis.fetch=originalFetch;if(originalEvent)globalThis.ProgressEvent=originalEvent;else delete globalThis.ProgressEvent;});
const files={
  'boiler-bleed-manifold':['SupplyUnion'],'roof-weather-port':['RoofInspectionCover'],
  'office-postal-bureau':['FurnishedDoorRoom'],'crimson-film-vault':['SealedFilmVault'],
  'facility-portal-casings':['RegistryPortal','TransferPortal'],'annex-intake-furniture':['AnnexSlingCart','AnnexAidStand']
};

test('eight authored mesh assemblies contain real indexed geometry and vertex finishes, within per-item budgets',async()=>{
  for(const [file,names] of Object.entries(files)){
    const b=await readFile(new URL(`assets/env/${file}.glb`,root));
    assert.equal(b.readUInt32LE(0),0x46546c67);assert.equal(b.length,b.readUInt32LE(8));
    const doc=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)));assert.deepEqual(doc.nodes.map(n=>n.name).sort(),[...names].sort());
    for(const node of doc.nodes){
      assert.ok(node.extras.authored_components>=16);const ps=doc.meshes[node.mesh].primitives;
      assert.ok(ps.length>=2&&ps.length<=3,'one instanced draw per response material');
      const tris=ps.reduce((n,p)=>n+doc.accessors[p.indices].count/3,0);assert.ok(tris>=800&&tris<=5200,`${node.name}: ${tris}`);
      for(const p of ps)for(const a of ['POSITION','NORMAL','COLOR_0'])assert.ok(Number.isInteger(p.attributes[a]));
    }
    assert.equal(doc.images,undefined,'no external textures to fetch');
  }
});
function fixture(level,theme,crimson=false){return {stage:new THREE.Group(),theme,crimson,decoded:decodeLevel(level),groups:{},renderer:{shadowMap:{}},thresholdDetail:new Map()};}
function plan(v,points){const fallback=new THREE.Group();v.stage.add(fallback);return{points,fallback,phase:'neutral'};}
function roomFixtures(v){
  const used=new Set(),pts=[];
  for(const room of v.decoded.rooms){
    const door=v.decoded.doorways.find(d=>d.id===room.id),map=v.decoded;
    const far=room.cells.map(([c,r])=>map.get(c,r)).sort((a,b)=>Math.hypot(b.x-door.x,b.z-door.z)-Math.hypot(a.x-door.x,a.z-door.z))[0];
    if(!far||used.has(far))continue;used.add(far);if(room.kind!=='room')continue;
    if(room.child){
      const {x,z,dx,dz}=cabinetWall(room,TILE);
      const across=(x-door.x)*door.dz-(z-door.z)*door.dx;
      assert.ok(across < -(.66+1.2),room.title[0]+' must clear the child doorway');
      assert.ok(Math.hypot(x-room.fit.x,z-room.fit.z)>1.12+.66,room.title[0]+' must clear the worktop');
      pts.push([x,0,z,Math.atan2(dx,dz)]);continue;
    }
    const face=[[0,-1],[1,0],[0,1],[-1,0]].find(([x,z])=>map.get(far.col+x,far.row+z)?.kind==='#');
    pts.push(face?[far.x+.95*face[0],0,far.z+.95*face[1],Math.atan2(...face)]:[far.x+.76,0,far.z+.76,0]);
  }
  return pts;
}
function portalFixtures(v){
  return v.decoded.doorways.map(d=>{
    const {x,z,yaw}=sceneDoorFrame(d),p=plan(v,[[x,0,z,yaw]]);v.thresholdDetail.set('SceneDoor-'+d.id,p);return p;
  });
}
function verifyMounted(v,key,expected){
  const g=v.stage.getObjectByName('Architecture: '+key);assert.ok(g?.children.length);
  const hits=g.children.filter(p=>p.userData.architecturePart===0).reduce((n,p)=>n+p.count,0);
  assert.equal(hits,expected);
  for(const p of g.children){assert.ok(p.isInstancedMesh);if(p.material.name.startsWith('Facility '))assert.ok(p.material.vertexColors);}
  return g;
}
test('boiler and rooftop fittings replace, rather than superimpose on, the matched preview plan',async()=>{
  for(const [index,key,collection,fn] of [[0,'SupplyUnion','architecture','mountArchitecture'],[2,'RoofInspectionCover','detail','mountDetail']]){
    const v=fixture(LEVELS[index],index),p=plan(v,[[2,index===0?2.4:.4,3,Math.PI/2]]);v[collection]=new Map([[key,p]]);
    const result=await kit[fn](v);assert.equal(result[key],1);const group=verifyMounted(v,key,1);
    assert.equal(p.fallback.visible,false);assert.ok(group.children.every(p=>p.material.name.startsWith('Facility ')));
    const bound=new THREE.Box3().setFromObject(group);assert.ok(bound.max.x<2.26);assert.ok(bound.min.y>(index===0?2.10:.23));
  }
});
test('office and crimson portals preserve the real opening; only furnishable wall-side anchors get furniture',async()=>{
  for(const [level,isRed,expected] of [[LEVELS[1],false,15],[CRIMSON_ARCHIVE,true,24]]){
    const v=fixture(level,1,isRed),rooms=plan(v,roomFixtures(v)),portals=portalFixtures(v);
    v.thresholdDetail.set('FurnishedDoorRoom',rooms);
    // Also verify that legacy threshold families can still load alongside new assemblies.
    const old=plan(v,[[0,0,0,0]]);v.thresholdDetail.set('LiftPortalBollard',old);
    const r=await kit.mountThresholdDetail(v);assert.equal(r.FurnishedDoorRoom,expected);assert.equal(r.RegistryPortal,portals.length);
    const furniture=verifyMounted(v,'FurnishedDoorRoom',expected);verifyMounted(v,'RegistryPortal',portals.length);verifyMounted(v,'LiftPortalBollard',1);
    const part=furniture.children[0];for(let i=0;i<part.count;i++){
      const mat=new THREE.Matrix4();part.getMatrixAt(i,mat);const pos=new THREE.Vector3().setFromMatrixPosition(mat),cell=v.decoded.at(pos.x,pos.z);
      const front=new THREE.Vector3(0,0,-.23).applyMatrix4(mat);assert.ok(Math.max(Math.abs(front.x-cell.x),Math.abs(front.z-cell.z))>.70);
      const behind=new THREE.Vector3(0,0,.40).applyMatrix4(mat);assert.equal(v.decoded.at(behind.x,behind.z)?.kind,'#');
    }
    for(const p of [old,rooms,...portals])assert.equal(p.fallback.visible,false);
    const frames=v.stage.getObjectByName('Architecture: RegistryPortal');frames.updateMatrixWorld(true);
    // Cast near the centre and immediately either side of the leaf opening.
    const d=v.decoded.doorways[0],f=sceneDoorFrame(d),n=new THREE.Vector3(Math.sin(f.yaw),0,Math.cos(f.yaw));
    for(const [u,y,solid] of [[0,1.5,false],[.66,1.65,false],[-.66,1.65,false],[.74,1.3,true],[-.74,1.3,true],[0,2.86,true]]){
      const eye=new THREE.Vector3(f.x+u*f.tangentX,y,f.z+u*f.tangentZ).addScaledVector(n,.5);
      assert.equal(new THREE.Raycaster(eye,n.clone().negate(),0,1).intersectObject(frames,true).length>0,solid);
    }
  }
});
test('transfer-room furniture stays wholly behind the corridor, clear of the door swing and back wall',async()=>{
  const v=fixture(BACKROOMS_LEVEL,1),portals=portalFixtures(v);
  const r=await kit.mountAnnexPortals(v);assert.equal(r.TransferPortal,4);verifyMounted(v,'TransferPortal',4);assert.ok(portals.every(p=>!p.fallback.visible));
  const furniture=await kit.preloadIntakeFurniture(),rooms=annexDoorways(BACKROOMS_TRACK),set=planAnnexSet(BACKROOMS_TRACK);
  assert.deepEqual([...furniture.keys()].sort(),['aidstand','slingcart']);
  const placements=set.placements.filter(p=>furniture.has(p.name));assert.equal(placements.length,rooms.length);
  for(const room of rooms){
    const [p]=placements.filter(p=>Math.abs(p.z-room.z)<1.1);assert.equal(p.name,room.side<0?'slingcart':'aidstand');
    const world=new THREE.Box3();for(const part of furniture.get(p.name)){
      part.geometry.computeBoundingBox();world.union(part.geometry.boundingBox.clone().applyMatrix4(p.matrix));
    }
    for(const x of [world.min.x,world.max.x])assert.ok((x-room.x)*room.side>2.5&&(x-room.x)*room.side<room.depth);
    assert.ok(world.min.z>room.z+.28&&world.max.z<room.z+room.length/2);assert.ok(Math.abs(world.min.y)<.002);
  }
});
