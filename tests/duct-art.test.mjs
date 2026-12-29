// Component checks catch missing mesh parts and unstable poses at the source.
// The release is also played in real Chrome, including its actual shader passes.
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import test, {after} from 'node:test';
import {createCanvas} from '@napi-rs/canvas';
import {newDuct,ductActor,DUCT_FORKS,DUCT_LANE} from '../dist/3d/duct-run.js';
import {drawDuct} from '../dist/duct-art.js';

const vendor=new URL('../dist/3d/vendor/three.module.js',import.meta.url).href;
const hooks=registerHooks({resolve(id,context,next){
  return id==='three'?{url:vendor,shortCircuit:true}:next(id,context);
}});
const T=await import('three');
const {DuctScene}=await import('../dist/3d/duct-scene.js');
after(()=>hooks.deregister());

const page={createElement:type=>{
  assert.equal(type,'canvas');
  return createCanvas(1,1);
}};

test('the keeper can read the warm lane in Classic, regardless of route or phase',()=>{
  const canvas=createCanvas(480,270),c=canvas.getContext('2d');
  const art={c,canvas:{ownerDocument:page}};
  const d=newDuct({seed:53,mark:0});
  for(const [i,f] of DUCT_FORKS.entries()){
    for(const night of [false,true]){
      Object.assign(d,{age:i,time:i+2,mode:'run',distance:f-6,next:i,passed:i,night,mix:Number(night)});
      drawDuct(art,d);
      function brightness(side) {
        const x=Math.round(240+side*DUCT_LANE*30),y=Math.round(166-6*10.7)-20;
        const {data}=c.getImageData(x-24,y-1,48,4);
        let sum=0;
        for(let px=0;px<data.length;px+=4)sum+=data[px]+data[px+1];
        return sum;
      }
      const side=d.route[i];
      assert.ok(brightness(side)>brightness(-side)*2,'amber lamp must be conspicuous in '+i+' / '+night);
    }
  }
});

test('assembled spider, airborne poses and the twin door restore the campaign camera cleanly',()=>{
  const d=newDuct({seed:12,mark:0});
  let view;
  const prior=globalThis.document;
  try{
    globalThis.document=page;
    view=new DuctScene(d);
  }finally{
    if(prior)globalThis.document=prior;else delete globalThis.document;
  }
  const hands={group:new T.Group(),counterHand:new T.Group(),camera:new T.PerspectiveCamera(),reset(){},update(){}};
  hands.camera.add(hands.group,hands.counterHand);
  const visual={janitorHands:hands,renderer:{domElement:{width:2560,height:1440},setRenderTarget(){},render(){}},
    frameTarget:{width:2560,height:1440},resize(){},frameBudget:{observe(){}}};
  const dynamic=[];
  view.scene.traverse(o=>{
    if(!o.isInstancedMesh)return;
    if(o.instanceMatrix.usage===T.DynamicDrawUsage)dynamic.push(o);
    assert.ok(o.geometry.getAttribute('position').array.every(Number.isFinite));
    assert.ok(o.instanceMatrix.array.every(Number.isFinite),'initial ironwork');
  });
  function draw(mode,distance,age,extra={}){
    const next=DUCT_FORKS.filter(f=>distance>=f).length;
    Object.assign(d,{mode,distance,age,time:age+distance/7,next,passed:next,failed:null,...extra});
    view.draw(visual,{mode:'playing',quality:'high'},1/60);
    assert.equal(hands.group.parent,view.camera);
    assert.equal(hands.counterHand.parent,view.camera);
    assert.ok(view.camera.projectionMatrix.elements.every(Number.isFinite));
    for(const o of dynamic)assert.ok(o.instanceMatrix.array.every(Number.isFinite),mode);
    assert.equal(view.material.uniforms.feet.value.length,8);
    for(const foot of view.material.uniforms.feet.value)assert.ok(Number.isFinite(foot.lengthSq()));
  }
  draw('arrival',0,1.9);
  draw('vault',0,.56);
  for(const [i,f] of DUCT_FORKS.entries()){
    draw('run',f-6,2.1);
    if(i>=4)assert.equal(Math.sign(ductActor(d).x),-d.route[i]);
    draw('run',f+10,4.4,{rear:1});
    draw('capture',f,.91,{rear:0,failed:'blind'});
  }
  draw('capture',24,.86,{failed:'divider'});
  draw('release',396,3.9);
  const sealed=dynamic.map(o=>o.instanceMatrix.array.slice());
  draw('clear',396,0);
  // The finished room still turns its fans. Both door leaves, including
  // their time plates, must remain fixed after the handover.
  let leaves=0;
  for(const [i,o] of dynamic.entries())for(let j=0;j<o.count;j++){
    const a=sealed[i],k=j*16;
    if(Math.abs(a[k+14]+399.22)>.001||Math.abs(a[k+13]-1.56)>.001)continue;
    assert.deepEqual(o.instanceMatrix.array.slice(k,k+16),a.slice(k,k+16));
    leaves++;
  }
  assert.equal(leaves,2);
  view.dispose();
  assert.equal(hands.group.parent,hands.camera);
  assert.equal(hands.counterHand.parent,hands.camera);
  assert.equal(hands.camera.children.length,2);
});

test('building the mezzanine in slices leaves the roof, hands, lamp and simulation untouched',()=>{
  const run=newDuct(), before=structuredClone(run);
  const saved={}, hdr={};
  const original=new T.Group(),left=new T.Group(),right=new T.Group();
  original.add(left,right);
  let target=saved,links=0,reflected=0,uploads=0,disposals=0;
  const fence={};
  let polls=0,released=0;
  const gl={
    SYNC_GPU_COMMANDS_COMPLETE:10,TIMEOUT_EXPIRED:20,
    fenceSync:()=>fence,flush(){},
    clientWaitSync(sync,flags,timeout){
      assert.equal(sync,fence);
      assert.equal(flags,0);
      assert.equal(timeout,0);
      return polls++===0?20:30;
    },
    deleteSync(sync){assert.equal(sync,fence);released++;}
  };
  const program={
    program:{},isReady:()=>true,getUniforms(){reflected++;},getAttributes(){}
  };
  const visual={frameTarget:hdr,janitorHands:{group:left,counterHand:right},renderer:{
    getContext:()=>gl,getRenderTarget:()=>target,setRenderTarget:r=>{target=r;},
    properties:{get:()=>({currentProgram:program})},
    compile(assembly) {
      assert.equal(target,assembly.isScene?null:hdr);
      if(!links)assert.ok(assembly.children.includes(left)&&assembly.children.includes(right));
      links++;
      return new Set([{}]);
    },
    initTexture(tex) {
      uploads++;
      assert.equal(tex.image.width,1536);
      tex.addEventListener('dispose',()=>disposals++);
    }
  }};
  const previous=globalThis.document;
  try {
    globalThis.document=page;
    const view=new DuctScene(run,visual);
    let frames=0;
    while(!view.parked && frames++<100) {
      view.prepare(0,false);
      assert.equal(target,saved);
      assert.equal(right.parent,original);
      assert.equal(left.parent,original);
    }
    assert.ok(view.parked && frames>32);
    for(let i=0;i<5;i++)assert.equal(view.prepare(100,false),false);
    assert.equal(reflected,0);
    assert.equal(polls,0);
    assert.equal(view.prepare(Infinity,true),false);
    assert.equal(reflected,0);
    assert.equal(view.prepare(Infinity,true),true);
    assert.equal(released,1);
    assert.equal(links,3);
    assert.equal(uploads,1);
    assert.equal(reflected,1);
    assert.deepEqual(run,before);
    view.dispose();
    assert.equal(disposals,1);
    // Backing out midway must never resume a queued upload or mutate a
    // different view after a chapter change.
    const cancel=new DuctScene(run,visual);
    for(let i=0;i<50 && !cancel.atlas;i++)cancel.prepare(0);
    assert.ok(cancel.atlas && !cancel.ready);
    cancel.prepare(0);
    cancel.dispose();
    assert.equal(uploads,2);
    assert.equal(disposals,2);
    assert.equal(target,saved);
    assert.equal(cancel.preparation,null);
    assert.deepEqual(run,before);
  } finally {
    if(previous)globalThis.document=previous;
    else delete globalThis.document;
  }
});
