import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {registerHooks} from 'node:module';
import {stationPose} from '../dist/3d/machinery-motion.js';
import {BodyMotion,stepLength} from '../dist/3d/body-motion.js';
registerHooks({resolve(s,c,next){return s==='three'?{shortCircuit:true,url:new URL('../dist/3d/vendor/three.module.js',import.meta.url).href}:next(s,c);}});
const {Group,PerspectiveCamera,Texture,Vector3,Raycaster,Box3}=await import('three');
const {GLTFLoader}=await import('../dist/3d/vendor/loaders/GLTFLoader.js');
const {mountWorkstations,updateWorkstation}=await import('../dist/3d/workstation-models.js');
const {JanitorHands}=await import('../dist/3d/janitor-hands.js');
const types=['pressure','timeclock','flow'];
async function load(url){
  const bytes=await readFile(new URL(url));
  // Real exported nodes, primitives, vertex/morph buffers and transforms. No browser pixel decoder.
  const parser=new GLTFLoader().register(()=>({name:'headlessMaterial',loadTexture:()=>Promise.resolve(new Texture())}));
  return parser.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
}
function fixture(theme,withBody=true){
  const stage=new Group(),tiles=[{key:'A'},{key:'B'}],objects=new Map();
  for(const tile of tiles){const action=new Group(),indicator=new Group(),standFallback=withBody?new Group():null; stage.add(action,indicator);if(standFallback)stage.add(standFallback);
    objects.set(tile.key,{kind:'station',standFallback,action,indicator});}
  return {theme,stage,objects,decoded:{stations:tiles},edgeOffset:t=>({dx:0,dz:-1,z:0,x:t.key==='A'?0:3})};
}
const near=(a,b,eps=.00002)=>assert.ok(Math.abs(a-b)<eps,`${a} != ${b}`);
for(const [theme,type] of types.entries())test(`${type}: cabinet shelf supports both instrument feet; only the operating fixture swaps`,async t=>{
  const v=fixture(theme),requests=[];
  t.mock.method(GLTFLoader.prototype,'loadAsync',url=>{requests.push(url);return load(url);});
  const rec=v.objects.get('A'),old=rec.action;assert.equal(await mountWorkstations(v),true);
  assert.equal(requests.length,2);assert.ok(!old.visible&&!rec.standFallback.visible&&rec.indicator.visible);
  assert.equal(rec.action.name,'Action_'+type);assert.notEqual(rec.action,v.objects.get('B').action);
  assert.notEqual(rec.workstation.mechanism,v.objects.get('B').workstation.mechanism);
  const stand=v.stage.getObjectByName('Stand_'+type);assert.ok(stand);v.stage.updateMatrixWorld(true);
  const frame=v.stage.getObjectByName('station-'+type+'-A'),inst=rec.workstation.mechanism.parent;
  const shelf=inst.position.y,feet=theme===0?[-.086,.086]:theme===1?[-.105,.105]:[-.068,.067];
  for(const dx of feet){
    const ray=new Raycaster(new Vector3(inst.position.x+dx,shelf+.01,inst.position.z),new Vector3(0,-1,0),0,.1);
    const hit=ray.intersectObject(stand)[0];assert.ok(hit,'foot has a shelf directly beneath it');near(hit.point.y,shelf);
  }
  assert.equal(frame.position.y,0);
  if(theme===0){
    updateWorkstation(rec,stationPose(0,-1),0,true);near(rec.workstation.mechanism.rotation.z,125*Math.PI/180);
    updateWorkstation(rec,stationPose(0,Infinity),0,true);near(rec.workstation.mechanism.rotation.z,-75*Math.PI/180);
  }
  for(let k=-1;k<=85;k++){
    const time=k/50,p=stationPose(theme,time);rec.action.rotation[theme===1?'x':'z']=p.action;updateWorkstation(rec,p,time,false);v.stage.updateMatrixWorld(true);
    const a=new Box3().setFromObject(rec.action,true);assert.ok(Number.isFinite(a.max.y));
    if(theme===1){
      assert.ok(a.min.y>shelf+.003,'platen stays above the top');assert.ok(a.max.x<inst.position.x-.134,'platen and punch have separate sweep envelopes');
      const {mechanism,base}=rec.workstation;near(mechanism.position.y-base.y,-(mechanism.position.z-base.z)*.033/.073);
      assert.ok(mechanism.position.z<=base.z+.00001,'card back edge remains captured in throat');
    }else assert.ok(a.max.y<.7905,'rotating rim/handle stays below the handover tray');
    if(theme===2){
      const float=rec.workstation.mechanism.children.find(o=>o.name.includes('float'));const box=new Box3().setFromObject(float,true);
      assert.ok(box.min.y>shelf+.121&&box.max.y<shelf+.235,'float stays between both glands');
      const flag=rec.workstation.mechanism.geometry.boundingBox;assert.ok(flag.min.z+rec.workstation.base.z>.042,'external follower clears the glass');
    }
  }
});

test('missing, retired or unisolated cabinets never suppress the existing machine',async t=>{
  t.mock.method(console,'warn',()=>{});
  let bad=false,gate;
  const files=[];t.mock.method(GLTFLoader.prototype,'loadAsync',async url=>{files.push(url);if(gate)await gate;if(bad&&url.endsWith('-stand.glb'))throw Error('missing');return load(url);});
  const noHook=fixture(0,false);await mountWorkstations(noHook);assert.equal(files.length,1);assert.ok(files[0].endsWith('-service.glb'));assert.ok(noHook.objects.get('A').action.visible);
  bad=true;const fail=fixture(1);assert.equal(await mountWorkstations(fail),true);assert.ok(fail.objects.get('A').action.visible&&fail.objects.get('A').standFallback.visible);
  bad=false;const stale=fixture(2);let release;gate=new Promise(r=>release=r);const pending=mountWorkstations(stale);stale.stage=new Group();release();assert.equal(await pending,false);assert.ok(stale.objects.get('A').standFallback.visible);assert.equal(stale.stage.children.length,0);
});

test('exported hand assemblies keep independent morphs, wound materials, minute hand and a seated tool during a swing',async t=>{
  t.mock.method(GLTFLoader.prototype,'loadAsync',load);
  const camera=new PerspectiveCamera(65,1.6,.05,25),rig=new JanitorHands(camera);assert.ok(await rig.ready);assert.ok(rig.minute);assert.ok(rig.handInk.length>0);
  const assembly=rig.counterHand.getObjectByName('FreeHandAssembly');assembly.updateMatrix();assert.ok(assembly.matrix.determinant()<0);assert.ok(!assembly.getObjectByName('JanitorMinute'));
  const state={mode:'playing',life:'alive',roofCombat:{swinging:true,elapsed:.22,feedback:'hit',feedbackTime:.23},time:3,night:true};
  rig.update(state,1/30);assert.equal(await rig.wrenchReady,true);camera.updateMatrixWorld(true);assert.ok(rig.wrench.visible&&rig.minute.rotation.y<0);
  assert.ok(rig.fingers.length>0&&rig.counterFingers.length>0);assert.ok(rig.fingers.every(o=>o.morphTargetInfluences[o.morphTargetDictionary.ToolGrip]===1));
  const hand=rig.fingers.find(o=>/weathered skin/.test(o.material.name));assert.ok(hand);
  const tool=rig.wrench.children[0],p=new Vector3();let count=0,contact=0;
  // Probe both actual outside faces of the unwrapped metal handle in tool space.
  const shaft=tool.getObjectByName('pipe_wrench').clone();shaft.updateMatrixWorld(true);
  const cast=new Raycaster(),dir=new Vector3(),pt=new Vector3();let bare=0,deepest=0;
  for(let i=0;i<hand.geometry.attributes.position.count;i++){
    tool.worldToLocal(hand.localToWorld(hand.getVertexPosition(i,p)));
    if(i%8===0&&p.y>-.188&&p.y<-.081&&Math.abs(p.x)<.020&&Math.abs(p.z)<.018){
      const surfaces=[];
      for(const side of [1,-1]){cast.set(pt.set(p.x,p.y,side*.035),dir.set(0,0,-side));surfaces.push(cast.intersectObject(shaft,false)[0]?.point.z);}
      if(surfaces.every(Number.isFinite)){bare++;deepest=Math.max(deepest,Math.min(surfaces[0]-p.z,p.z-surfaces[1]));}
    }
    // Fully wrapped portion, not the feathered ends. Vertices of the closed
    // grip may touch but must not run through the canvas into the metal shank.
    if(p.y<-.077||p.y>-.0465)continue;
    const rho=((Math.abs(p.x)/.01675)**3.636+(Math.abs(p.z)/.01015)**3.636)**(1/3.636);
    assert.ok(rho>.997,`skin entered bound shaft: ${rho}`);count++;if(rho<1.06)contact++;
  }
  assert.ok(bare>8&&deepest<.0012,`bare metal: ${bare} opposed ray pairs, inward depth ${deepest}m`);
  assert.ok(count>50&&contact>5,`tested ${count} points, ${contact} in contact`);
  rig.operate();rig.update({...state,roofCombat:null},.02);assert.ok(!rig.wrench.visible);assert.ok(rig.fingers.every(o=>!o.morphTargetInfluences[o.morphTargetDictionary.ToolGrip]));
  rig.update({...state,life:'dying',roofCombat:null},.025,0,0,null,null,{brace:.8,drop:.4});camera.updateMatrixWorld(true);
  assert.ok(rig.counterHand.visible);assert.ok([rig.group,rig.counterHand].every(g=>g.matrixWorld.elements.every(Number.isFinite)),'ordinary fall must not inject a NaN lateral side');
  assert.ok(rig.counterFingers.every(o=>o.morphTargetInfluences[o.morphTargetDictionary.Brace]>0));
});

test('hand pads, nails, pose normals and lighting stay attached on the exported rig', async t => {
  t.mock.method(GLTFLoader.prototype, 'loadAsync', load);
  const rig = new JanitorHands(new PerspectiveCamera());
  assert.ok(await rig.ready);
  const a = new Vector3(), b = new Vector3();
  for (const mesh of rig.fingers) {
    const { attributes, index, morphAttributes } = mesh.geometry;
    const base = attributes.position;
    assert.deepEqual(mesh.morphTargetDictionary, { Operate:0, Brace:1, ToolGrip:2 });
    for (const name of ['_relaxed', '_curled', '_holding']) {
      const field = attributes[name];
      assert.equal(field.count, base.count);
      assert.ok(field.array.every(n => n >= 0 && n <= 1));
      assert.ok(field.array.some(n => n > .1));
    }
    for (let key=0; key<3; key++) {
      const normal = morphAttributes.normal[key];
      assert.equal(normal.count, base.count);
      assert.ok(normal.array.every(Number.isFinite));
      mesh.morphTargetInfluences.fill(0);
      mesh.morphTargetInfluences[key] = 1;
      const vertices = Array.from({length:base.count}, (_,i) => mesh.getVertexPosition(i,new Vector3()));
      let longest = 0;
      for (let i=0; i<index.count; i++) {
        const j = index.getX(i), k = index.getX(i%3===2 ? i-2 : i+1);
        const bind = a.fromBufferAttribute(base,j).distanceTo(b.fromBufferAttribute(base,k));
        longest = Math.max(longest, vertices[j].distanceTo(vertices[k]) - bind);
      }
      assert.ok(longest < .008, mesh.name+' web stretched by '+longest+' m');
    }
  }
});

// Project the exported pose, including morphs. The shader compresses depth
// only; the vertical clip coordinate is identical to the camera projection.
function handCoverage(root,camera) {
  if(!root.visible)return 0;
  const p=new Vector3();
  let highest=0;
  root.traverseVisible(mesh=>{
    if(!mesh.isMesh)return;
    for(let i=0;i<mesh.geometry.attributes.position.count;i++){
      mesh.getVertexPosition(i,p);
      p.applyMatrix4(mesh.matrixWorld);
      if(p.z>-camera.near/.37) continue;
      p.project(camera);
      if(Math.abs(p.x)<1)highest=Math.max(highest,(p.y+1)*.5);
    }
  });
  return highest;
}

test('walking, quiet movement and resting on the roof keep the view clear at every gait phase',async t=>{
  t.mock.method(GLTFLoader.prototype,'loadAsync',load);
  const camera=new PerspectiveCamera(65,16/9,.045,52);
  const rig=new JanitorHands(camera);
  assert.ok(await rig.ready);
  assert.ok(await rig.loadWrench());
  const alive={mode:'playing',life:'alive',grounded:true};
  for(const state of [{}, {moving:true}, {moving:true,quiet:true}, {moving:true,roofCombat:{swinging:false}},
    {sprint:true,reduceMotion:true,moving:true}]){
    for(let i=0;i<72;i++){
      const a=i*Math.PI/18;
      rig.update({...alive,...state,time:i/60},1/60,a,state.moving?4:0,null,null,null,
        {running:+!!state.sprint,side:Math.sin(a),height:Math.cos(a),compression:0});
      assert.ok(!rig.group.visible&&!rig.counterHand.visible&&!rig.wrench.visible);
    }
  }
  rig.operate('room-door',{open:true});
  for(let i=0;i<14;i++)rig.update(alive,1/60);
  assert.ok(rig.group.visible);
  for(let i=0;i<40;i++)rig.update(alive,1/60);
  assert.ok(!rig.group.visible);
});

test('sprinting alternates two low arcs and the hands lower between strides, including portrait',async t=>{
  t.mock.method(GLTFLoader.prototype,'loadAsync',load);
  const camera=new PerspectiveCamera(69,16/9,.045,52);
  const rig=new JanitorHands(camera);
  assert.ok(await rig.ready);
  for(const lens of [camera,new PerspectiveCamera(81,390/844,.045,52)]){
    lens.add(rig.group,rig.counterHand);
    const state={mode:'playing',life:'alive',sprint:true,grounded:true,moving:true};
    let right=0,left=0,clear=0;
    for(let i=0;i<48;i++){
      rig.update(state,1/60,i*Math.PI/12,4,null,null,null,{running:1});
      lens.updateMatrixWorld(true);
      const a=handCoverage(rig.group,lens),b=handCoverage(rig.counterHand,lens);
      assert.ok(!a||!b,'both wrists at the front together');
      if(!a&&!b)clear++;
      right=Math.max(right,a);left=Math.max(left,b);
    }
    assert.ok(clear>=7);
    for(const peak of [right,left])assert.ok(peak>.055&&peak<.14,'sprint arc '+peak);
    rig.reset();
    assert.ok(!rig.group.visible&&!rig.counterHand.visible);
  }
});

test('letting go of sprint lowers both arms even when the player keeps moving',async t=>{
  t.mock.method(GLTFLoader.prototype,'loadAsync',load);
  const camera=new PerspectiveCamera(69,16/9,.045,52);
  const rig=new JanitorHands(camera);
  assert.ok(await rig.ready);
  for(const hz of [30,60,120])for(const quiet of [false,true]){
    rig.reset();
    const dt=1/hz,body=new BodyMotion();
    const state={mode:'playing',life:'alive',level:{},grounded:true,moving:true,
      time:0,gait:0,yaw:0,pitch:0,vx:0};
    let peaks=0;
    for(let frame=0;frame<2*hz;frame++){
      state.sprint=frame<hz;
      state.quiet=!state.sprint&&quiet;
      state.vz=state.sprint?-6.1:quiet?-1.75:-3.55;
      state.time+=dt;
      state.gait+=Math.abs(state.vz)*dt/stepLength(state);
      body.update(state,dt,false,true);
      camera.fov+=((state.sprint?69:65)-camera.fov)*(1-Math.exp(-dt*9));
      camera.updateProjectionMatrix();
      rig.update(state,dt,body.phase*2,body.speed*4,null,null,null,body);
      camera.updateMatrixWorld(true);
      const visible=handCoverage(rig.group,camera)>0||handCoverage(rig.counterHand,camera)>0;
      if(state.sprint&&visible)peaks++;
      if(frame>=hz*1.15)assert.equal(visible,false,'arm still in lens at '+hz+' Hz');
      if(frame>=hz*1.25)assert.ok(!rig.group.visible&&!rig.counterHand.visible);
    }
    assert.ok(peaks>hz*.22);
  }
});

test('phase changes ease into view, freeze at zero dt and settle before the next walk', async t=>{
  t.mock.method(GLTFLoader.prototype,'loadAsync',load);
  const camera=new PerspectiveCamera(65,16/9,.045,52);
  const rig=new JanitorHands(camera);
  assert.ok(await rig.ready);
  let last=0,peak=0;
  const alive={mode:'playing',life:'alive',grounded:true};
  for(let i=0;i<48;i++){
    const state={...alive,shiftFx:Math.max(0,1-i/10.8),night:true};
    rig.update(state,1/60);
    camera.updateMatrixWorld(true);
    const extent=handCoverage(rig.group,camera);
    peak=Math.max(peak,extent);
    assert.ok(Math.abs(extent-last)<.085,'wrist moved too far in a single frame');
    last=extent;
    if(i===9){
      const pose=rig.group.position.clone();
      rig.update({...state,mode:'paused'},0);
      assert.equal(pose.distanceTo(rig.group.position),0);
    }
  }
  assert.ok(peak>.19&&peak<.35);
  assert.ok(!rig.group.visible&&!rig.counterHand.visible);
});
